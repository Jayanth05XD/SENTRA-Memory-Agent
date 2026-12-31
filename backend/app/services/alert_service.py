import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.alert import Alert, AlertDelivery, AlertEvent
from app.models.emergency_contact import EmergencyContact
from app.schemas.alert import AlertCreate, AlertResponse, Location, StopResponse
from app.services.telegram_service import TelegramNotifier
from app.core.config import settings

log = logging.getLogger(__name__)

IST = timezone(timedelta(hours=5, minutes=30))
STALE_PENDING = timedelta(seconds=60)


class AlertBusy(Exception):
    """The same alert is already being sent."""


class DeliveryFailed(Exception):
    """No trusted contact received the alert."""


class NoTelegramContacts(Exception):
    """The user has no active Telegram-enabled emergency contacts."""


class AlertNotFound(Exception):
    """No active alert exists for this user."""


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def message_for(name: str, trigger: str, loc: Location | None) -> str:
    what = "pressed SOS" if trigger == "sos" else "may have had a fall"

    text = (
        f"SENTRA ALERT: {name} {what} at "
        f"{datetime.now(IST):%d %b %Y, %I:%M %p} IST."
    )

    if loc:
        return text + f"\nLocation: https://maps.google.com/?q={loc.lat},{loc.lon}"

    return text + "\nLocation not available yet."


def _claim(
    db: Session,
    data: AlertCreate,
    user_id: int,
) -> tuple[Alert, bool]:
    """Claim an alert without allowing cross-user access."""

    alert = db.get(Alert, data.id)

    if alert is None:
        alert = Alert(
            id=data.id,
            user_id=user_id,
            name=data.name,
            trigger=data.trigger,
            status="pending",
        )

        db.add(alert)

        try:
            db.commit()
            return alert, True

        except IntegrityError:
            db.rollback()
            alert = db.get(Alert, data.id)

            if alert is None:
                raise AlertBusy

    # Existing alerts must belong to the authenticated user.
    if alert.user_id != user_id:
        raise AlertNotFound

    if alert.status in ("active", "stopped"):
        return alert, False

    if alert.status == "pending":
        if _now() - _aware(alert.created_at) < STALE_PENDING:
            raise AlertBusy

    alert.status = "pending"
    alert.created_at = _now()

    db.commit()

    return alert, True


def _response(
    alert: Alert,
    notifier: TelegramNotifier,
    delivered: int | None = None,
) -> AlertResponse:
    return AlertResponse(
        id=alert.id,
        delivered=len(alert.deliveries) if delivered is None else delivered,
        contacts=len(notifier.chat_ids),
        dry_run=not notifier.enabled,
    )


async def create_alert(
    db: Session,
    notifier: TelegramNotifier,
    data: AlertCreate,
    user_id: int,
) -> AlertResponse:

    # Retrieve only active Telegram-enabled contacts belonging to this user.
    contacts = db.scalars(
        select(EmergencyContact).where(
            EmergencyContact.user_id == user_id,
            EmergencyContact.is_active.is_(True),
            EmergencyContact.telegram_chat_id.is_not(None),
        )
    ).all()

    chat_ids = list(
        dict.fromkeys(
            contact.telegram_chat_id.strip()
            for contact in contacts
            if contact.telegram_chat_id and contact.telegram_chat_id.strip()
        )
    )

    if not chat_ids:
        raise NoTelegramContacts

    # Use only this user's Telegram destinations.
    # get_notifier() creates a new notifier for each production request.
    notifier.chat_ids = chat_ids

    alert, mine = _claim(db, data, user_id)

    if not mine:
        return _response(alert, notifier)

    text = message_for(data.name, data.trigger, data.location)

    if not notifier.enabled:
        log.info("Dry run: Telegram is not configured for alert %s", alert.id)

        alert.status = "active"

        db.add(
            AlertEvent(
                alert_id=alert.id,
                event="sent_dry_run",
                trigger=alert.trigger,
            )
        )

        db.commit()

        return _response(alert, notifier, delivered=0)

    delivered = 0

    for chat in notifier.chat_ids:
        if await notifier.send_text(chat, text):
            pin = None

            if data.location:
                pin = await notifier.send_live_location(
                    chat,
                    data.location.lat,
                    data.location.lon,
                )

            db.add(
                AlertDelivery(
                    alert_id=alert.id,
                    chat_id=chat,
                    pin_message_id=pin,
                )
            )

            delivered += 1

    if delivered == 0:
        alert.status = "failed"

        db.add(
            AlertEvent(
                alert_id=alert.id,
                event="failed",
                trigger=alert.trigger,
            )
        )

        db.commit()

        raise DeliveryFailed

    alert.status = "active"

    db.add(
        AlertEvent(
            alert_id=alert.id,
            event="sent",
            trigger=alert.trigger,
        )
    )

    db.commit()

    return _response(alert, notifier, delivered=delivered)


def _active(db: Session, alert_id: str, user_id: int) -> Alert:
    alert = db.scalar(
        select(Alert).where(
            Alert.id == alert_id,
            Alert.user_id == user_id,
            Alert.status == "active",
        )
    )

    if alert is None:
        raise AlertNotFound

    return alert


async def update_location(
    db: Session,
    notifier: TelegramNotifier,
    alert_id: str,
    loc: Location,
    user_id: int,
) -> None:

    alert = _active(db, alert_id, user_id)

    for delivery in alert.deliveries:
        if delivery.pin_message_id is None:
            delivery.pin_message_id = await notifier.send_live_location(
                delivery.chat_id,
                loc.lat,
                loc.lon,
            )
        else:
            await notifier.update_location(
                delivery.chat_id,
                delivery.pin_message_id,
                loc.lat,
                loc.lon,
            )

    db.commit()


async def stop_alert(
    db: Session,
    notifier: TelegramNotifier,
    alert_id: str,
    user_id: int,
) -> StopResponse:

    alert = _active(db, alert_id, user_id)

    told = 0

    for delivery in alert.deliveries:
        if delivery.pin_message_id is not None:
            await notifier.stop_location(
                delivery.chat_id,
                delivery.pin_message_id,
            )

        if await notifier.send_text(
            delivery.chat_id,
            f"SENTRA: {alert.name} has stopped the alert.",
        ):
            told += 1

    alert.status = "stopped"
    alert.stopped_at = _now()

    db.add(
        AlertEvent(
            alert_id=alert.id,
            event="stopped",
            trigger=alert.trigger,
        )
    )

    db.commit()

    return StopResponse(
        told=told,
        delivered=len(alert.deliveries),
    )


def record_cancelled(db: Session, trigger: str) -> None:
    db.add(
        AlertEvent(
            event="cancelled",
            trigger=trigger,
        )
    )

    db.commit()



def get_active_alert(db: Session, user_id: int) -> Alert | None:
    """Return the latest active SOS belonging to this user."""
    return db.scalar(
        select(Alert)
        .where(
            Alert.user_id == user_id,
            Alert.trigger == "sos",
            Alert.status == "active",
        )
        .order_by(Alert.created_at.desc())
        .limit(1)
    )

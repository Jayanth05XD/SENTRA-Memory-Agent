import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.alert import Alert, AlertDelivery, AlertEvent
from app.schemas.alert import AlertCreate, AlertResponse, Location, StopResponse
from app.services.telegram_service import TelegramNotifier

log = logging.getLogger(__name__)
IST = timezone(timedelta(hours=5, minutes=30))
STALE_PENDING = timedelta(seconds=60)  # a "sending" alert older than this is treated as crashed


class AlertBusy(Exception):
    """The same alert is already being sent by another request."""


class DeliveryFailed(Exception):
    """No trusted contact received the alert."""


class AlertNotFound(Exception):
    """There is no active alert with this ID."""


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def message_for(name: str, trigger: str, loc: Location | None) -> str:
    what = "pressed SOS" if trigger == "sos" else "may have had a fall"
    text = f"SENTRA ALERT: {name} {what} at {datetime.now(IST):%d %b %Y, %I:%M %p} IST."
    if loc:
        return text + f"\nLocation: https://maps.google.com/?q={loc.lat},{loc.lon}"
    return text + "\nLocation not available yet."


def _claim(db: Session, data: AlertCreate) -> tuple[Alert, bool]:
    """Return (alert, True) if this request should send it, or (alert, False) if already done."""
    alert = db.get(Alert, data.id)
    if alert is None:
        alert = Alert(id=data.id, name=data.name, trigger=data.trigger, status="pending")
        db.add(alert)
        try:
            db.commit()
            return alert, True
        except IntegrityError:  # another request inserted it first
            db.rollback()
            alert = db.get(Alert, data.id)
    if alert.status in ("active", "stopped"):
        return alert, False
    if alert.status == "pending" and _now() - _aware(alert.created_at) < STALE_PENDING:
        raise AlertBusy
    alert.status = "pending"  # a failed or crashed alert is retried
    alert.created_at = _now()
    db.commit()
    return alert, True


def _response(alert: Alert, notifier: TelegramNotifier, delivered: int | None = None) -> AlertResponse:
    return AlertResponse(
        id=alert.id,
        delivered=len(alert.deliveries) if delivered is None else delivered,
        contacts=len(notifier.chat_ids),
        dry_run=not notifier.enabled,
    )


async def create_alert(db: Session, notifier: TelegramNotifier, data: AlertCreate) -> AlertResponse:
    alert, mine = _claim(db, data)
    if not mine:
        return _response(alert, notifier)

    text = message_for(data.name, data.trigger, data.location)
    if not notifier.enabled:
        log.info("dry run, nothing sent: %s", text)
        alert.status = "active"
        db.add(AlertEvent(alert_id=alert.id, event="sent_dry_run", trigger=alert.trigger))
        db.commit()
        return _response(alert, notifier, delivered=0)

    delivered = 0
    for chat in notifier.chat_ids:
        if await notifier.send_text(chat, text):
            pin = None
            if data.location:
                pin = await notifier.send_live_location(chat, data.location.lat, data.location.lon)
            db.add(AlertDelivery(alert_id=alert.id, chat_id=chat, pin_message_id=pin))
            delivered += 1
    if delivered == 0:
        alert.status = "failed"
        db.add(AlertEvent(alert_id=alert.id, event="failed", trigger=alert.trigger))
        db.commit()
        raise DeliveryFailed
    alert.status = "active"
    db.add(AlertEvent(alert_id=alert.id, event="sent", trigger=alert.trigger))
    db.commit()
    return _response(alert, notifier, delivered=delivered)


def _active(db: Session, alert_id: str) -> Alert:
    alert = db.get(Alert, alert_id)
    if alert is None or alert.status != "active":
        raise AlertNotFound
    return alert


async def update_location(db: Session, notifier: TelegramNotifier, alert_id: str, loc: Location) -> None:
    alert = _active(db, alert_id)
    for d in alert.deliveries:
        if d.pin_message_id is None:
            d.pin_message_id = await notifier.send_live_location(d.chat_id, loc.lat, loc.lon)
        else:
            await notifier.update_location(d.chat_id, d.pin_message_id, loc.lat, loc.lon)
    db.commit()


async def stop_alert(db: Session, notifier: TelegramNotifier, alert_id: str) -> StopResponse:
    alert = _active(db, alert_id)
    told = 0
    for d in alert.deliveries:
        if d.pin_message_id is not None:
            await notifier.stop_location(d.chat_id, d.pin_message_id)
        if await notifier.send_text(d.chat_id, f"SENTRA: {alert.name} has stopped the alert."):
            told += 1
    alert.status = "stopped"
    alert.stopped_at = _now()
    db.add(AlertEvent(alert_id=alert.id, event="stopped", trigger=alert.trigger))
    db.commit()
    return StopResponse(told=told, delivered=len(alert.deliveries))


def record_cancelled(db: Session, trigger: str) -> None:
    db.add(AlertEvent(event="cancelled", trigger=trigger))
    db.commit()

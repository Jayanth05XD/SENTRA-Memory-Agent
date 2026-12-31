from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Path
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.alert import AlertCreate, AlertResponse, ActiveAlertResponse, Location, StopResponse
from app.services import alert_service
from app.services.telegram_service import TelegramNotifier, get_notifier

router = APIRouter(tags=["alerts"])
AlertId = Path(min_length=8, max_length=64)



@router.get("/active", response_model=ActiveAlertResponse)
def get_active_alert(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    alert = alert_service.get_active_alert(db, current_user.id)

    if alert is None:
        return ActiveAlertResponse(active=False, id=None)

    return ActiveAlertResponse(active=True, id=alert.id)


@router.post("", response_model=AlertResponse)
async def create_alert(
    body: AlertCreate,
    db: Session = Depends(get_db),
    notifier: TelegramNotifier = Depends(get_notifier),
    current_user: User = Depends(get_current_user),
):
    try:
        return await alert_service.create_alert(
            db, notifier, body, current_user.id
        )
    except alert_service.AlertBusy:
        raise HTTPException(409, "This alert is already being sent")
    except alert_service.NoTelegramContacts:
        raise HTTPException(
            400,
            "No active emergency contacts have Telegram configured",
        )
    except alert_service.DeliveryFailed:
        raise HTTPException(502, "Telegram did not accept the alert")


@router.post("/{alert_id}/location")
async def update_location(
    loc: Location,
    alert_id: str = AlertId,
    db: Session = Depends(get_db),
    notifier: TelegramNotifier = Depends(get_notifier),
    current_user: User = Depends(get_current_user),
):
    try:
        await alert_service.update_location(
            db, notifier, alert_id, loc, current_user.id
        )
    except alert_service.AlertNotFound:
        raise HTTPException(404, "No active alert")

    return {"ok": True}


@router.post("/{alert_id}/stop", response_model=StopResponse)
async def stop_alert(
    alert_id: str = AlertId,
    db: Session = Depends(get_db),
    notifier: TelegramNotifier = Depends(get_notifier),
    current_user: User = Depends(get_current_user),
):
    try:
        return await alert_service.stop_alert(
            db, notifier, alert_id, current_user.id
        )
    except alert_service.AlertNotFound:
        raise HTTPException(404, "No active alert")


@router.post("/cancelled")
def cancelled(
    trigger: Literal["sos", "fall"],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    alert_service.record_cancelled(db, trigger)
    return {"ok": True}

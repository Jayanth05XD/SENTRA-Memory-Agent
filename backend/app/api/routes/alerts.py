import secrets
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Path
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.schemas.alert import AlertCreate, AlertResponse, Location, StopResponse
from app.services import alert_service
from app.services.telegram_service import TelegramNotifier, get_notifier


def require_key(x_app_key: str = Header(default="")):
    key = settings.app_key
    if not key or not secrets.compare_digest(x_app_key.encode(), key.encode()):
        raise HTTPException(401, "Wrong access key")


# main.py mounts this under {api_v1_prefix}/alerts, like the memory router.
router = APIRouter(tags=["alerts"], dependencies=[Depends(require_key)])
AlertId = Path(min_length=8, max_length=64)


@router.post("", response_model=AlertResponse)
async def create_alert(
    body: AlertCreate,
    db: Session = Depends(get_db),
    notifier: TelegramNotifier = Depends(get_notifier),
):
    try:
        return await alert_service.create_alert(db, notifier, body)
    except alert_service.AlertBusy:
        raise HTTPException(409, "This alert is already being sent")
    except alert_service.DeliveryFailed:
        raise HTTPException(502, "Telegram did not accept the alert")


@router.post("/{alert_id}/location")
async def update_location(
    loc: Location,
    alert_id: str = AlertId,
    db: Session = Depends(get_db),
    notifier: TelegramNotifier = Depends(get_notifier),
):
    try:
        await alert_service.update_location(db, notifier, alert_id, loc)
    except alert_service.AlertNotFound:
        raise HTTPException(404, "No active alert")
    return {"ok": True}


@router.post("/{alert_id}/stop", response_model=StopResponse)
async def stop_alert(
    alert_id: str = AlertId,
    db: Session = Depends(get_db),
    notifier: TelegramNotifier = Depends(get_notifier),
):
    try:
        return await alert_service.stop_alert(db, notifier, alert_id)
    except alert_service.AlertNotFound:
        raise HTTPException(404, "No active alert")


@router.post("/cancelled")
def cancelled(trigger: Literal["sos", "fall"], db: Session = Depends(get_db)):
    alert_service.record_cancelled(db, trigger)  # nothing is sent to contacts
    return {"ok": True}

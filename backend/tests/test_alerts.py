from datetime import datetime, timedelta, timezone

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.routes import alerts
from app.core.config import settings
from app.core.database import get_db
from app.models.alert import Alert, AlertEvent
from app.models.base import Base
from app.services.telegram_service import get_notifier

HEAD = {"X-App-Key": "k"}
BODY = {"id": "abcdefgh1", "name": "Jay", "trigger": "sos", "location": {"lat": 17.7, "lon": 83.3}}
URL = "/api/v1/alerts/abcdefgh1"


class FakeNotifier:
    def __init__(self):
        self.enabled = True
        self.fail = False
        self.chat_ids = ["1", "2"]
        self.calls = []

    async def send_text(self, chat, text):
        self.calls.append("text")
        return not self.fail

    async def send_live_location(self, chat, lat, lon):
        self.calls.append("pin")
        return None if self.fail else 100

    async def update_location(self, chat, message_id, lat, lon):
        self.calls.append("update")
        return True

    async def stop_location(self, chat, message_id):
        self.calls.append("stop_pin")
        return True


@pytest.fixture
def notifier():
    return FakeNotifier()


@pytest.fixture
def db():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine, expire_on_commit=False)() as session:
        yield session


@pytest.fixture
def client(monkeypatch, db, notifier):
    monkeypatch.setattr(settings, "app_key", "k")
    app = FastAPI()
    app.include_router(alerts.router, prefix=f"{settings.api_v1_prefix}/alerts")
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_notifier] = lambda: notifier
    yield TestClient(app)


def test_wrong_key_sends_nothing(client, notifier):
    assert client.post("/api/v1/alerts", json=BODY, headers={"X-App-Key": "x"}).status_code == 401
    assert notifier.calls == []


def test_send_retry_update_stop(client, notifier, db):
    first = client.post("/api/v1/alerts", json=BODY, headers=HEAD)
    assert first.json() == {"id": "abcdefgh1", "delivered": 2, "contacts": 2, "dry_run": False}
    again = client.post("/api/v1/alerts", json=BODY, headers=HEAD)  # a retry must not message again
    assert again.json() == first.json()
    assert notifier.calls.count("text") == 2

    move = {"lat": 17.8, "lon": 83.4}
    assert client.post(URL + "/location", json=move, headers=HEAD).status_code == 200
    assert notifier.calls.count("update") == 2
    assert client.post(URL + "/stop", headers=HEAD).json() == {"told": 2, "delivered": 2}
    assert client.post(URL + "/location", json=move, headers=HEAD).status_code == 404
    assert db.get(Alert, "abcdefgh1").status == "stopped"


def test_failed_delivery_can_be_retried(client, notifier, db):
    notifier.fail = True
    assert client.post("/api/v1/alerts", json=BODY, headers=HEAD).status_code == 502
    assert db.get(Alert, "abcdefgh1").status == "failed"
    notifier.fail = False
    assert client.post("/api/v1/alerts", json=BODY, headers=HEAD).json()["delivered"] == 2


def test_request_while_sending_is_refused(client, db):
    db.add(Alert(id="abcdefgh1", name="Jay", trigger="sos", status="pending"))
    db.commit()
    assert client.post("/api/v1/alerts", json=BODY, headers=HEAD).status_code == 409


def test_crashed_pending_alert_is_taken_over(client, db):
    old = datetime.now(timezone.utc) - timedelta(minutes=5)
    db.add(Alert(id="abcdefgh1", name="Jay", trigger="sos", status="pending", created_at=old))
    db.commit()
    assert client.post("/api/v1/alerts", json=BODY, headers=HEAD).status_code == 200


def test_cancel_logs_and_sends_nothing(client, notifier, db):
    assert client.post("/api/v1/alerts/cancelled?trigger=fall", headers=HEAD).status_code == 200
    assert notifier.calls == []
    events = db.scalars(select(AlertEvent)).all()
    assert [(e.event, e.trigger) for e in events] == [("cancelled", "fall")]


def test_dry_run_sends_nothing(client, notifier):
    notifier.enabled = False
    result = client.post("/api/v1/alerts", json=BODY, headers=HEAD).json()
    assert result["dry_run"] is True and result["delivered"] == 0
    assert notifier.calls == []


def test_bad_trigger_is_rejected(client):
    assert client.post("/api/v1/alerts", json={**BODY, "trigger": "boom"}, headers=HEAD).status_code == 422

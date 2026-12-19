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
from app.models.user import User
from app.models.emergency_contact import EmergencyContact
from app.services.auth_service import create_access_token
from app.services.telegram_service import get_notifier

BODY = {
    "id": "abcdefgh1",
    "name": "Jay",
    "trigger": "sos",
    "location": {"lat": 17.7, "lon": 83.3},
}

URL = "/api/v1/alerts/abcdefgh1"


class FakeNotifier:
    def __init__(self):
        self.enabled = True
        self.fail = False
        self.chat_ids = []
        self.calls = []

    async def send_text(self, chat, text):
        self.calls.append(("text", chat))
        return not self.fail

    async def send_live_location(self, chat, lat, lon):
        self.calls.append(("pin", chat))
        return None if self.fail else 100

    async def update_location(self, chat, message_id, lat, lon):
        self.calls.append(("update", chat))
        return True

    async def stop_location(self, chat, message_id):
        self.calls.append(("stop_pin", chat))
        return True


@pytest.fixture
def notifier():
    return FakeNotifier()


@pytest.fixture
def db(monkeypatch):
    monkeypatch.setattr(settings, "jwt_secret_key", "test-secret-key-for-alert-tests")
    monkeypatch.setattr(settings, "jwt_algorithm", "HS256")

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    Base.metadata.create_all(engine)

    with sessionmaker(bind=engine, expire_on_commit=False)() as session:
        yield session

    engine.dispose()


@pytest.fixture
def client(db, notifier):
    user = User(
        name="Jay",
        email="jay@example.com",
        hashed_password="test-hash",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    db.add_all([
        EmergencyContact(
            user_id=user.id,
            name="Contact One",
            phone="9876543210",
            telegram_chat_id="111",
        ),
        EmergencyContact(
            user_id=user.id,
            name="Contact Two",
            phone="9876543211",
            telegram_chat_id="222",
        ),
    ])
    db.commit()

    token = create_access_token(user.id)
    headers = {"Authorization": f"Bearer {token}"}

    app = FastAPI()
    app.include_router(
        alerts.router,
        prefix=f"{settings.api_v1_prefix}/alerts",
    )

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_notifier] = lambda: notifier

    with TestClient(app) as test_client:
        test_client.headers.update(headers)
        yield test_client, user, headers

    app.dependency_overrides.clear()


def test_authentication_required(client, notifier):
    test_client, _, _ = client

    response = test_client.post(
        "/api/v1/alerts",
        json=BODY,
        headers={"Authorization": ""},
    )

    assert response.status_code == 401
    assert notifier.calls == []


def test_send_retry_update_stop(client, notifier, db):
    test_client, user, headers = client

    first = test_client.post(
        "/api/v1/alerts",
        json=BODY,
        headers=headers,
    )

    assert first.status_code == 200
    assert first.json() == {
        "id": "abcdefgh1",
        "delivered": 2,
        "contacts": 2,
        "dry_run": False,
    }

    alert = db.get(Alert, "abcdefgh1")
    assert alert.user_id == user.id

    again = test_client.post(
        "/api/v1/alerts",
        json=BODY,
        headers=headers,
    )

    assert again.json() == first.json()
    assert len([c for c in notifier.calls if c[0] == "text"]) == 2

    move = {"lat": 17.8, "lon": 83.4}

    response = test_client.post(
        URL + "/location",
        json=move,
        headers=headers,
    )

    assert response.status_code == 200

    response = test_client.post(
        URL + "/stop",
        headers=headers,
    )

    assert response.json() == {"told": 2, "delivered": 2}

    response = test_client.post(
        URL + "/location",
        json=move,
        headers=headers,
    )

    assert response.status_code == 404
    assert db.get(Alert, "abcdefgh1").status == "stopped"


def test_failed_delivery_can_be_retried(client, notifier, db):
    test_client, _, headers = client

    notifier.fail = True

    response = test_client.post(
        "/api/v1/alerts",
        json=BODY,
        headers=headers,
    )

    assert response.status_code == 502
    assert db.get(Alert, "abcdefgh1").status == "failed"

    notifier.fail = False

    response = test_client.post(
        "/api/v1/alerts",
        json=BODY,
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["delivered"] == 2


def test_request_while_sending_is_refused(client, db):
    test_client, user, headers = client

    db.add(
        Alert(
            id="abcdefgh1",
            user_id=user.id,
            name="Jay",
            trigger="sos",
            status="pending",
        )
    )
    db.commit()

    response = test_client.post(
        "/api/v1/alerts",
        json=BODY,
        headers=headers,
    )

    assert response.status_code == 409


def test_crashed_pending_alert_is_taken_over(client, db):
    test_client, user, headers = client

    old = datetime.now(timezone.utc) - timedelta(minutes=5)

    db.add(
        Alert(
            id="abcdefgh1",
            user_id=user.id,
            name="Jay",
            trigger="sos",
            status="pending",
            created_at=old,
        )
    )
    db.commit()

    response = test_client.post(
        "/api/v1/alerts",
        json=BODY,
        headers=headers,
    )

    assert response.status_code == 200


def test_cancel_logs_and_sends_nothing(client, notifier, db):
    test_client, _, headers = client

    response = test_client.post(
        "/api/v1/alerts/cancelled?trigger=fall",
        headers=headers,
    )

    assert response.status_code == 200
    assert notifier.calls == []

    events = db.scalars(select(AlertEvent)).all()

    assert [(e.event, e.trigger) for e in events] == [
        ("cancelled", "fall")
    ]


def test_dry_run_sends_nothing(client, notifier):
    test_client, _, headers = client

    notifier.enabled = False

    response = test_client.post(
        "/api/v1/alerts",
        json=BODY,
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["dry_run"] is True
    assert response.json()["delivered"] == 0
    assert notifier.calls == []


def test_bad_trigger_is_rejected(client):
    test_client, _, headers = client

    response = test_client.post(
        "/api/v1/alerts",
        json={**BODY, "trigger": "boom"},
        headers=headers,
    )

    assert response.status_code == 422


def test_no_telegram_contacts_rejected(client, db):
    test_client, user, headers = client

    db.query(EmergencyContact).filter(
        EmergencyContact.user_id == user.id
    ).delete()
    db.commit()

    response = test_client.post(
        "/api/v1/alerts",
        json=BODY,
        headers=headers,
    )

    assert response.status_code == 400


def test_user_cannot_access_another_users_alert(client, db):
    test_client, user, headers = client

    other_user = User(
        name="Other",
        email="other@example.com",
        hashed_password="test-hash",
    )
    db.add(other_user)
    db.commit()
    db.refresh(other_user)

    db.add(
        Alert(
            id="otheralert1",
            user_id=other_user.id,
            name="Other",
            trigger="sos",
            status="active",
        )
    )
    db.commit()

    response = test_client.post(
        "/api/v1/alerts/otheralert1/stop",
        headers=headers,
    )

    assert response.status_code == 404

    response = test_client.post(
        "/api/v1/alerts/otheralert1/location",
        json={"lat": 17.8, "lon": 83.4},
        headers=headers,
    )

    assert response.status_code == 404

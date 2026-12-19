import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.routes.contacts import router as contacts_router
from app.core.config import settings
from app.core.database import get_db
from app.models.base import Base
from app.models.user import User
from app.models.emergency_contact import EmergencyContact
from app.services.auth_service import hash_password, create_access_token


@pytest.fixture
def setup():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(bind=engine, expire_on_commit=False)

    db = TestingSession()

    original_secret = settings.jwt_secret_key
    settings.jwt_secret_key = "test-secret-key-for-contact-tests"

    user1 = User(
        name="User One",
        email="user1@example.com",
        hashed_password=hash_password("password123"),
    )
    user2 = User(
        name="User Two",
        email="user2@example.com",
        hashed_password=hash_password("password123"),
    )
    db.add_all([user1, user2])
    db.commit()
    db.refresh(user1)
    db.refresh(user2)

    app = FastAPI()
    app.include_router(contacts_router, prefix="/api/v1/contacts")
    app.dependency_overrides[get_db] = lambda: db

    client = TestClient(app)

    headers1 = {
        "Authorization": f"Bearer {create_access_token(user1.id)}"
    }
    headers2 = {
        "Authorization": f"Bearer {create_access_token(user2.id)}"
    }

    yield client, db, headers1, headers2

    client.close()
    db.close()
    app.dependency_overrides.clear()
    settings.jwt_secret_key = original_secret
    Base.metadata.drop_all(engine)
    engine.dispose()


def test_unauthenticated_request_is_rejected(setup):
    client, db, headers1, headers2 = setup
    response = client.get("/api/v1/contacts")
    assert response.status_code == 401


def test_create_and_list_contacts(setup):
    client, db, headers1, headers2 = setup

    response = client.post(
        "/api/v1/contacts",
        json={
            "name": "Emergency Contact",
            "phone": "+919876543210",
            "telegram_chat_id": "123456",
        },
        headers=headers1,
    )

    assert response.status_code == 201
    assert response.json()["name"] == "Emergency Contact"

    result = client.get("/api/v1/contacts", headers=headers1)
    assert result.status_code == 200
    assert len(result.json()) == 1


def test_users_cannot_see_each_others_contacts(setup):
    client, db, headers1, headers2 = setup

    client.post(
        "/api/v1/contacts",
        json={"name": "Private Contact", "phone": "9876543210"},
        headers=headers1,
    )

    response = client.get("/api/v1/contacts", headers=headers2)

    assert response.status_code == 200
    assert response.json() == []


def test_users_cannot_update_each_others_contacts(setup):
    client, db, headers1, headers2 = setup

    created = client.post(
        "/api/v1/contacts",
        json={"name": "Private Contact", "phone": "9876543210"},
        headers=headers1,
    )
    contact_id = created.json()["id"]

    response = client.put(
        f"/api/v1/contacts/{contact_id}",
        json={
            "name": "Changed Contact",
            "phone": "9876543211",
            "is_active": True,
        },
        headers=headers2,
    )

    assert response.status_code == 404


def test_users_cannot_delete_each_others_contacts(setup):
    client, db, headers1, headers2 = setup

    created = client.post(
        "/api/v1/contacts",
        json={"name": "Private Contact", "phone": "9876543210"},
        headers=headers1,
    )
    contact_id = created.json()["id"]

    response = client.delete(
        f"/api/v1/contacts/{contact_id}",
        headers=headers2,
    )

    assert response.status_code == 404
    assert db.get(EmergencyContact, contact_id) is not None


def test_owner_can_update_and_delete_contact(setup):
    client, db, headers1, headers2 = setup

    created = client.post(
        "/api/v1/contacts",
        json={"name": "Old Name", "phone": "9876543210"},
        headers=headers1,
    )
    contact_id = created.json()["id"]

    updated = client.put(
        f"/api/v1/contacts/{contact_id}",
        json={
            "name": "New Name",
            "phone": "9876543211",
            "is_active": True,
        },
        headers=headers1,
    )

    assert updated.status_code == 200
    assert updated.json()["name"] == "New Name"

    deleted = client.delete(
        f"/api/v1/contacts/{contact_id}",
        headers=headers1,
    )

    assert deleted.status_code == 204
    assert db.get(EmergencyContact, contact_id) is None

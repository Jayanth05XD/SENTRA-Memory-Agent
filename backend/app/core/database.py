"""Database engine and session. Skip this file if the backend already has one."""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import settings


def _url() -> str:
    url = settings.database_url or "sqlite:///./sentra.db"  # local file when DATABASE_URL is empty
    # psycopg 3 is the installed driver, so plain postgres:// URLs need its name.
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


_url_value = _url()
engine = create_engine(
    _url_value,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False} if _url_value.startswith("sqlite") else {},
)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def get_db():
    with SessionLocal() as db:
        yield db

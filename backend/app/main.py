from fastapi import FastAPI

from app.core.config import settings
from app.api.routes.memory import router as memory_router
from app.api.routes.alerts import router as alerts_router
from app.api.routes.auth import router as auth_router
from app.api.routes.contacts import router as contacts_router

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="SENTRA Unified Safety Platform API",
    debug=settings.debug,
)

app.include_router(
    memory_router,
    prefix=f"{settings.api_v1_prefix}/memory",
)

app.include_router(
    alerts_router,
    prefix=f"{settings.api_v1_prefix}/alerts",
)

app.include_router(
    auth_router,
    prefix=f"{settings.api_v1_prefix}/auth",
)

app.include_router(
    contacts_router,
    prefix=f"{settings.api_v1_prefix}/contacts",
)


@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "application": settings.app_name,
        "environment": settings.app_env,
    }


@app.get("/", tags=["Root"])
async def root():
    return {
        "message": "Welcome to SENTRA API",
        "docs": "/docs",
    }

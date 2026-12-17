from fastapi import FastAPI
from app.core.config import settings
from app.api.routes.memory import router as memory_router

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

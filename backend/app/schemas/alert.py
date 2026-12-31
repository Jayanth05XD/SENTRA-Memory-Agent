from typing import Literal

from pydantic import BaseModel, Field


class Location(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class AlertCreate(BaseModel):
    id: str = Field(min_length=8, max_length=64)
    name: str = Field(min_length=1, max_length=60)
    trigger: Literal["sos", "fall"]
    location: Location | None = None


class AlertResponse(BaseModel):
    id: str
    delivered: int
    contacts: int
    dry_run: bool


class StopResponse(BaseModel):
    told: int
    delivered: int

class ActiveAlertResponse(BaseModel):
    active: bool
    id: str | None = None

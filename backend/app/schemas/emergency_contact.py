from pydantic import BaseModel, ConfigDict, Field, field_validator


class EmergencyContactCreate(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    phone: str = Field(min_length=7, max_length=20)
    telegram_chat_id: str | None = Field(default=None, max_length=64)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return value.strip()

    @field_validator("phone")
    @classmethod
    def clean_phone(cls, value: str) -> str:
        value = value.strip()
        if not value.replace("+", "").replace("-", "").replace(" ", "").isdigit():
            raise ValueError("Enter a valid phone number")
        return value


class EmergencyContactUpdate(EmergencyContactCreate):
    is_active: bool = True


class EmergencyContactResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    phone: str
    telegram_chat_id: str | None
    is_active: bool

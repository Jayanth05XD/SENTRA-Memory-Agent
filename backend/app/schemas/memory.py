from pydantic import BaseModel, Field


class MemoryChatRequest(BaseModel):
    message: str = Field(min_length=2, max_length=2000)
    memory_consent: bool = False
    memory_to_save: str | None = Field(default=None, max_length=1000)


class MemoryChatResponse(BaseModel):
    success: bool
    answer: str
    memory_saved: bool
    message: str

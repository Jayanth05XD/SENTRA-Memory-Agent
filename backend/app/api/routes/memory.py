from fastapi import APIRouter, HTTPException

from app.schemas.memory import MemoryChatRequest, MemoryChatResponse
from app.services.hindsight_service import (
    retain_memory,
    reflect_on_memories,
)

router = APIRouter(tags=["SENTRA Memory Agent"])


@router.post("/chat", response_model=MemoryChatResponse)
async def memory_chat(request: MemoryChatRequest):
    memory_saved = False

    try:
        if request.memory_to_save:
            if not request.memory_consent:
                raise HTTPException(
                    status_code=403,
                    detail="Explicit consent is required to save a memory.",
                )

            await retain_memory(
                content=request.memory_to_save,
                consent=request.memory_consent,
            )
            memory_saved = True

        answer = await reflect_on_memories(
            query=request.message,
            context=(
                "You are SENTRA, a personal safety information assistant. "
                "Use relevant remembered preferences when answering. "
                "Give practical, cautious guidance. "
                "Never claim to monitor someone or contact emergency services. "
                "Never delay or replace emergency SOS with AI assistance. "
                "If relevant information is unavailable, say so honestly."
            ),
        )

        return MemoryChatResponse(
            success=True,
            answer=answer,
            memory_saved=memory_saved,
            message="Response generated successfully.",
        )

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="The SENTRA Memory Agent could not process your request.",
        )

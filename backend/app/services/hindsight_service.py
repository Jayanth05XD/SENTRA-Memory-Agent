from hindsight_client import Hindsight

from app.core.config import settings


def get_hindsight_client() -> Hindsight:
    if not settings.hindsight_api_key:
        raise RuntimeError("Hindsight API key is not configured.")

    return Hindsight(
        base_url=settings.hindsight_base_url,
        api_key=settings.hindsight_api_key,
    )


async def retain_memory(content: str, consent: bool = False) -> dict:
    if not consent:
        raise PermissionError("User consent is required before storing memories.")

    client = get_hindsight_client()

    try:
        result = await client.aretain(
            bank_id=settings.hindsight_bank_id,
            content=content,
        )
        return {
            "success": result.success,
            "items_count": result.items_count,
        }
    finally:
        client.close()


async def recall_memories(query: str) -> list[str]:
    client = get_hindsight_client()

    try:
        result = await client.arecall(
            bank_id=settings.hindsight_bank_id,
            query=query,
        )
        return [item.text for item in result.results]
    finally:
        client.close()


async def reflect_on_memories(
    query: str,
    context: str | None = None,
) -> str:
    client = get_hindsight_client()

    try:
        result = await client.areflect(
            bank_id=settings.hindsight_bank_id,
            query=query,
            context=context,
            budget="mid",
        )
        return result.text
    finally:
        client.close()

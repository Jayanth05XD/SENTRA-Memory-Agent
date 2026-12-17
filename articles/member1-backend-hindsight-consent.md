# Why I Kept Hindsight Out of the Emergency SOS Path

If a user hits an emergency button in a personal safety app, waiting for an LLM to recall their past conversations is a design failure. That single constraint shaped every architectural decision I made when building SENTRA, a personal safety assistant backed by persistent memory.

Most chat assistants are stateless. You tell them something useful on Monday, and by Friday they have forgotten it completely. For a general-purpose Q&A bot, that is mildly annoying. For a personal safety assistant, it limits the quality of the guidance. A user might tell the system that they avoid poorly lit underpasses during their evening commute, that they have a specific mobility constraint, or that a particular transit station feels unsafe after 10 PM. Having to repeat that context every time you open the app defeats the point.

At the same time, introducing persistent memory into a safety-critical domain comes with real engineering hazards: latency, stale or incorrect memories, privacy boundaries, and the temptation to route everything through an LLM. I built SENTRA's backend with Python, FastAPI, Pydantic, SQLAlchemy, and [Hindsight](https://github.com/vectorize-io/hindsight) to solve the continuity problem without turning a deterministic safety workflow into a probabilistic gamble.

## How the System Hangs Together

SENTRA is structured around a strict separation of concerns. On the backend, FastAPI exposes our API surface, Pydantic enforces request and response contracts, and SQLAlchemy manages relational application state—user accounts, explicit consent records, audit logs, and deterministic safety configurations.

Persistent conversational context lives in Hindsight. Rather than stuffing an entire chat history into a growing prompt window or rolling a fragile vector-search wrapper from scratch, I leaned on the three core primitives outlined in the [Hindsight documentation](https://hindsight.vectorize.io/):

- **Retain**: Persist user-approved memories and preferences.
- **Recall**: Retrieve relevant previous experiences for the current turn.
- **Reflect**: Synthesize retrieved memories with the incoming prompt to generate context-aware recommendations.

If you are familiar with how [agent memory](https://vectorize.io/what-is-agent-memory) differs from basic RAG over static documents, this split makes sense immediately. Documents do not change mid-conversation; a user's safety preferences, routes, and lived experiences evolve over time.

The primary conversational entry point is a single endpoint: `POST /api/v1/memory/chat`. Everything related to memory-augmented guidance flows through that route. Everything related to immediate emergency escalation (SOS triggers, contact notifications, location dispatch) bypasses it completely.

## The Core Technical Decision: Consent-Gated Memory and the SOS Boundary

Early on, I had to decide where Hindsight should sit in the request lifecycle. The naive approach with persistent memory is "retain everything": take every user message, push it to the memory store in the background, and let the retrieval layer sort it out later.

In a personal safety app, that is the wrong default. People type things when they are stressed, speculative, or asking hypothetical questions for a friend. If the system silently retains a throwaway remark as a permanent fact, future recommendations degrade—or worse, you end up storing sensitive personal details the user never agreed to keep.

So I enforced two hard boundaries in the backend:

1. **No implicit retention.** A turn is only passed to `retain` if the user has explicitly consented to storing that preference or experience.
2. **No Hindsight in the critical SOS path.** If an incoming message or action signals an active emergency, deterministic rules handle escalation immediately without blocking on `recall` or `reflect`.

Enforcing those boundaries meant writing a thin, explicit service layer in FastAPI instead of letting route handlers call the Hindsight client directly.

## Code-Backed Walkthrough

Below is how the request contract, routing, and consent-gated memory orchestration are structured in the backend.

First, Pydantic models the chat boundary explicitly so callers—and the backend itself—cannot accidentally omit consent state:

```python
from pydantic import BaseModel, Field


class MemoryChatRequest(BaseModel):
    user_id: str = Field(..., min_length=1)
    message: str = Field(..., min_length=1)
    store_memory: bool = Field(
        default=False,
        description="Explicit user consent required before calling Hindsight retain.",
    )
    emergency_flag: bool = Field(default=False)


class MemoryChatResponse(BaseModel):
    reply: str
    used_memory: bool
    retained: bool
    sos_triggered: bool
```

Defaulting `store_memory` to `False` is a small decision that prevents a whole class of privacy bugs. Any client that forgets to send the flag gets stateless behavior by default rather than silent persistence.

Next, the FastAPI endpoint enforces the SOS bypass before touching any memory or LLM code:

```python
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.memory import MemoryChatRequest, MemoryChatResponse
from app.services.memory_service import handle_memory_chat
from app.services.sos_service import trigger_sos_protocol

router = APIRouter(prefix="/api/v1/memory", tags=["memory"])


@router.post("/chat", response_model=MemoryChatResponse)
def memory_chat(
    payload: MemoryChatRequest,
    db: Session = Depends(get_db),
) -> MemoryChatResponse:
    if payload.emergency_flag:
        trigger_sos_protocol(db=db, user_id=payload.user_id)
        return MemoryChatResponse(
            reply="Emergency SOS protocol initiated. Contacting your designated responders.",
            used_memory=False,
            retained=False,
            sos_triggered=True,
        )

    return handle_memory_chat(db=db, payload=payload)
```

If `emergency_flag` is set, `recall` and `reflect` never run. The user gets an immediate, deterministic response while SQLAlchemy-backed SOS dispatch runs directly.

Inside `memory_service.py`, the three Hindsight operations are sequenced cleanly around the user's consent flag:

```python
def handle_memory_chat(db: Session, payload: MemoryChatRequest) -> MemoryChatResponse:
    memories = hindsight_client.recall(
        bank_id=payload.user_id,
        query=payload.message,
    )

    reply = hindsight_client.reflect(
        bank_id=payload.user_id,
        query=payload.message,
        context=memories,
    )

    retained = False
    if payload.store_memory and has_active_consent(db, payload.user_id):
        hindsight_client.retain(
            bank_id=payload.user_id,
            content=payload.message,
        )
        retained = True

    return MemoryChatResponse(
        reply=reply,
        used_memory=bool(memories),
        retained=retained,
        sos_triggered=False,
    )
```

Notice the dual check on retention: both the per-request `payload.store_memory` flag and the persisted database consent state (`has_active_consent`) must be true. And notice the order of operations: `recall` and `reflect` run first, and `retain` only runs afterward. That prevents the current message from echoing back into its own reflection step and keeps the `used_memory` flag accurate.

## What This Looks Like in Practice

To see why the `retain` / `recall` / `reflect` split works well here, consider two interactions with the same user.

**Turn 1 (Consent enabled):**
The user sends a message with `store_memory: true`:
> "I usually walk home from the metro around 9 PM, and I prefer avoiding the east side alley because the streetlights are often out."

`recall` returns nothing relevant yet. `reflect` acknowledges the preference and offers general evening route safety advice. Because `store_memory` is `true` and the user's consent record in SQLAlchemy is active, Hindsight calls `retain` and stores the preference scoped to that user's memory bank.

**Turn 2 (A week later, `store_memory: false`):**
The user asks:
> "I'm leaving the station late tonight and my phone is at 18%. What should I do?"

Even though this message is not saved (`retained: false`), `recall` pulls the earlier preference about the unlit east side alley and the 9 PM walk. `reflect` combines that recalled context with the low-battery constraint and recommends sticking to the lit main road, sharing a live location link immediately before the battery drops further, and skipping the alley shortcut.

**Turn 3 (Emergency path):**
If the user sends a request with `emergency_flag: true`, Hindsight is never invoked. The route returns `sos_triggered: true` immediately, ensuring AI latency or upstream API hiccups can never delay an emergency response.

## Lessons Learned

1. **Isolate deterministic safety paths from memory and LLM latency.** If a feature has a strict reliability requirement, do not put it behind `recall` or `reflect`. Gate it at the top of the router and return early.
2. **Default memory retention to `False`.** Silent "save everything" pipelines create privacy and data-quality headaches fast. Making `retain` explicitly opt-in—verified against both the request payload and relational database state—keeps the memory bank clean and auditable.
3. **Keep relational state and agent memory separate.** SQLAlchemy is the right tool for accounts, consent flags, and SOS audit logs. Hindsight is the right tool for evolving, unstructured user context. Trying to force one to do the other's job makes both harder to reason about.
4. **Return observability flags from your chat endpoint.** Exposing `used_memory`, `retained`, and `sos_triggered` in the API response made debugging and testing far simpler than digging through backend logs to verify whether a given turn actually hit Hindsight.

Building SENTRA reinforced a simple rule for working with persistent agent memory: the value comes from continuity across conversations, not from letting the memory layer run unchecked. With Hindsight handling `retain`, `recall`, and `reflect` inside a strict FastAPI boundary, the assistant remembers what matters while staying out of the way when determinism counts.

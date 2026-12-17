# Testing Explicit Consent in Hindsight Before Trusting It With Safety

Proving an AI assistant remembered something is easy; proving it *didn't* remember something when a user says no is where most memory integrations fall apart. When I took on testing, privacy verification, and documentation for SENTRA—a personal safety assistant backed by persistent memory—I spent far more time trying to break our memory boundaries than celebrating the happy path.

SENTRA exists to solve a straightforward annoyance with stateless assistants: if you tell a safety app that you avoid an unlit underpass after 9 PM, you shouldn't have to repeat that every time you open a new session. At the same time, personal safety is a domain where silent data retention, cross-user memory leakage, or slow LLM calls during an emergency are unacceptable. We built the backend using Python, FastAPI, Pydantic, SQLAlchemy, and [Hindsight](https://github.com/vectorize-io/hindsight) to give users continuity across sessions without giving up explicit control over what gets stored.

## How the System Hangs Together

On the surface, SENTRA exposes a clean conversational API through `POST /api/v1/memory/chat`. Under the hood, responsibilities are split cleanly between deterministic application state and evolving conversational memory:

* **FastAPI & Pydantic** enforce strict request/response schemas and input validation so malformed payloads fail fast with HTTP `422` errors.
* **SQLAlchemy** stores structured relational records: user identities, explicit consent flags, and emergency audit logs.
* **Hindsight** handles persistent conversational context using the three primitives described in the [Hindsight documentation](https://hindsight.vectorize.io/): `retain` (store user-approved preferences), `recall` (retrieve relevant prior context), and `reflect` (generate context-aware guidance from recalled memories).

If you look at how [agent memory](https://vectorize.io/what-is-agent-memory) differs from standard document RAG, this split is the main reason we didn't roll a custom vector-search wrapper. Safety preferences and commuting habits change over time, and they belong strictly to an individual user—not a shared static corpus.

## The Core Technical Story: Verifying Consent, Isolation, and Separate-Session Recall

When testing a persistent memory layer, the default temptation is to send a message, start a new session, ask a follow-up question, and call it a day once the assistant references the first turn. That proves `retain` and `recall` are wired up. It does not prove the system is safe to use with real people.

I designed our verification suite around four non-negotiable behaviors:

1. **Consent denied means zero retention.** If a request arrives with `consent_to_retain: false`, the assistant must still answer the user's immediate question, and it must never pass that message to Hindsight's `retain` step.
2. **Separate-session recall works across fresh `session_id` values.** Memory has to be scoped to the user, not trapped inside a single chat thread. A preference approved in `session_a` must surface cleanly in `session_b`.
3. **Strict user isolation.** A query from `user_b` must never pull memories retained by `user_a`, even when both users ask the exact same question about the same route.
4. **Deterministic SOS boundary.** An urgent distress message must never wait on `recall` or `reflect`. Emergency escalation stays strictly outside the AI path.

The hardest part of testing these rules wasn't writing assertions—it was making sure our API responses exposed enough observable state to verify *why* a reply looked the way it did without grepping backend logs on every test run.

## Code-Backed Walkthrough

To make both automated `pytest` runs and manual API checks unambiguous, we defined explicit observability fields in the response contract rather than returning a bare text string:

```python
from pydantic import BaseModel, Field


class MemoryChatRequest(BaseModel):
    user_id: str = Field(..., min_length=1)
    session_id: str = Field(..., min_length=1)
    message: str = Field(..., min_length=1)
    consent_to_retain: bool = Field(
        default=False,
        description="Explicit user opt-in required before calling Hindsight retain.",
    )


class MemoryChatResponse(BaseModel):
    session_id: str
    reply: str
    memory_retained: bool
    recalled_context_count: int
```

Defaulting `consent_to_retain` to `False` eliminates silent persistence bugs at the schema layer. Returning `memory_retained` and `recalled_context_count` lets every test verify the exact Hindsight operations that fired on that turn.

With that contract in place, testing the negative consent case (`TC-01`) alongside separate-session recall (`TC-03`) becomes straightforward in `pytest`:

```python
def test_consent_denied_prevents_cross_session_recall(client):
    # Session A: user shares a preference but denies retention
    res_a = client.post(
        "/api/v1/memory/chat",
        json={
            "user_id": "synth_user_001",
            "session_id": "session_a",
            "message": "I walk home from the metro at 9:30 PM and avoid the east alley.",
            "consent_to_retain": False,
        },
    )
    assert res_a.status_code == 200
    assert res_a.json()["memory_retained"] is False

    # Session B: new session must NOT recall the unapproved preference
    res_b = client.post(
        "/api/v1/memory/chat",
        json={
            "user_id": "synth_user_001",
            "session_id": "session_b",
            "message": "What route should I take home tonight?",
            "consent_to_retain": False,
        },
    )
    assert res_b.status_code == 200
    body_b = res_b.json()
    assert body_b["recalled_context_count"] == 0
    assert "east alley" not in body_b["reply"].lower()
```

Next, we run the positive consent flow (`TC-02` and `TC-03`) with a separate synthetic persona so test state never bleeds across cases:

```python
def test_consent_granted_enables_separate_session_recall(client):
    res_a = client.post(
        "/api/v1/memory/chat",
        json={
            "user_id": "synth_user_002",
            "session_id": "session_1",
            "message": "I prefer well-lit main roads when walking after 9 PM.",
            "consent_to_retain": True,
        },
    )
    assert res_a.status_code == 200
    assert res_a.json()["memory_retained"] is True

    res_b = client.post(
        "/api/v1/memory/chat",
        json={
            "user_id": "synth_user_002",
            "session_id": "session_2",
            "message": "Any safety tips for my walk home tonight?",
            "consent_to_retain": False,
        },
    )
    assert res_b.status_code == 200
    body_b = res_b.json()
    assert body_b["memory_retained"] is False
    assert body_b["recalled_context_count"] >= 1
```

Running both tests side by side gives immediate confidence that the consent gate actually controls Hindsight's `retain` call rather than acting as a decorative UI toggle.

## Results and Concrete API Interactions

When documenting expected versus actual responses for the repository, two real interaction patterns stood out.

**Interaction 1 — Session A (`consent_to_retain: true`):**
```json
{
  "user_id": "synth_user_002",
  "session_id": "session_1",
  "message": "I walk back from the metro around 9:30 PM and prefer staying on well-lit main roads.",
  "consent_to_retain": true
}
```
Response:
```json
{
  "session_id": "session_1",
  "reply": "Noted. When planning late walks from the metro, prioritizing well-lit main roads is a good precaution. I've saved this preference for future guidance.",
  "memory_retained": true,
  "recalled_context_count": 0
}
```

**Interaction 2 — Session B (new session, `consent_to_retain: false`):**
```json
{
  "user_id": "synth_user_002",
  "session_id": "session_2",
  "message": "Any safety tips for my walk home tonight?",
  "consent_to_retain": false
}
```
Response:
```json
{
  "session_id": "session_2",
  "reply": "Since you walk back from the metro around 9:30 PM and prefer well-lit main roads, stick to the main avenue route and keep your phone accessible.",
  "memory_retained": false,
  "recalled_context_count": 1
}
```

**Interaction 3 — Cross-user isolation (`synth_user_003`):**
Sending the exact same `session_2` prompt under `synth_user_003` returns `recalled_context_count: 0` and generic late-night walking guidance with zero reference to the metro or well-lit main roads.

**Interaction 4 — Validation & privacy hygiene:**
Malformed payloads missing `user_id` or `message` return HTTP `422 Unprocessable Entity` from FastAPI before any Hindsight client code executes. All API credentials remain strictly inside local `.env` files (excluded from version control), and every test run and screenshot uses synthetic identifiers (`synth_user_*`) rather than real personal data.

## Lessons Learned

1. **Test the negative consent path as hard as the positive one.** Verifying that `consent_to_retain: false` leaves `recalled_context_count` at `0` in a fresh session caught far more subtle assumptions than only checking happy-path recall.
2. **Expose minimal observability flags in your API response.** Adding `memory_retained` and `recalled_context_count` turned black-box LLM responses into testable, auditable contracts.
3. **Treat user isolation as a first-class test case.** Memory systems scoped by `user_id` should always have an automated regression test verifying that two users asking identical prompts never share context.
4. **Plan for memory deletion and authentication early.** Consent to store is only half the privacy story; real-world deployments also require JWT/OAuth identity enforcement (replacing caller-supplied `user_id`) and endpoints to inspect or delete individual memories stored in Hindsight.

Working through these tests reinforced why explicit boundaries matter when adding persistent agent memory to a backend. Hindsight handles `retain`, `recall`, and `reflect` cleanly across sessions, and pairing it with strict FastAPI validation, default-off consent, and repeatable isolation tests keeps the system reliable when it actually matters.

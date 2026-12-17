# SENTRA — Memory-Powered Personal Safety Assistant

SENTRA (Smart Emergency Navigation, Tracking and Response Assistant) is an AI-powered personal safety assistant prototype that uses Hindsight persistent memory to provide context-aware safety guidance.

## Problem

Traditional AI assistants often lack continuity between conversations. They may forget previously shared preferences and experiences, limiting their ability to provide personalized assistance.

## Solution

SENTRA demonstrates how persistent AI memory can improve personal safety assistance by retaining user-approved information and using relevant memories to generate context-aware responses in subsequent interactions.

## Key Features

- **Persistent Memory:** Stores user-approved information using Hindsight Retain.
- **Context-Aware Assistance:** Uses Hindsight Reflect to generate responses informed by relevant stored memories.
- **Consent Protection:** Requires explicit user consent before storing submitted memory.
- **Safety-Oriented Guidance:** Prioritizes immediate safety and recommends appropriate emergency resources.
- **Input Validation:** Uses Pydantic validation to handle invalid API requests.

## System Architecture

![SENTRA System Architecture](docs/images/SENTRA_System_Architecture.jpeg)

SENTRA currently uses a FastAPI backend integrated with Hindsight.

```mermaid
flowchart TD
    A["User / API Client"] --> B["FastAPI Backend"]
    B --> C["Memory Chat API"]
    C --> D{"Memory Submitted?"}
    D -->|Yes| E{"Consent Granted?"}
    E -->|No| F["HTTP 403"]
    E -->|Yes| G["Hindsight Retain"]
    G --> H[("Hindsight Memory Bank")]
    D -->|No| I["Skip Retain"]
    H --> J["Hindsight Reflect"]
    I --> J
    J --> K["Context-Aware Response"]
    K --> L["JSON Response"]
    L --> A
```


See [ARCHITECTURE.md](ARCHITECTURE.md) for the detailed architecture, processing workflows, API interactions and safety principles.

## Technology Stack

| Technology | Purpose |
|---|---|
| Python | Backend programming |
| FastAPI | REST API framework |
| Hindsight | Persistent AI memory |
| hindsight-client | Hindsight integration |
| Pydantic | Request validation |
| Pydantic Settings | Environment configuration |
| Uvicorn | ASGI server |

## Hindsight Integration

SENTRA uses the following Hindsight capabilities:

- **Retain:** Stores information after explicit consent.
- **Reflect:** Generates context-aware responses using relevant stored memories.
- **Recall:** A separate helper is available in the backend service, but the current chat endpoint does not directly invoke it.

The current prototype uses the shared memory bank `sentra-safety`. Individual user memory isolation is not yet implemented.

## API

**Endpoint:** `POST /api/v1/memory/chat`

Request example:

```json
{
  "message": "What precautions should I take when travelling alone?",
  "memory_consent": false,
  "memory_to_save": null
}
```

API documentation is available through Swagger at `/docs` when the backend is running.

## Run Locally

1. Clone this repository.
2. Navigate to the `backend` directory.
3. Create and activate a Python virtual environment.
4. Install dependencies:

   `pip install -r requirements.txt`

5. Configure environment variables using `.env.example`.
6. Start the backend:

   `uvicorn app.main:app --reload`

7. Open `http://127.0.0.1:8000/docs`.

## Project Documentation

| Document | Description |
|---|---|
| [Project Proposal](docs/SENTRA_Microsoft_Hackathon_Project_Proposal.pdf) | Project concept, objectives and proposal |
| [Emergency Response Workflow](docs/SENTRA_Emergency_Response_Workflow.pdf) | Emergency response workflow documentation |
| [System Architecture](ARCHITECTURE.md) | Architecture and component

## References

- [Hindsight Documentation](https://hindsight.vectorize.io/) — Official documentation for Hindsight persistent memory.
- [Hindsight GitHub Repository](https://github.com/vectorize-io/hindsight) — Open-source Hindsight implementation.
- [Vectorize: What Is Agent Memory?](https://vectorize.io/what-is-agent-memory) — Background on persistent memory in AI agents.
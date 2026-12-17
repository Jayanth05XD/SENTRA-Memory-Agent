# SENTRA - System Architecture

## 1. Overview

SENTRA (Smart Emergency Navigation, Tracking and Response Assistant) is an AI-powered personal safety assistant prototype using Hindsight persistent memory to provide context-aware responses.

The current implementation consists of a FastAPI backend integrated with Hindsight.

## 2. System Architecture

```mermaid
flowchart TD
    A["User / API Client"] --> B["FastAPI Backend"]
    B --> C["POST /api/v1/memory/chat"]
    C --> D{"Memory submitted?"}
    D -->|Yes| E{"Consent given?"}
    E -->|No| F["HTTP 403"]
    E -->|Yes| G["Hindsight Retain"]
    D -->|No| H["Skip Retention"]
    G --> I["Hindsight Memory Bank"]
    I --> J["Hindsight Reflect"]
    H --> J
    J --> K["Context-Aware Response"]
    K --> L["JSON Response"]
    L --> A
```

## 3. Core Components

### FastAPI Backend
Receives API requests, validates consent, coordinates Hindsight operations and returns responses.

### Memory Consent Validation
Checks explicit consent before storing submitted memory content. Requests to store information without consent are rejected with HTTP 403.

### Hindsight Retain
Stores user-approved information in the configured Hindsight memory bank.

### Hindsight Memory Bank
The current prototype uses the shared memory bank `sentra-safety`.

Individual user memory isolation is not yet implemented.

### Hindsight Reflect
Uses relevant stored memories to generate context-aware responses to later queries.

### Safety Instructions
The assistant is instructed to:
- Prioritize immediate safety.
- Recommend India's emergency number 112 when appropriate.
- Avoid inventing personal memories.
- Never claim real-time monitoring or emergency-service contact.
- Never delay or replace emergency SOS with AI assistance.

## 4. Request Workflow

1. User submits a message through the API.
2. FastAPI receives the message and optional memory content.
3. The backend validates memory consent.
4. If memory content is submitted without consent, HTTP 403 is returned.
5. If consent is provided, Hindsight Retain stores the approved information.
6. Hindsight Reflect generates a context-aware response.
7. FastAPI returns the response and memory-storage status.

## 5. API Endpoint

`POST /api/v1/memory/chat`

| Field | Description |
|---|---|
| `message` | User's message |
| `memory_consent` | Memory-storage consent |
| `memory_to_save` | Optional information to retain |

Interactive API documentation is available at `/docs` when the backend is running.

## 6. Technology Stack

| Technology | Purpose |
|---|---|
| Python | Programming language |
| FastAPI | Backend API |
| Hindsight | Persistent memory |
| hindsight-client | Hindsight integration |
| Pydantic Settings | Configuration |
| Uvicorn | ASGI server |

## 7. Privacy and Security

- Explicit consent is required before memory retention.
- API credentials are stored in environment variables.
- Secret files are excluded from Git.
- Synthetic information is used for demonstrations.
- Individual memory isolation and production-grade authentication remain future improvements.

## 8. Implementation Status

### Implemented
- FastAPI backend.
- Hindsight Retain integration.
- Hindsight Reflect integration.
- Consent validation.
- Context-aware responses.
- Emergency-related safety instructions.
- API error handling.

### Future Improvements
- Individual user memory isolation.
- Mobile application integration.
- Authentication and authorization.
- Expanded automated testing.
- Integration with the broader SENTRA emergency-safety application.

The current memory prototype does not implement automated emergency calling or emergency-service integration.

## 9. Conclusion

SENTRA demonstrates how persistent AI memory can improve the relevance and continuity of personal safety assistance. Its architecture combines FastAPI with Hindsight Retain and Reflect while maintaining the principle that emergency response must never depend on AI memory processing.

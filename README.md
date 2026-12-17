# SENTRA - Memory-Powered Personal Safety Assistant

SENTRA is an AI-powered personal safety assistant using Hindsight persistent memory.

## Problem
Traditional AI assistants forget previous conversations, limiting personalized guidance.

## Solution
SENTRA retains user-approved preferences and recalls relevant experiences to generate context-aware safety recommendations.

## Technology Stack
- Python
- FastAPI
- Hindsight
- Pydantic
- SQLAlchemy

## Hindsight Integration
- Retain: Store user-approved memories.
- Recall: Retrieve relevant previous experiences.
- Reflect: Generate context-aware responses.

## Run Locally
1. Navigate to the backend directory.
2. Create and activate a Python virtual environment.
3. Install dependencies using pip install -r requirements.txt.
4. Configure your local .env file using .env.example.
5. Run uvicorn app.main:app --reload.

## API
POST /api/v1/memory/chat

## Privacy and Safety
- Explicit consent is required for memory storage.
- API credentials must remain private.
- Demonstrations use synthetic data.
- AI must never replace or delay emergency SOS.

## Project Status
Hackathon prototype. Frontend integration, authentication, database persistence, and production security controls remain under development.

## References
- https://hindsight.vectorize.io/
- https://github.com/vectorize-io/hindsight

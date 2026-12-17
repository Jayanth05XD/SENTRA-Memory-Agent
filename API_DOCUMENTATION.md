\# SENTRA – API Documentation



\## 1. Overview



SENTRA provides a REST API built with FastAPI and integrated with Hindsight for persistent AI memory.



The API allows clients to:

\- Submit personal safety-related questions.

\- Store user-approved information using Hindsight Retain.

\- Generate context-aware responses using Hindsight Reflect.

\- Check application health and availability.



\## 2. Base URL



Local development:



`http://127.0.0.1:8000`



API version prefix:



`/api/v1`



\## 3. Available Endpoints



| Method | Endpoint | Description |

|---|---|---|

| POST | `/api/v1/memory/chat` | Submit a message and optionally retain a memory |

| GET | `/health` | Check application health |

| GET | `/` | Root endpoint |



\## 4. Memory Chat Endpoint



\### POST `/api/v1/memory/chat`



This endpoint processes a user message, optionally stores approved information and generates a context-aware response using Hindsight Reflect.



\### Request Body



Content-Type: `application/json`



| Field | Type | Required | Validation |

|---|---|---|---|

| `message` | String | Yes | Minimum 2, maximum 2000 characters |

| `memory\_consent` | Boolean | No | Defaults to `false` |

| `memory\_to\_save` | String or null | No | Maximum 1000 characters |



\### Example 1: Store an Approved Memory



Request:



```json

{

&#x20; "message": "What should Alex do before travelling alone?",

&#x20; "memory\_consent": true,

&#x20; "memory\_to\_save": "DEMO USER Alex prefers sharing his travel itinerary with a trusted contact before travelling alone."

}

```



Processing:

1\. FastAPI receives the request.

2\. The backend validates memory consent.

3\. Hindsight Retain stores the approved information.

4\. Hindsight Reflect generates a response using the configured memory bank.

5\. The API returns the generated answer and memory-storage status.



Example response:



```json

{

&#x20; "success": true,

&#x20; "answer": "Alex should share his travel itinerary with a trusted contact before travelling alone. Choosing well-lit and busy routes is also advisable.",

&#x20; "memory\_saved": true,

&#x20; "message": "Response generated successfully."

}

```



Note: The answer is illustrative. Actual responses are generated dynamically by Hindsight Reflect.



\### Example 2: Generate a Response Without Saving New Memory



Request:



```json

{

&#x20; "message": "What should Alex do before travelling alone?",

&#x20; "memory\_consent": false,

&#x20; "memory\_to\_save": null

}

```



Processing:

\- No new memory is submitted.

\- Hindsight Retain is skipped.

\- Hindsight Reflect processes the question using the configured memory bank.



Example response:



```json

{

&#x20; "success": true,

&#x20; "answer": "Alex should plan the journey, share travel details with a trusted contact and choose well-lit, busy routes.",

&#x20; "memory\_saved": false,

&#x20; "message": "Response generated successfully."

}

```



The answer is illustrative and may vary depending on available memories and the query.



\### Example 3: Memory Storage Without Consent



Request:



```json

{

&#x20; "message": "Remember this preference.",

&#x20; "memory\_consent": false,

&#x20; "memory\_to\_save": "DEMO USER Alex prefers travelling with a trusted companion at night."

}

```



Response:



HTTP Status: `403 Forbidden`



```json

{

&#x20; "detail": "Explicit consent is required to save a memory."

}

```



The backend rejects the request before sending the submitted information to Hindsight Retain.



\## 5. Response Schema



Successful responses follow this structure:



| Field | Type | Description |

|---|---|---|

| `success` | Boolean | Indicates successful processing |

| `answer` | String | AI-generated response |

| `memory\_saved` | Boolean | Indicates whether new information was retained |

| `message` | String | Processing status message |



\## 6. Hindsight Integration



SENTRA integrates with Hindsight through the Python `hindsight-client` library.



\### 6.1 Retain



Function:



`retain\_memory(content, consent)`



Purpose:

\- Validates consent at the service level.

\- Sends approved content to Hindsight.

\- Returns retention status and item count.



\### 6.2 Reflect



Function:



`reflect\_on\_memories(query, context)`



Purpose:

\- Sends the user's question to Hindsight Reflect.

\- Supplies SENTRA's safety-focused instructions.

\- Uses the configured memory bank.

\- Returns the generated response.



The current chat endpoint calls Retain when new memory content is submitted with consent and then calls Reflect to generate the answer.



\### 6.3 Recall



The service also contains a `recall\_memories(query)` helper that calls Hindsight Recall.



However, the current `/chat` endpoint does not directly invoke this helper. Its response-generation workflow uses Reflect.



\## 7. Error Handling and HTTP Status Codes



| Status Code | Meaning | Situation |

|---|---|---|

| 200 | OK | Request processed successfully |

| 403 | Forbidden | Memory submitted without explicit consent |

| 422 | Unprocessable Entity | Request validation failure |

| 502 | Bad Gateway | Unexpected error during memory processing |



Unexpected processing errors are returned with:



```json

{

&#x20; "detail": "The SENTRA Memory Agent could not process your request."

}

```



\## 8. Health and Root Endpoints



\### GET `/health`



Checks whether the application is running.



Example response:



```json

{

&#x20; "status": "healthy",

&#x20; "application": "SENTRA API",

&#x20; "environment": "development"

}

```



\### GET `/`



Returns basic API information.



Example response:



```json

{

&#x20; "message": "Welcome to SENTRA API",

&#x20; "docs": "/docs"

}

```



\## 9. Interactive API Documentation



SENTRA uses FastAPI's automatically generated Swagger UI.



When the backend is running, open:



`http://127.0.0.1:8000/docs`



Swagger UI allows developers to:

\- View available endpoints.

\- Inspect request schemas.

\- Submit test requests.

\- View HTTP status codes.

\- Inspect JSON responses.



\## 10. Configuration



The application loads configuration through Pydantic Settings and environment variables.



Important configuration variables:



| Variable | Purpose |

|---|---|

| `APP\_NAME` | Application name |

| `APP\_ENV` | Application environment |

| `DEBUG` | Debug configuration |

| `API\_V1\_PREFIX` | API version prefix |

| `HINDSIGHT\_API\_KEY` | Hindsight authentication |

| `HINDSIGHT\_BASE\_URL` | Hindsight service URL |

| `HINDSIGHT\_BANK\_ID` | Configured memory bank |



Default Hindsight configuration:



\- Base URL: `https://api.hindsight.ai`

\- Memory bank: `sentra-safety`



Never publish actual API keys or `.env` files.



\## 11. Current Limitations



\- The prototype uses one shared Hindsight memory bank.

\- Individual user memory isolation is not implemented.

\- Authentication and authorization require further development.

\- The memory API is not yet integrated with the complete mobile safety application.

\- Automated emergency calling and emergency-service integration are not implemented.



\## 12. Conclusion



The SENTRA API demonstrates how FastAPI and Hindsight can work together to provide persistent, context-aware AI assistance.



Through consent-controlled memory retention and Hindsight Reflect, the system can use relevant information from previous interactions to improve response continuity while maintaining safety-focused instructions.


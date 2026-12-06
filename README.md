# CortexAI

CortexAI is a generative-AI platform for automated content transformation, built with React and a Node.js/Express backend. It provides conversational AI, coding assistance, web search, PDF question answering, and presentation generation.

## Features

- Chat interface with conversation history
- Google sign-in using Firebase Authentication
- Auto routing plus specialized Chat, Coding, Search, PDF, and PPT agents
- Backend task tracking for multi-agent document-to-presentation workflows
- PDF, DOCX, PPTX, and TXT intake, plus pasted-text transformation
- PDF question answering, text extraction, and presentation generation
- Transformation modes with output format, length, language, tone, audience, and complexity settings
- User-scoped conversation and generated-output persistence
- Redis-backed shared memory

## Project structure

```text
frontend/                     React + Vite application
backend/
  gateway/                    API gateway (port 8000)
  services/
    auth/                      Authentication service (port 8001)
    chat/                      Conversation service (port 8002)
    agent/                     AI agent service (port 8003)
  shared/                      Shared memory and Redis utilities
  docker-compose.yml           Local Redis service
```

## Requirements

- Node.js and npm
- MongoDB, for persistent user and conversation data
- Redis, for shared memory features
- Firebase project credentials
- An AI provider API key (Groq is used by the chat, PDF, and presentation agents)

## Setup

Run `npm install` from each of these directories:

- `frontend/`
- `backend/gateway/`
- `backend/services/auth/`
- `backend/services/chat/`
- `backend/services/agent/`

Configure environment variables in `.env` files in the relevant application directories. Do not commit credentials.

| Directory | Variables |
| --- | --- |
| `frontend/` | `VITE_FIREBASE_API_KEY`, `VITE_SERVER_URL` (defaults to `http://localhost:8000`) |
| `backend/gateway/` | `PORT`, `AUTH_SERVICE`, `CHAT_SERVICE`, `AGENT_SERVICE` (default ports: 8000–8003) |
| `backend/services/auth/` | `PORT`, `MONGODB_URL`; add your Firebase Admin SDK key as `serviceAccountKey.json` |
| `backend/services/chat/` | `PORT`, `MONGODB_URL` |
| `backend/services/agent/` | `PORT`, `MONGODB_URL`, `GROQ_API_KEY`, and `TAVILY_API_KEY` for web search; `GROK_API_KEY` is optional |

The Firebase Admin SDK key must be at `backend/services/auth/serviceAccountKey.json`. This file and `.env` files are excluded from Git. Use your own credentials and never add them to the repository.

Start Redis from the `backend/` directory:

```sh
docker compose up -d redis
```

Run each backend service in its own terminal, from its directory:

```sh
npm run dev
```

Start the frontend from `frontend/`:

```sh
npm run dev
```

Vite prints the local frontend URL when it starts. The gateway proxies authentication, chat, and agent requests to the corresponding services.
Chat and agent APIs require an authenticated session, and the gateway verifies the
same Redis session again in the internal services. Agent requests are accepted as
background tasks and return a `taskId`; the frontend polls
`GET /api/agent/tasks/:taskId` for server-recorded step states and the completed result.
Research steps use Tavily results and include only source URLs returned by the provider.
Uploaded PDF/PPTX text is retained on its conversation (up to 50,000 extracted
characters) for follow-up questions. DOCX and TXT uploads and pasted content are
also normalized into conversation document context (up to 50,000 characters).
The current output selector generates PDF and PPTX files; DOCX export is planned
for a later implementation phase. Before model calls, document excerpts and
conversation history are bounded and completion lengths are capped to reduce
provider token-per-minute failures on large uploads.

## Checks

From `frontend/`, run the production build and linter:

```sh
npm run build
npm run lint
```

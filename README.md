# CortexAI

CortexAI is an AI-powered content transformation workspace. It analyzes documents and instructions, routes work to specialized agents, and turns source material into clear answers, research, PDFs, or editable presentations.

## Live Demo

[Open CortexAI](https://cortex-ai-dusky-tau.vercel.app/)

## What it does

- **Five specialized agents:** Chat, Coding, Search, PDF, and PPT. Auto routing selects an appropriate agent or workflow. CortexAI does not include an Image Agent.
- **Document-based work:** Upload PDF, DOCX, PPTX, or TXT files, or paste text. The current upload limit is 7 MB per file; extracted or pasted source context is bounded to 50,000 characters.
- **Transformation controls:** Choose a mode, output format, length, language, tone, audience, and complexity.
- **Agent task tracking:** Eligible workflows run as backend tasks with recorded steps and progress, rather than a frontend-only progress animation.
- **Conversation history:** Conversations are associated with the signed-in user and persisted by the chat service.
- **Research:** The Search Agent uses Tavily results and returns source links supplied by the search provider.
- **Voice input:** The chat composer can use the browser's Web Speech API. Browser support and microphone permission are required.
- **Generated files:** The current output flow supports downloadable PDF and PPTX files.

## Current limitations

- DOCX export, full document comparison, and some advanced transformation features are not implemented yet.
- The billing screen is a UI preview. Prices and paid-plan features are proposals; checkout, subscriptions, and payment processing are not connected.
- AI output depends on the configured model provider and should be reviewed before use.

## Architecture

```text
React + Vite frontend
        |
        v
Express API gateway :8000
  ├── Auth service   :8001
  ├── Chat service   :8002
  └── Agent service  :8003
        |
        ├── MongoDB (users, conversations, and agent tasks)
        └── Redis   (sessions and shared agent memory)
```

```text
frontend/                         React, Vite, Tailwind CSS
backend/
  gateway/                        API gateway
  services/auth/                  Firebase-backed authentication
  services/chat/                  Conversation persistence
  services/agent/                 Specialized agents and orchestration
  shared/                         Redis and shared authentication helpers
  docker-compose.yml              Local Redis service
```

## Requirements

- Node.js and npm (use a Node.js version supported by Vite 8)
- MongoDB
- Redis, or Docker to run the included Redis service
- A Firebase project with Google sign-in enabled
- A Groq API key for model-backed agent features
- A Tavily API key for web research
- An optional Grok API key for the Chat Agent

## Setup

### 1. Install dependencies

Install the frontend and backend workspace dependencies:

```sh
cd frontend
npm install
```

```sh
cd backend
npm install
```

### 2. Configure environment variables

Create a `.env` file in the corresponding directory. The values below are names and local defaults; provide your own credentials and service URLs.

| File location | Variables |
| --- | --- |
| `frontend/.env` | `VITE_FIREBASE_API_KEY`, `VITE_SERVER_URL` (defaults to `http://localhost:8000`) |
| `backend/gateway/.env` | `PORT` (default `8000`), `AUTH_SERVICE` (default `http://localhost:8001`), `CHAT_SERVICE` (default `http://localhost:8002`), `AGENT_SERVICE` (default `http://localhost:8003`), `REDIS_URL` (default `redis://localhost:6379`) |
| `backend/services/auth/.env` | `PORT` (default `8001`), `MONGODB_URL`, `REDIS_URL` (default `redis://localhost:6379`) |
| `backend/services/chat/.env` | `PORT` (default `8002`), `MONGODB_URL` |
| `backend/services/agent/.env` | `PORT` (default `8003`), `MONGODB_URL`, `REDIS_URL` (default `redis://localhost:6379`), `GROQ_API_KEY`, `GROQ_MODEL` (default `openai/gpt-oss-120b`), `TAVILY_API_KEY`, optional `GROK_API_KEY`, `GROK_MODEL`, `CHAT_SERVICE_URL` (default `http://localhost:8002`), `APP_TIME_ZONE` (default `Asia/Kolkata`) |

For local development, place the Firebase Admin service-account file at `backend/services/auth/serviceAccountKey.json`. On Railway, set `FIREBASE_SERVICE_ACCOUNT_JSON` to the service-account JSON instead. Configure the matching Firebase Web API key in `frontend/.env` and allow your local development domain in Firebase Authentication.

Keep `.env` files and `serviceAccountKey.json` private. Do not commit credentials or paste them into frontend source code.

### 3. Start Redis

From `backend/`:

```sh
docker compose up -d redis
```

Alternatively, point `REDIS_URL` to an existing Redis instance.

### 4. Start the services

Run each command in its own terminal, from the indicated directory:

```sh
cd backend/services/auth
npm run dev
```

```sh
cd backend/services/chat
npm run dev
```

```sh
cd backend/services/agent
npm run dev
```

```sh
cd backend/gateway
npm run dev
```

```sh
cd frontend
npm run dev
```

Open the local URL printed by Vite. The frontend calls the gateway at `http://localhost:8000` by default.

## Deploy the frontend to Vercel

Import this repository into Vercel and set the project **Root Directory** to `frontend`. The `vercel.json` commands then install dependencies in the frontend package, run the Vite production build, and publish `dist/`.

Add these environment variables in the Vercel project settings:

- `VITE_FIREBASE_API_KEY`: the API key for your Firebase web app.
- `VITE_SERVER_URL`: the public URL of your deployed CortexAI API gateway (not `localhost`).

Add the deployed Vercel domain to Firebase Authentication's authorized domains. The Vercel configuration deploys only the frontend; MongoDB, Redis, and the backend services must be hosted and configured separately. Redeploy after changing environment variables.

## Deploy the backend to Railway

The backend runs as one Railway service. The repository-root npm workspace and `start` script install the backend packages and launch auth, chat, agent, and gateway together. The gateway is the public entry point; the other services communicate over the container's local network.

Create one Railway service from this repository and leave its **Root Directory** at the repository root. Do not set a custom start command; Railway will use `npm start`. The Railway-provided `PORT` is used by the gateway, while the other services use internal ports `8001`-`8003`. The launcher defaults `NODE_ENV` to `production`.

Add a Redis service to the same Railway project and set the backend service's `REDIS_URL` using Railway's **Add Reference** option. Set `MONGODB_URL` to a reachable MongoDB instance and `FIREBASE_SERVICE_ACCOUNT_JSON` to the Firebase Admin service-account JSON. Agent features also need `GROQ_API_KEY` and `TAVILY_API_KEY`; `GROK_API_KEY` is optional. The variable names are listed in [`backend/.env.example`](./backend/.env.example). Keep secret values in Railway Variables, never in Git.

Generate a public domain for the backend service, then set the Vercel `VITE_SERVER_URL` to that URL. Add the Vercel domain to Firebase Authentication's authorized domains.

## Tests and checks

Run the backend tests from the backend workspace root:

```sh
cd backend
npm test
```

Run the frontend lint and production build:

```sh
cd frontend
npm run lint
npm run build
```

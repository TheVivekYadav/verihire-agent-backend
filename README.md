# VeriHire by vivek

**VeriHire** is an AI-powered technical interview platform. Candidates go through a voice-driven interview with an intelligent agent that evaluates coding skills, communication, and experience — then presents structured results to interviewers.

## 📂 Repository Structure

- **`core/`** — Express.js + TypeScript API. Handles authentication, profiles, interviews, billing, admin, and all database interactions (Neo4j, MongoDB, Qdrant).
- **`frontend/`** — Next.js 15 + React 19 web application. Provides the candidate interview UI, admin dashboard, and profile management.
- **`vivek/`** — Python voice agent (LiveKit + OpenAI). Conducts real-time AI interviews with speech-to-text, dynamic tool-calling, and persistent memory.

## 📄 Project Report

- The chapter outline is available in [docs/major-project-report-outline.md](docs/major-project-report-outline.md).
- The full report draft is available in [docs/major-project-report.md](docs/major-project-report.md).

## 🚀 Getting Started

For detailed setup instructions, please refer to the **[Setup Guide](core/SETUP_GUIDE.md)**.

### Quick Summary

1. **Prerequisites**:
   - Node.js ≥ 20 & npm
   - pnpm ≥ 9 (`npm i -g pnpm`)
   - Python 3.11+
   - Neo4j Database
   - LiveKit Account
   - Clerk Account

2. **Running the Core Backend**:
   ```bash
   cd core
   npm run dev
   ```

3. **Running the Frontend**:
   ```bash
   cd frontend
   pnpm dev
   ```

4. **Running the AI Voice Agent**:
   ```bash
   cd vivek
   python -m venv venv && source venv/bin/activate
   pip install -r requirements.txt
   python main.py dev
   ```

## 🐳 Docker

The project ships with a `docker-compose.yml` that starts the **Core Backend**, **Frontend**, and **Voice Agent** together. Databases (Neo4j, MongoDB, Qdrant) can be started with the `db` profile.

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) ≥ 24
- [Docker Compose](https://docs.docker.com/compose/install/) v2 (bundled with Docker Desktop)

### 1. Set environment variables

Copy the root example and fill in your values:

```bash
cp .env.example .env
```

Minimum required variables:

```bash
# Neo4j
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=your_neo4j_password

# Clerk
CLERK_SECRET_KEY=sk_test_your_clerk_secret_key
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...

# LiveKit
LIVEKIT_URL=wss://your-livekit-host.livekit.cloud
LIVEKIT_API_KEY=your_livekit_api_key
LIVEKIT_API_SECRET=your_livekit_api_secret

# OpenAI
OPENAI_API_KEY=sk-your_openai_api_key

# Deepgram
DEEPGRAM_API_KEY=your_deepgram_api_key

# Shared secret between core backend and voice agent
AGENT_SECRET=your_agent_secret
```

See `.env.example`, `core/.env.example`, and `vivek/.env.example` for the full list of available variables.

### 2. Build and start all services

```bash
# Start application services (core, agent, frontend)
docker compose up --build

# Also start local databases (Neo4j, MongoDB, Qdrant)
docker compose --profile db up --build
```

The following services will be available:

| Service        | URL / Port                          |
|----------------|-------------------------------------|
| Frontend       | http://localhost:3000               |
| Core Backend   | http://localhost:8000/api           |
| Neo4j Browser  | http://localhost:7474 *(db profile)*|
| Neo4j Bolt     | bolt://localhost:7687 *(db profile)*|

The Voice Agent connects outbound to LiveKit and does not expose a local port.

### 3. Run only a single service

```bash
# Core backend + Neo4j only
docker compose up --build core neo4j

# Voice agent only (assumes core is already running)
docker compose up --build agent
```

### 4. Stop all services

```bash
docker compose down
```

To also remove the persistent Neo4j data volume:

```bash
docker compose down -v
```

### 5. Build images individually

```bash
# Core backend
docker build -t verihire-core ./core

# Voice agent
docker build -t verihire-agent ./vivek

# Frontend
docker build -t verihire-frontend ./frontend
```

### 6. Run the core backend image standalone

```bash
docker run --rm \
  -p 8000:8000 \
  -e NEO4J_URI=bolt://<host>:7687 \
  -e NEO4J_USERNAME=neo4j \
  -e NEO4J_PASSWORD=your_password \
  -e CLERK_SECRET_KEY=sk_test_... \
  -e LIVEKIT_URL=wss://... \
  -e LIVEKIT_API_KEY=... \
  -e LIVEKIT_API_SECRET=... \
  -e AGENT_SECRET=... \
  verihire-core
```

## 🛠️ Scripts

- `neo4j.sh`: Helper script to manage the Neo4j Docker container.
- `deploy.sh`: Deploys all services to a remote VPS via Docker Compose.
- `manage-heroku.sh`: Heroku-specific management utilities.

## 🔧 Troubleshooting

| Problem | Fix |
|---------|-----|
| `docker compose up` fails with "network not found" | Run `docker compose up` from the repo root; the default bridge network is created automatically. |
| Core backend crashes on startup | Ensure `NEO4J_URI`, `CLERK_SECRET_KEY`, and `AGENT_SECRET` are set in `.env`. |
| Voice agent disconnects immediately | Check that `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` are correct. |
| Frontend shows auth error | Verify `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` match the same Clerk application. |
| Qdrant / vector search unavailable | Set `QDRANT_URL` to enable it; the system falls back to in-memory mode when unset. |

# VeriHire Backend

This is the backend repository for **VeriHire**, comprising multiple services to handle authentication, profile management, and AI agents.

## 📂 Repository Structure

- **`core/`**: The main Express.js backend handling API requests, authentication, and database interactions.
- **`vivek/`**: Contains Python-based AI agents (Profile Agent, Interview Agent).
- **`logs/`**: Directory for application logs.

## 🚀 Getting Started

For detailed setup instructions, please refer to the **[Setup Guide](core/SETUP_GUIDE.md)**.

### Quick Summary

1. **Prerequisites**:
   - Node.js & npm
   - Python 3.11+
   - Neo4j Database
   - LiveKit Account
   - Clerk Account

2. **Running the Core Backend**:
   ```bash
   cd core
   npm run dev
   ```

3. **Running the AI Agents**:
   ```bash
   # Ensure virtual environment is active
   source vivek/venv/bin/activate
   python vivek/main.py
   ```

## 🐳 Docker

The project ships with a `docker-compose.yml` that starts **Neo4j**, the **Core Backend**, and the **Voice Agent** as a single stack.

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) ≥ 24
- [Docker Compose](https://docs.docker.com/compose/install/) v2 (bundled with Docker Desktop)

### 1. Set environment variables

Create a `.env` file at the repository root (Docker Compose picks it up automatically):

```bash
# Neo4j
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=your_neo4j_password

# Clerk
CLERK_SECRET_KEY=sk_test_your_clerk_secret_key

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

# Optional overrides
# PORT=8000
# NODE_ENV=production
# FRONTEND_URL=http://localhost:3000
```

See `core/.env.example` and `vivek/.env.example` for the full list of available variables.

### 2. Build and start all services

```bash
docker compose up --build
```

The following services will be available:

| Service       | URL / Port                       |
|---------------|----------------------------------|
| Core Backend  | http://localhost:8000/api        |
| Neo4j Browser | http://localhost:7474            |
| Neo4j Bolt    | bolt://localhost:7687            |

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

- `start-all.sh`: Starts all services (Core + Agents).
- `stop-all.sh`: Stops all running services.
- `neo4j.sh`: Helper script to manage the Neo4j Docker container.

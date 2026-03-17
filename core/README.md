# VeriHire Core Backend

REST API backend for VeriHire platform, handling authentication, profile management, and LiveKit token generation.

## Architecture

This backend follows a clean, layered architecture with separation of concerns:

```
src/
├── config/         # Configuration modules (Database, Clerk, LiveKit)
├── middleware/     # Express middleware (Auth, Logging, Error handling)
├── services/       # Business logic layer
├── controllers/    # HTTP request handlers
├── routes/         # API route definitions
└── server.ts       # Express application entry point
```

## Features

- ✅ **Authentication** - Clerk integration with JWT validation
- ✅ **Authorization** - Paid user verification
- ✅ **LiveKit Token Generation** - Secure token generation for voice agents
- ✅ **Profile Management** - CRUD operations with Neo4j
- ✅ **Graph Visualization** - Profile relationship data
- ✅ **Request Logging** - Color-coded HTTP request logs
- ✅ **Error Handling** - Centralized error management

## Prerequisites

- Node.js >= 22.0.0
- Neo4j database running (bolt://localhost:7687)
- Clerk account with API keys
- LiveKit Cloud account with credentials

## Setup

### 1. Install Dependencies

\`\`\`bash
npm install
\`\`\`

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

\`\`\`bash
cp .env.example .env.local
\`\`\`

Required variables:
- `CLERK_SECRET_KEY` - From Clerk Dashboard
- `NEO4J_PASSWORD` - Your Neo4j password
- `LIVEKIT_*` - Already configured

### 3. Start Neo4j Database

Make sure Neo4j is running:

\`\`\`bash
# Check if Neo4j is running
neo4j status

# Start Neo4j if not running
neo4j start
\`\`\`

### 4. Start Development Server

\`\`\`bash
npm run dev
\`\`\`

Server will start on `http://localhost:8000`

## API Endpoints

### Health Check
\`\`\`
GET /api/health
\`\`\`
Returns server status and timestamp.

### LiveKit Token Generation
\`\`\`
POST /api/livekit/token
Authorization: Bearer <clerk-jwt-token>
Content-Type: application/json

{
  "roomName": "optional-custom-room-name",
  "agentName": "optional-agent-name"
}
\`\`\`

Returns:
\`\`\`json
{
  "token": "eyJhbGc...",
  "serverUrl": "wss://verihire-uddeysss.livekit.cloud",
  "roomName": "user_123-profile",
  "participantName": "John Doe"
}
\`\`\`

### Get Profile
\`\`\`
GET /api/profile
Authorization: Bearer <clerk-jwt-token>
\`\`\`

Returns user profile data from Neo4j.

### Get Profile Graph
\`\`\`
GET /api/profile/graph
Authorization: Bearer <clerk-jwt-token>
\`\`\`

Returns graph visualization data:
\`\`\`json
{
  "nodes": [
    { "id": "user_123", "label": "User", "name": "John" }
  ],
  "links": [
    { "source": "user_123", "target": "skill_1", "label": "HAS_SKILL" }
  ]
}
\`\`\`

### Update Profile
\`\`\`
PUT /api/profile
Authorization: Bearer <clerk-jwt-token>
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com"
}
\`\`\`

## Authentication

All protected endpoints require:
1. Valid Clerk JWT token in `Authorization` header
2. User must have `isPaid: true` in Clerk publicMetadata

## Project Structure

### Config Layer (`config/`)
- `database.ts` - Neo4j connection management
- `clerk.ts` - Clerk SDK configuration
- `livekit.ts` - LiveKit SDK configuration

### Middleware Layer (`middleware/`)
- `auth.ts` - Clerk authentication & authorization
- `logger.ts` - HTTP request logging
- `errorHandler.ts` - Global error handling

### Service Layer (`services/`)
- `auth.service.ts` - User authentication operations
- `livekit.service.ts` - Token generation logic
- `profile.service.ts` - Profile CRUD & graph operations

### Controller Layer (`controllers/`)
- `livekit.controller.ts` - LiveKit endpoint handlers
- `profile.controller.ts` - Profile endpoint handlers

### Route Layer (`routes/`)
- `livekit.routes.ts` - LiveKit routes
- `profile.routes.ts` - Profile routes
- `index.ts` - Main router

## Development

### Running in Development Mode

\`\`\`bash
npm run dev
\`\`\`

Uses `ts-node-dev` for auto-reload on file changes.

### Building for Production

\`\`\`bash
npm run build
\`\`\`

Compiles TypeScript to JavaScript in `dist/` directory.

### Running Production Build

\`\`\`bash
npm start
\`\`\`

## Integration with Voice Agent

The voice agent can update profiles through this backend:

\`\`\`typescript
// In voice-agent/src/tools/profile-v2.ts
const response = await fetch('http://localhost:8000/api/profile', {
  method: 'PUT',
  headers: {
    'Content-Type': 'application/json',
    'X-Agent-Secret': process.env.AGENT_SECRET,
  },
  body: JSON.stringify(profileData),
});
\`\`\`

## Frontend Integration

Update frontend to call this backend instead of Next.js API routes:

\`\`\`typescript
// Get Clerk token
import { useAuth } from '@clerk/nextjs';
const { getToken } = useAuth();

// Call core backend
const response = await fetch('http://localhost:8000/api/livekit/token', {
  method: 'POST',
  headers: {
    'Authorization': \`Bearer \${await getToken()}\`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    roomName: \`\${userId}-profile\`,
  }),
});
\`\`\`

## Logging

Logs include:
- HTTP requests with color-coded status codes
- Service operations (profile fetch, token generation)
- Errors with stack traces (development mode)

Example output:
\`\`\`
[2025-11-29T12:00:00.000Z] POST /api/livekit/token - 200 (45ms)
[LiveKit] Generating token for user: user_123, room: user_123-profile
[LiveKit] Token generated successfully for room: user_123-profile
\`\`\`

## Error Handling

All errors return consistent JSON:

\`\`\`json
{
  "error": "Error type",
  "message": "Detailed error message"
}
\`\`\`

Status codes:
- `401` - Unauthorized (invalid/missing token)
- `403` - Forbidden (unpaid user)
- `404` - Not found
- `500` - Internal server error

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `PORT` | Server port | No (default: 8000) |
| `NODE_ENV` | Environment | No (default: development) |
| `FRONTEND_URL` | CORS allowed origin | No (default: localhost:3000) |
| `CLERK_SECRET_KEY` | Clerk API key | Yes |
| `LIVEKIT_URL` | LiveKit server URL | Yes |
| `LIVEKIT_API_KEY` | LiveKit API key | Yes |
| `LIVEKIT_API_SECRET` | LiveKit API secret | Yes |
| `NEO4J_URI` | Neo4j connection URI | No (default: bolt://localhost:7687) |
| `NEO4J_USERNAME` | Neo4j username | No (default: neo4j) |
| `NEO4J_PASSWORD` | Neo4j password | Yes |
| `SENTRY_DSN` | Sentry Data Source Name | No (Sentry disabled when blank) |
| `SENTRY_TRACES_SAMPLE_RATE` | Performance trace sampling (0–1) | No (default: 0.1 prod / 1.0 dev) |

## Sentry Monitoring

Sentry is integrated for real-time error and performance monitoring.

### Local Setup

1. Create a free account at <https://sentry.io> and create a new **Node.js** project.
2. Copy the DSN from **Settings → Projects → \<project\> → Client Keys (DSN)**.
3. Add it to your `core/.env.local`:

```env
SENTRY_DSN=https://<key>@<org>.ingest.sentry.io/<project-id>
NODE_ENV=development
SENTRY_TRACES_SAMPLE_RATE=1.0   # capture all transactions locally
```

4. Start the server (`npm run dev`) — you should see:
   ```
   ✓ Sentry initialised (env: development, tracesSampleRate: 1)
   ```
5. Any unhandled server error (5xx) will now be forwarded to your Sentry dashboard automatically.

> **Tip**: Leave `SENTRY_DSN` blank (or unset) to disable Sentry entirely — useful when you don't have an account yet.

## Testing

Unit tests are powered by [Jest](https://jestjs.io/) with [ts-jest](https://kulshekhar.github.io/ts-jest/).

```bash
# Run all tests once
npm test

# Re-run on file change
npm run test:watch

# Run with coverage report
npm run test:coverage
```

Test files live alongside the source they test (`*.test.ts`).

## Next Steps

- [ ] Add request validation with Zod
- [x] Add unit tests with Jest
- [x] Add API documentation with Swagger
- [ ] Add rate limiting
- [ ] Add caching with Redis
- [x] Add monitoring with Sentry

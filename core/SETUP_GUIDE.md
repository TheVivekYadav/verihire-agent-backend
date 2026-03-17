# Backend Refactoring - Setup Guide

## ✅ Completion Status

### Implemented Components

#### 1. Directory Structure ✅
```
core/src/
├── config/
│   ├── database.ts       ✅ Neo4j connection management
│   ├── clerk.ts          ✅ Clerk SDK configuration
│   └── livekit.ts        ✅ LiveKit SDK configuration
├── middleware/
│   ├── auth.ts           ✅ Authentication & authorization
│   ├── logger.ts         ✅ HTTP request logging
│   └── errorHandler.ts   ✅ Global error handling
├── services/
│   ├── auth.service.ts   ✅ User authentication operations
│   ├── livekit.service.ts ✅ Token generation logic  
│   └── profile.service.ts ✅ Profile CRUD & graph ops
├── controllers/
│   ├── livekit.controller.ts ✅ LiveKit endpoints
│   └── profile.controller.ts ✅ Profile endpoints
├── routes/
│   ├── livekit.routes.ts ✅ LiveKit routes
│   ├── profile.routes.ts ✅ Profile routes
│   └── index.ts          ✅ Main router
└── server.ts             ✅ Express app entry point
```

#### 2. Dependencies Installed ✅
- @clerk/clerk-sdk-node
- livekit-server-sdk
- neo4j-driver
- express, cors, dotenv
- TypeScript & dev dependencies

#### 3. Configuration Files ✅
- package.json updated
- tsconfig.json (existing)
- .env.example created
- .env.local created
- README.md with full documentation

## 🚀 Next Steps

### Step 1: Configure Environment Variables

Edit `/home/vivek-yadav/vivek-verihire/backend-v2/core/.env.local`:

\`\`\`bash
# Update these values:
CLERK_SECRET_KEY=sk_test_... # From your Clerk Dashboard

NEO4J_PASSWORD=your_password # Your Neo4j password

# Already configured (verify they're correct):
LIVEKIT_URL=wss://verihire-uddeysss.livekit.cloud
LIVEKIT_API_KEY=APIpyjR8oi52BmN
LIVEKIT_API_SECRET=ChMXfhewsSil5QGaV3kuAqQMq4stncQIQHeKbtr4WAuA
\`\`\`

### Step 2: Verify Neo4j is Running

\`\`\`bash
# Check Neo4j status
neo4j status

# If not running, start it
neo4j start

# Test connection
neo4j console
\`\`\`

### Step 3: Start Core Backend

\`\`\`bash
cd /home/vivek-yadav/vivek-verihire/backend-v2/core
npm run dev
\`\`\`

Expected output:
\`\`\`
✨ ====================================== ✨
🚀 VeriHire Core Backend
✨ ====================================== ✨

✓ Server running on port 8000
✓ Environment: development
✓ API Base URL: http://localhost:8000/api
...
\`\`\`

### Step 4: Test the API

\`\`\`bash
# Test health endpoint
curl http://localhost:8000/api/health

# Expected response:
# {
#   "status": "ok",
#   "timestamp": "2025-11-29T...",
#   "service": "VeriHire Core Backend"
# }
\`\`\`

### Step 5: Update Frontend to Use Core Backend

#### 5.1 Update Environment Variables

In `/home/vivek-yadav/frontend/.env.local`, add:

\`\`\`bash
NEXT_PUBLIC_CORE_BACKEND_URL=http://localhost:8000
\`\`\`

#### 5.2 Update ProfileBuilder.tsx

Replace the token fetching code:

\`\`\`typescript
// OLD (Next.js API route)
const resp = await fetch(\`/api/livekit/token\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
        roomName: \`\${username}-profile\`,
        participantName: userDisplayName || username,
        room_config: { agents: [{}] }
    }),
});

// NEW (Core backend)
import { useAuth } from '@clerk/nextjs';

const { getToken } = useAuth();

const resp = await fetch(\`\${process.env.NEXT_PUBLIC_CORE_BACKEND_URL}/api/livekit/token\`, {
    method: 'POST',
    headers: {
        'Authorization': \`Bearer \${await getToken()}\`,
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({
        roomName: \`\${username}-profile\`,
        participantName: userDisplayName || username,
    }),
});
\`\`\`

#### 5.3 Update Graph Fetching

\`\`\`typescript
// OLD
const resp = await fetch('/api/profile/graph');

// NEW  
const resp = await fetch(\`\${process.env.NEXT_PUBLIC_CORE_BACKEND_URL}/api/profile/graph\`, {
    headers: {
        'Authorization': \`Bearer \${await getToken()}\`
    }
});
\`\`\`

### Step 6: Update Voice Agent Integration

In `/home/vivek-yadav/vivek-verihire/backend-v2/voice-agent/src/tools/profile-v2.ts`:

Add environment variable for core backend:
\`\`\`typescript
const CORE_BACKEND_URL = process.env.CORE_BACKEND_URL || 'http://localhost:8000';

// When saving profile
const response = await fetch(\`\${CORE_BACKEND_URL}/api/profile\`, {
    method: 'PUT',
    headers: {
        'Content-Type': 'application/json',
        // Use a shared secret for agent authentication
        'X-Agent-Secret': process.env.AGENT_SECRET,
    },
    body: JSON.stringify(profileData),
});
\`\`\`

## 📋 Verification Checklist

- [ ] Core backend starts without errors
- [ ] `/api/health` returns 200 OK
- [ ] Neo4j connection established
- [ ] Clerk configuration validated
- [ ] LiveKit configuration validated
- [ ] Frontend can fetch LiveKit tokens
- [ ] Frontend can fetch profile data
- [ ] Voice agent can update profiles
- [ ] All logs are readable and colored

## 🐛 Troubleshooting

### Error: "CLERK_SECRET_KEY is not defined"

Update `.env.local` with your Clerk secret key from the Clerk Dashboard.

### Error: "Neo4j connection failed"

1. Check if Neo4j is running: `neo4j status`
2. Verify connection details in `.env.local`
3. Test connection: `neo4j console`

### Error: "CORS policy blocked"

Update `FRONTEND_URL` in `.env.local` to match your frontend URL.

### Port 8000 already in use

Change the `PORT` in `.env.local` to a different port (e.g., 8080).

## 📊 Architecture Benefits

### Before (Everything in Frontend)
```
Frontend (Next.js)
  ├── /api/livekit/token
  ├── /api/profile/graph  
  └── /api/profile
  
❌ Mixed concerns
❌ Hard to test
❌ Tightly coupled
```

### After (Separated Backends)
```
Frontend (Next.js)
  └── UI Components

Core Backend (Express)
  ├── Authentication
  ├── Token Generation
  └── Profile API

Voice Agent Backend
  └── LiveKit Voice Agent

✅ Separated concerns
✅ Easy to test
✅ Independent deployment
✅ Clear responsibilities
```

## 🎯 Each File Has ONE Responsibility

| File | Responsibility |
|------|---------------|
| `auth.service.ts` | Clerk user operations |
| `livekit.service.ts` | Token generation only |
| `profile.service.ts` | Neo4j profile operations |
| `auth.ts` (middleware) | JWT validation |
| `livekit.controller.ts` | Token endpoint handler |
| `profile.controller.ts` | Profile endpoint handlers |
| `livekit.routes.ts` | Token route definition |
| `profile.routes.ts` | Profile route definitions |

## 📚 Documentation

- Core Backend README: `/home/vivek-yadav/vivek-verihire/backend-v2/core/README.md`
- API Documentation: See README for endpoint details
- Environment Variables: See `.env.example`

## 🔄 Migration Timeline

1. ✅ **Phase 1**: Core backend structure created
2. ⏳ **Phase 2**: Configure environment variables (YOU ARE HERE)
3. ⏳ **Phase 3**: Test core backend
4. ⏳ **Phase 4**: Update frontend integration
5. ⏳ **Phase 5**: Update voice agent integration
6. ⏳ **Phase 6**: Remove old Next.js API routes
7. ⏳ **Phase 7**: End-to-end testing

## ⚡ Quick Start Commands

\`\`\`bash
# Terminal 1: Core Backend
cd /home/vivek-yadav/vivek-verihire/backend-v2/core
npm run dev

# Terminal 2: Voice Agent
cd /home/vivek-yadav/vivek-verihire/backend-v2/voice-agent
pnpm run dev

# Terminal 3: Frontend
cd /home/vivek-yadav/frontend
npm run dev
\`\`\`

Then open:
- Frontend: http://localhost:3000
- Core Backend: http://localhost:8000/api
- Voice Agent: Running in background, dispatched by LiveKit

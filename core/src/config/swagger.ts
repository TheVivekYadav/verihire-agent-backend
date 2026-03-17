import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'VeriHire Core API',
            version: '1.0.0',
            description:
                'REST API for the VeriHire backend. Endpoints are protected by either ' +
                'Clerk JWT authentication (frontend users) or an Agent Secret header (voice agent).\n\n' +
                '**Authentication flow:**\n' +
                '1. Sign in with Clerk on the frontend (`clerk.signIn()` or the hosted sign-in page).\n' +
                '2. Retrieve the session token: `await clerk.session.getToken()`.\n' +
                '3. Pass the token as `Authorization: Bearer <token>` on every request.\n' +
                '4. To check who is signed in call `GET /api/auth/me`.\n' +
                '5. To sign out call `POST /api/auth/logout` then `clerk.signOut()` in the browser.',
            contact: {
                name: 'VeriHire',
            },
        },
        servers: [
            {
                url: '/api',
                description: 'API base path',
            },
        ],
        components: {
            securitySchemes: {
                ClerkAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description:
                        'Clerk session token. Pass the JWT returned by Clerk in the ' +
                        '`Authorization: Bearer <token>` header.',
                },
                AgentSecret: {
                    type: 'apiKey',
                    in: 'header',
                    name: 'x-agent-secret',
                    description: 'Shared secret used by the voice agent to authenticate server-to-server calls.',
                },
            },
            schemas: {
                Error: {
                    type: 'object',
                    properties: {
                        error: { type: 'string', example: 'Unauthorized' },
                        message: { type: 'string', example: 'Additional detail about the error' },
                    },
                },
                Profile: {
                    type: 'object',
                    description: 'User profile stored in Neo4j graph database',
                    properties: {
                        userId: { type: 'string', example: 'user_2abc123' },
                        name: { type: 'string', example: 'Jane Doe' },
                        email: { type: 'string', format: 'email', example: 'jane@example.com' },
                        skills: {
                            type: 'array',
                            items: { type: 'string' },
                            example: ['TypeScript', 'React', 'Node.js'],
                        },
                        experience: { type: 'number', example: 3 },
                        githubUsername: { type: 'string', example: 'janedoe' },
                        linkedinUrl: { type: 'string', example: 'https://linkedin.com/in/janedoe' },
                    },
                },
                ProfileGraph: {
                    type: 'object',
                    description: 'Graph visualization data for the user profile',
                    properties: {
                        nodes: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    id: { type: 'string' },
                                    label: { type: 'string' },
                                    type: { type: 'string' },
                                },
                            },
                        },
                        edges: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    source: { type: 'string' },
                                    target: { type: 'string' },
                                    label: { type: 'string' },
                                },
                            },
                        },
                    },
                },
                InterviewSession: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', example: '64f1a2b3c4d5e6f7a8b9c0d1' },
                        userId: { type: 'string', example: 'user_2abc123' },
                        topic: { type: 'string', example: 'React Hooks' },
                        score: { type: 'number', example: 82 },
                        summary: { type: 'string', example: 'Good understanding of useState and useEffect.' },
                        details: { type: 'object', additionalProperties: true },
                        createdAt: { type: 'string', format: 'date-time' },
                    },
                },
                DashboardStats: {
                    type: 'object',
                    properties: {
                        totalInterviews: { type: 'number', example: 12 },
                        averageScore: { type: 'number', example: 74.5 },
                        topTopics: {
                            type: 'array',
                            items: { type: 'string' },
                            example: ['JavaScript', 'System Design'],
                        },
                        recentActivity: {
                            type: 'array',
                            items: { type: 'object', additionalProperties: true },
                        },
                    },
                },
                Topic: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', example: 'react' },
                        name: { type: 'string', example: 'React' },
                        category: { type: 'string', example: 'dev' },
                        description: { type: 'string', example: 'Modern React development with hooks.' },
                        subtopics: {
                            type: 'array',
                            items: { type: 'string' },
                            example: ['Hooks', 'Context API', 'Performance'],
                        },
                    },
                },
                SqlSchema: {
                    type: 'object',
                    description: 'SQLite schema used for the SQL practice sandbox',
                    additionalProperties: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                name: { type: 'string' },
                                type: { type: 'string' },
                            },
                        },
                    },
                    example: {
                        users: [
                            { name: 'id', type: 'INTEGER' },
                            { name: 'name', type: 'TEXT' },
                        ],
                    },
                },
                LiveKitToken: {
                    type: 'object',
                    properties: {
                        token: { type: 'string', example: 'eyJhbGciOi...' },
                        roomName: { type: 'string', example: 'interview-room-user_2abc123' },
                        serverUrl: { type: 'string', example: 'wss://your-livekit-server.livekit.cloud' },
                    },
                },
            },
        },
        paths: {
            // ── Auth ─────────────────────────────────────────────────────────────
            // Authentication is handled by Clerk (https://clerk.com).
            // 1. On the frontend call `clerk.signIn()` or use Clerk's hosted
            //    sign-in page.  Clerk returns a short-lived JWT session token.
            // 2. Pass that token in every API request:
            //      Authorization: Bearer <clerk-session-token>
            // 3. To sign out, call POST /api/auth/logout (revokes the server
            //    session) **and** call `clerk.signOut()` in the browser.
            '/auth/me': {
                get: {
                    tags: ['Auth'],
                    summary: 'Get current user info',
                    description:
                        'Returns the authenticated user\'s ID, name, email and paid status. ' +
                        'Call this immediately after sign-in to retrieve the userId needed for other requests.',
                    security: [{ ClerkAuth: [] }],
                    responses: {
                        200: {
                            description: 'User info',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            userId: { type: 'string', example: 'user_2abc123' },
                                            name: { type: 'string', example: 'Jane Doe' },
                                            email: { type: 'string', format: 'email', example: 'jane@example.com' },
                                            isPaid: { type: 'boolean', example: true },
                                        },
                                    },
                                },
                            },
                        },
                        401: { description: 'Missing or invalid Clerk token', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },
            '/auth/logout': {
                post: {
                    tags: ['Auth'],
                    summary: 'Log out (revoke session)',
                    description:
                        'Revokes the current Clerk session on the server so the JWT is rejected ' +
                        'on future requests. After calling this endpoint you should also call ' +
                        '`clerk.signOut()` in the browser to clear the local session.',
                    security: [{ ClerkAuth: [] }],
                    responses: {
                        200: {
                            description: 'Logged out successfully',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            message: { type: 'string', example: 'Logged out successfully' },
                                        },
                                    },
                                },
                            },
                        },
                        401: { description: 'Missing or invalid Clerk token', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            // ── Health ──────────────────────────────────────────────────────────
            '/health': {                get: {
                    tags: ['Health'],
                    summary: 'Health check',
                    description: 'Returns the current server status and timestamp.',
                    responses: {
                        200: {
                            description: 'Server is healthy',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            status: { type: 'string', example: 'ok' },
                                            timestamp: { type: 'string', format: 'date-time' },
                                            service: { type: 'string', example: 'VeriHire Core Backend' },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },

            // ── LiveKit ──────────────────────────────────────────────────────────
            '/livekit/token': {
                post: {
                    tags: ['LiveKit'],
                    summary: 'Generate LiveKit access token (connect to agent)',
                    description:
                        'Creates a short-lived LiveKit JWT that the frontend uses to join ' +
                        'a voice-agent room. Requires a paid Clerk subscription.\n\n' +
                        '**How to connect to an agent:**\n' +
                        '1. Call this endpoint (optionally with `agentName` to auto-dispatch a specific agent).\n' +
                        '2. Use the returned `token` and `serverUrl` with the LiveKit client SDK:\n' +
                        '   ```js\n' +
                        '   const room = new Room();\n' +
                        '   await room.connect(serverUrl, token);\n' +
                        '   ```\n' +
                        '3. The agent will join the room automatically once a participant connects.\n\n' +
                        'To add **more agents** after the room is created use `POST /livekit/room/dispatch-agent`.\n' +
                        'To invite a **real person** use `POST /livekit/room/invite`.',
                    security: [{ ClerkAuth: [] }],
                    requestBody: {
                        required: false,
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        roomName: {
                                            type: 'string',
                                            description: 'Optional room name. Auto-generated when omitted.',
                                            example: 'interview-room-user_2abc123',
                                        },
                                        agentName: {
                                            type: 'string',
                                            description: 'Optional agent participant name.',
                                            example: 'VeriHire-Agent',
                                        },
                                    },
                                },
                            },
                        },
                    },
                    responses: {
                        200: {
                            description: 'Token generated successfully',
                            content: {
                                'application/json': {
                                    schema: { $ref: '#/components/schemas/LiveKitToken' },
                                },
                            },
                        },
                        401: { description: 'Missing or invalid Clerk token', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        403: { description: 'Paid subscription required', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Token generation failed', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },
            '/livekit/room/dispatch-agent': {
                post: {
                    tags: ['LiveKit'],
                    summary: 'Dispatch an additional agent into an existing room',
                    description:
                        'Sends a server-to-server dispatch request to LiveKit so that a named ' +
                        'agent worker joins a room that is already running. Use this when you ' +
                        'want to add a **second agent** (e.g. an interviewer AND a note-taker) ' +
                        'after the room has been created.',
                    security: [{ ClerkAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['roomName', 'agentName'],
                                    properties: {
                                        roomName: {
                                            type: 'string',
                                            description: 'Name of the existing LiveKit room.',
                                            example: 'interview-room-user_2abc123',
                                        },
                                        agentName: {
                                            type: 'string',
                                            description: 'Name of the agent worker to dispatch.',
                                            example: 'VeriHire-Interviewer',
                                        },
                                        metadata: {
                                            type: 'string',
                                            description: 'Optional JSON string passed to the agent on startup.',
                                            example: '{"topic":"React Hooks"}',
                                        },
                                    },
                                },
                            },
                        },
                    },
                    responses: {
                        200: {
                            description: 'Agent dispatched successfully',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            dispatchId: { type: 'string', example: 'dp_abc123' },
                                            roomName: { type: 'string', example: 'interview-room-user_2abc123' },
                                            agentName: { type: 'string', example: 'VeriHire-Interviewer' },
                                        },
                                    },
                                },
                            },
                        },
                        400: { description: 'roomName or agentName missing', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        401: { description: 'Missing or invalid Clerk token', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Dispatch failed', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },
            '/livekit/room/invite': {
                post: {
                    tags: ['LiveKit'],
                    summary: 'Generate a token for a real person to join an existing room',
                    description:
                        'Creates a short-lived LiveKit JWT for any human participant ' +
                        '(e.g. a recruiter, mentor, or additional candidate) to join a room ' +
                        'that already exists. The returned token should be used with the ' +
                        'LiveKit client SDK exactly like the token from `POST /livekit/token`.',
                    security: [{ ClerkAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['roomName', 'participantIdentity', 'participantName'],
                                    properties: {
                                        roomName: {
                                            type: 'string',
                                            description: 'Name of the existing LiveKit room to join.',
                                            example: 'interview-room-user_2abc123',
                                        },
                                        participantIdentity: {
                                            type: 'string',
                                            description: 'Unique identifier for the new participant (e.g. their Clerk userId or email).',
                                            example: 'recruiter_user_9xyz',
                                        },
                                        participantName: {
                                            type: 'string',
                                            description: 'Display name shown to other participants.',
                                            example: 'Alice (Recruiter)',
                                        },
                                    },
                                },
                            },
                        },
                    },
                    responses: {
                        200: {
                            description: 'Invite token generated',
                            content: {
                                'application/json': {
                                    schema: { $ref: '#/components/schemas/LiveKitToken' },
                                },
                            },
                        },
                        400: { description: 'Required fields missing', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        401: { description: 'Missing or invalid Clerk token', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Token generation failed', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            // ── Profile ──────────────────────────────────────────────────────────
            '/profile': {
                get: {
                    tags: ['Profile'],
                    summary: 'Get current user profile',
                    description: 'Returns the Neo4j graph profile for the authenticated user. Requires a paid subscription.',
                    security: [{ ClerkAuth: [] }],
                    responses: {
                        200: {
                            description: 'Profile data',
                            content: {
                                'application/json': {
                                    schema: { $ref: '#/components/schemas/Profile' },
                                },
                            },
                        },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        403: { description: 'Paid subscription required', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        404: { description: 'Profile not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
                put: {
                    tags: ['Profile'],
                    summary: 'Update current user profile',
                    description: 'Updates the authenticated user\'s profile fields in Neo4j. Send only the fields you want to change.',
                    security: [{ ClerkAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    description: 'Partial profile object. Any subset of profile fields may be sent.',
                                    properties: {
                                        name: { type: 'string', example: 'Jane Doe' },
                                        skills: { type: 'array', items: { type: 'string' }, example: ['React', 'Node.js'] },
                                        experience: { type: 'number', example: 3 },
                                    },
                                    additionalProperties: true,
                                },
                            },
                        },
                    },
                    responses: {
                        200: {
                            description: 'Profile updated',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            success: { type: 'boolean', example: true },
                                            message: { type: 'string', example: 'Profile updated successfully' },
                                        },
                                    },
                                },
                            },
                        },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        403: { description: 'Paid subscription required', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            '/profile/graph': {
                get: {
                    tags: ['Profile'],
                    summary: 'Get profile graph visualization data',
                    description: 'Returns nodes and edges suitable for rendering the skill graph in the frontend.',
                    security: [{ ClerkAuth: [] }],
                    responses: {
                        200: {
                            description: 'Graph data',
                            content: {
                                'application/json': {
                                    schema: { $ref: '#/components/schemas/ProfileGraph' },
                                },
                            },
                        },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        403: { description: 'Paid subscription required', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            '/profile/github': {
                post: {
                    tags: ['Profile'],
                    summary: 'Link GitHub account',
                    description:
                        'Scrapes the public GitHub profile for the given username and enriches ' +
                        'the user\'s Neo4j profile with languages, repositories and topics.',
                    security: [{ ClerkAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['githubUsername'],
                                    properties: {
                                        githubUsername: {
                                            type: 'string',
                                            example: 'janedoe',
                                        },
                                    },
                                },
                            },
                        },
                    },
                    responses: {
                        200: {
                            description: 'GitHub profile linked',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            success: { type: 'boolean', example: true },
                                        },
                                        additionalProperties: true,
                                    },
                                },
                            },
                        },
                        400: { description: 'githubUsername is required', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            '/profile/linkedin': {
                put: {
                    tags: ['Profile'],
                    summary: 'Save / update LinkedIn URL',
                    description: 'Stores the user\'s LinkedIn profile URL so it can be displayed in the dashboard.',
                    security: [{ ClerkAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['linkedinUrl'],
                                    properties: {
                                        linkedinUrl: {
                                            type: 'string',
                                            example: 'https://linkedin.com/in/janedoe',
                                        },
                                    },
                                },
                            },
                        },
                    },
                    responses: {
                        200: {
                            description: 'LinkedIn URL saved',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            success: { type: 'boolean', example: true },
                                            message: { type: 'string', example: 'LinkedIn URL saved successfully' },
                                        },
                                    },
                                },
                            },
                        },
                        400: { description: 'Invalid or missing linkedinUrl', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            '/profile/agent': {
                post: {
                    tags: ['Profile (Agent)'],
                    summary: 'Save agent-collected profile data',
                    description:
                        'Called by the voice agent after a profile-creation session. ' +
                        'Persists structured profile data to Neo4j. ' +
                        'The `userId` must be provided in the request body.',
                    security: [{ AgentSecret: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['userId'],
                                    properties: {
                                        userId: { type: 'string', example: 'user_2abc123' },
                                        data: {
                                            type: 'object',
                                            description: 'Structured profile data collected by the agent.',
                                            additionalProperties: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                    responses: {
                        200: {
                            description: 'Profile saved',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            success: { type: 'boolean', example: true },
                                            message: { type: 'string', example: 'Profile saved successfully' },
                                            graph: { type: 'object', additionalProperties: true },
                                        },
                                    },
                                },
                            },
                        },
                        400: { description: 'userId is required', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        401: { description: 'Missing or invalid agent secret', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            '/profile/{userId}': {
                get: {
                    tags: ['Profile (Agent)'],
                    summary: 'Get a user profile by userId (agent)',
                    description:
                        'Fetches the full profile of a candidate. ' +
                        'Used by the interview agent to personalise questions.',
                    security: [{ AgentSecret: [] }],
                    parameters: [
                        {
                            name: 'userId',
                            in: 'path',
                            required: true,
                            schema: { type: 'string' },
                            description: 'Clerk user ID of the candidate',
                            example: 'user_2abc123',
                        },
                    ],
                    responses: {
                        200: {
                            description: 'Profile data',
                            content: {
                                'application/json': {
                                    schema: { $ref: '#/components/schemas/Profile' },
                                },
                            },
                        },
                        400: { description: 'userId is required', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        401: { description: 'Missing or invalid agent secret', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        404: { description: 'Profile not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            // ── Interview ────────────────────────────────────────────────────────
            '/interview/save': {
                post: {
                    tags: ['Interview (Agent)'],
                    summary: 'Save interview results',
                    description:
                        'Called by the voice agent after a session ends to persist the ' +
                        'interview outcome in MongoDB. The `userId` must be included in the body.',
                    security: [{ AgentSecret: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['userId', 'topic'],
                                    properties: {
                                        userId: { type: 'string', example: 'user_2abc123' },
                                        topic: { type: 'string', example: 'React Hooks' },
                                        score: { type: 'number', example: 82 },
                                        summary: {
                                            type: 'string',
                                            example: 'Good understanding of useState and useEffect.',
                                        },
                                        details: { type: 'object', additionalProperties: true },
                                    },
                                },
                            },
                        },
                    },
                    responses: {
                        200: {
                            description: 'Interview saved',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            success: { type: 'boolean', example: true },
                                            interview: { $ref: '#/components/schemas/InterviewSession' },
                                        },
                                    },
                                },
                            },
                        },
                        400: { description: 'Missing required fields', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        401: { description: 'Missing or invalid agent secret', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            '/interview/history': {
                get: {
                    tags: ['Interview'],
                    summary: 'Get interview history',
                    description: 'Returns all past interview sessions for the authenticated user from MongoDB.',
                    security: [{ ClerkAuth: [] }],
                    responses: {
                        200: {
                            description: 'Interview sessions',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            sessions: {
                                                type: 'array',
                                                items: { $ref: '#/components/schemas/InterviewSession' },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            // ── Dashboard ────────────────────────────────────────────────────────
            '/dashboard/stats': {
                get: {
                    tags: ['Dashboard'],
                    summary: 'Get dashboard statistics',
                    description: 'Returns aggregated interview statistics for the authenticated user.',
                    security: [{ ClerkAuth: [] }],
                    responses: {
                        200: {
                            description: 'Dashboard statistics',
                            content: {
                                'application/json': {
                                    schema: { $ref: '#/components/schemas/DashboardStats' },
                                },
                            },
                        },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            // ── SQL Sandbox ──────────────────────────────────────────────────────
            '/sql/execute': {
                post: {
                    tags: ['SQL Sandbox'],
                    summary: 'Execute a SQL query',
                    description:
                        'Runs a SQL query against the in-memory SQLite sandbox database ' +
                        'and returns the results. Useful for practising SQL interview questions.',
                    security: [{ ClerkAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['query'],
                                    properties: {
                                        query: {
                                            type: 'string',
                                            example: 'SELECT * FROM users LIMIT 5',
                                        },
                                    },
                                },
                            },
                        },
                    },
                    responses: {
                        200: {
                            description: 'Query result',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            rows: {
                                                type: 'array',
                                                items: { type: 'object', additionalProperties: true },
                                            },
                                            rowCount: { type: 'number', example: 5 },
                                        },
                                    },
                                },
                            },
                        },
                        400: { description: 'Query is required', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            '/sql/schema': {
                get: {
                    tags: ['SQL Sandbox'],
                    summary: 'Get SQL sandbox schema',
                    description: 'Returns the table and column definitions of the SQLite sandbox database.',
                    security: [{ ClerkAuth: [] }],
                    responses: {
                        200: {
                            description: 'Database schema',
                            content: {
                                'application/json': {
                                    schema: { $ref: '#/components/schemas/SqlSchema' },
                                },
                            },
                        },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            // ── Resume ───────────────────────────────────────────────────────────
            '/resume/upload': {
                post: {
                    tags: ['Resume'],
                    summary: 'Upload and parse a resume',
                    description:
                        'Accepts a resume file (PDF, DOCX, or TXT, max 5 MB) as multipart ' +
                        'form data. Extracts text, parses structured profile data and saves it ' +
                        'to Neo4j, MongoDB, and the vector store.',
                    security: [{ ClerkAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            'multipart/form-data': {
                                schema: {
                                    type: 'object',
                                    required: ['resume'],
                                    properties: {
                                        resume: {
                                            type: 'string',
                                            format: 'binary',
                                            description: 'Resume file (PDF / DOCX / TXT, max 5 MB)',
                                        },
                                    },
                                },
                            },
                        },
                    },
                    responses: {
                        200: {
                            description: 'Resume uploaded and profile updated',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            success: { type: 'boolean', example: true },
                                            message: {
                                                type: 'string',
                                                example: 'Resume uploaded and profile updated successfully',
                                            },
                                            parsed: { type: 'object', additionalProperties: true },
                                        },
                                    },
                                },
                            },
                        },
                        400: {
                            description: 'No file provided or unsupported file type',
                            content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
                        },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            // ── Topics ───────────────────────────────────────────────────────────
            '/topics': {
                get: {
                    tags: ['Topics'],
                    summary: 'List all interview topics',
                    description: 'Returns every available interview topic grouped by category.',
                    security: [{ ClerkAuth: [] }],
                    responses: {
                        200: {
                            description: 'Topics list',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            categories: {
                                                type: 'array',
                                                items: { type: 'string' },
                                                example: ['core', 'dev'],
                                            },
                                            topics: {
                                                type: 'array',
                                                items: { $ref: '#/components/schemas/Topic' },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            '/topics/{id}': {
                get: {
                    tags: ['Topics'],
                    summary: 'Get a topic by ID',
                    description: 'Returns details for a single interview topic, including its subtopics.',
                    security: [{ ClerkAuth: [] }],
                    parameters: [
                        {
                            name: 'id',
                            in: 'path',
                            required: true,
                            schema: { type: 'string' },
                            description: 'Topic identifier',
                            example: 'react',
                        },
                    ],
                    responses: {
                        200: {
                            description: 'Topic details',
                            content: {
                                'application/json': {
                                    schema: { $ref: '#/components/schemas/Topic' },
                                },
                            },
                        },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        404: { description: 'Topic not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },

            '/topics/category/{category}': {
                get: {
                    tags: ['Topics'],
                    summary: 'Get topics by category',
                    description: 'Returns all interview topics that belong to the given category (`core` or `dev`).',
                    security: [{ ClerkAuth: [] }],
                    parameters: [
                        {
                            name: 'category',
                            in: 'path',
                            required: true,
                            schema: { type: 'string', enum: ['core', 'dev'] },
                            description: 'Topic category',
                            example: 'dev',
                        },
                    ],
                    responses: {
                        200: {
                            description: 'Filtered topics',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            category: { type: 'string', example: 'dev' },
                                            topics: {
                                                type: 'array',
                                                items: { $ref: '#/components/schemas/Topic' },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                        401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                        500: { description: 'Server error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
                    },
                },
            },
        },
    },
    apis: [], // All paths are defined inline above
};

export const swaggerSpec = swaggerJsdoc(options);

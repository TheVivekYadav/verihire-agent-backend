import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';
import { requestLogger } from './middleware/logger';
import { errorHandler } from './middleware/errorHandler';
import { initDriver, closeDriver, verifyConnectivity } from './config/database';
import { initMongoDB, closeMongoDB } from './config/mongodb';
import { validateClerkConfig } from './config/clerk';
import { validateLiveKitConfig } from './config/livekit';
import { swaggerSpec } from './config/swagger';
import { initSentry, Sentry } from './config/sentry';
import routes from './routes';
import { Server } from 'http';
import { resolve } from 'path';

// Load environment variables
dotenv.config();

// Initialise Sentry as early as possible (before routes / middleware)
initSentry();

const app = express();
const PORT = process.env.PORT || 8000;

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL?.split(',') || ['http://localhost:3000'],
    credentials: true,
}));

// Security headers
app.use(helmet());

// HTTPS redirect in production (when behind a proxy/load-balancer)
if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
    app.use((req, res, next) => {
        if (req.header('x-forwarded-proto') !== 'https') {
            return res.redirect(301, `https://${req.header('host')}${req.url}`);
        }
        next();
    });
}

// Rate limiting – applied to all /api/* routes
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later.' },
});

app.use(express.json());
app.use(requestLogger);

// Routes
app.use('/api', apiLimiter, routes);

// API Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
// Expose raw OpenAPI spec as JSON
app.get('/api-docs.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
});

// Sentry error handler – must come after all controllers/routes and before
// any other error-handling middleware so that Sentry captures all exceptions.
Sentry.setupExpressErrorHandler(app);

// Error handling (must be last)
app.use(errorHandler);

const connectWithRetry = async (retries = 5) => {
    while (retries) {
        try {
            await verifyConnectivity();
            console.log('✓ Neo4j connectivity verified');
            return;
        } catch (err) {
            console.log('⏳ Waiting for Neo4j...');
            retries--;
            await new Promise(res => setTimeout(res, 5000));
        }
    }
    throw new Error('Neo4j connection failed');
};
let server: Server | null = null;

// Initialize connections and start server
const startServer = async () => {
    try {
        // Validate configurations
        console.log('🔧 Validating configuration...');
        validateClerkConfig();
        validateLiveKitConfig();

        // Initialize database
        console.log('🔌 Initializing Neo4j connection...');
        await connectWithRetry();

        // Initialize MongoDB (optional – only if MONGODB_URI is set)
        console.log('🔌 Initializing MongoDB connection...');
        await initMongoDB();

        // Start server
        server = app.listen(PORT, () => {
            console.log('');
            console.log('✨ ====================================== ✨');
            console.log('🚀 VeriHire Core Backend');
            console.log('✨ ====================================== ✨');
            console.log('');
            console.log(`✓ Server running on port ${PORT}`);
            console.log(`✓ Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`✓ API Base URL: http://localhost:${PORT}/api`);
            console.log(`✓ API Docs:     http://localhost:${PORT}/api-docs`);
            console.log('');
            console.log('📍 Available endpoints:');
            console.log(`   - GET  http://localhost:${PORT}/api`);
            console.log(`   - GET  http://localhost:${PORT}/api/health`);
            console.log(`   - GET  http://localhost:${PORT}/api/auth/me                [clerk auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/auth/logout             [clerk auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/livekit/token          [clerk auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/livekit/room/dispatch-agent [clerk auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/livekit/room/invite    [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/profile                [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/profile/graph          [clerk auth]`);
            console.log(`   - PUT  http://localhost:${PORT}/api/profile                [clerk auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/profile/github         [clerk auth]`);
            console.log(`   - PUT  http://localhost:${PORT}/api/profile/linkedin       [clerk auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/profile/agent          [agent auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/profile/:userId        [agent auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/interview/save         [agent auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/interview/history      [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/interview/:id          [clerk auth]`);
            console.log(`   - DELETE http://localhost:${PORT}/api/interview/:id        [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/dashboard/stats        [clerk auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/sql/execute            [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/sql/schema             [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/resume                 [clerk auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/resume/upload          [clerk auth]`);
            console.log(`   - DELETE http://localhost:${PORT}/api/resume               [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/topics                 [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/topics/:id             [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/topics/category/:cat   [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/profile/completeness   [clerk auth]`);
            console.log(`   - DELETE http://localhost:${PORT}/api/profile/skill/:name  [clerk auth]`);
            console.log('');
            console.log('✨ ====================================== ✨');
            console.log('');
        });
    } catch (error) {
        console.error('❌ Failed to start server:', error);
        process.exit(1);
    }
};

// Graceful shutdown
const shutdown = async () => {
    console.log('');
    console.log('🛑 Shutting down gracefully...');
    if (server) {
        await new Promise((resolve) => server!.close(resolve))
    }
    await closeDriver();
    await closeMongoDB();
    console.log('✓ Database connections closed');
    process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start the server
startServer();

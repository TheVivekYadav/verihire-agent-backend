import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { requestLogger } from './middleware/logger';
import { errorHandler } from './middleware/errorHandler';
import { initDriver, closeDriver, verifyConnectivity } from './config/database';
import { validateClerkConfig } from './config/clerk';
import { validateLiveKitConfig } from './config/livekit';
import routes from './routes';

// Load environment variables
dotenv.config({ path: '.env.local' });

const app = express();
const PORT = process.env.PORT || 8000;

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
}));
app.use(express.json());
app.use(requestLogger);

// Routes
app.use('/api', routes);

// Error handling (must be last)
app.use(errorHandler);

// Initialize connections and start server
const startServer = async () => {
    try {
        // Validate configurations
        console.log('🔧 Validating configuration...');
        validateClerkConfig();
        validateLiveKitConfig();

        // Initialize database
        console.log('🔌 Initializing Neo4j connection...');
        await verifyConnectivity();

        // Start server
        app.listen(PORT, () => {
            console.log('');
            console.log('✨ ====================================== ✨');
            console.log('🚀 VeriHire Core Backend');
            console.log('✨ ====================================== ✨');
            console.log('');
            console.log(`✓ Server running on port ${PORT}`);
            console.log(`✓ Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`✓ API Base URL: http://localhost:${PORT}/api`);
            console.log('');
            console.log('📍 Available endpoints:');
            console.log(`   - GET  http://localhost:${PORT}/api`);
            console.log(`   - GET  http://localhost:${PORT}/api/health`);
            console.log(`   - POST http://localhost:${PORT}/api/livekit/token          [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/profile                [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/profile/graph          [clerk auth]`);
            console.log(`   - PUT  http://localhost:${PORT}/api/profile                [clerk auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/profile/agent          [agent auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/profile/:userId        [agent auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/interview/save         [agent auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/dashboard/stats        [clerk auth]`);
            console.log(`   - POST http://localhost:${PORT}/api/sql/execute            [clerk auth]`);
            console.log(`   - GET  http://localhost:${PORT}/api/sql/schema             [clerk auth]`);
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
    await closeDriver();
    console.log('✓ Database connections closed');
    process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start the server
startServer();

"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const logger_1 = require("./middleware/logger");
const errorHandler_1 = require("./middleware/errorHandler");
const database_1 = require("./config/database");
const clerk_1 = require("./config/clerk");
const livekit_1 = require("./config/livekit");
const profile_routes_1 = __importDefault(require("./routes/profile.routes"));
const livekit_routes_1 = __importDefault(require("./routes/livekit.routes"));
const interview_routes_1 = __importDefault(require("./routes/interview.routes"));
const dashboard_routes_1 = __importDefault(require("./routes/dashboard.routes"));
const sql_routes_1 = __importDefault(require("./routes/sql.routes"));
// Load environment variables
dotenv_1.default.config({ path: '.env.local' });
const app = (0, express_1.default)();
const PORT = process.env.PORT || 8000;
// Middleware
app.use((0, cors_1.default)({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
}));
app.use(express_1.default.json());
app.use(logger_1.requestLogger);
// Routes
app.use('/api/profile', profile_routes_1.default);
app.use('/api/livekit', livekit_routes_1.default);
app.use('/api/interview', interview_routes_1.default);
app.use('/api/dashboard', dashboard_routes_1.default);
app.use('/api/sql', sql_routes_1.default);
// Error handling (must be last)
app.use(errorHandler_1.errorHandler);
// Initialize connections and start server
const startServer = async () => {
    try {
        // Validate configurations
        console.log('🔧 Validating configuration...');
        (0, clerk_1.validateClerkConfig)();
        (0, livekit_1.validateLiveKitConfig)();
        // Initialize database
        console.log('🔌 Initializing Neo4j connection...');
        (0, database_1.initDriver)();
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
            console.log(`   - POST http://localhost:${PORT}/api/livekit/token`);
            console.log(`   - GET  http://localhost:${PORT}/api/profile`);
            console.log(`   - GET  http://localhost:${PORT}/api/profile/graph`);
            console.log(`   - PUT  http://localhost:${PORT}/api/profile`);
            console.log('');
            console.log('✨ ====================================== ✨');
            console.log('');
        });
    }
    catch (error) {
        console.error('❌ Failed to start server:', error);
        process.exit(1);
    }
};
// Graceful shutdown
const shutdown = async () => {
    console.log('');
    console.log('🛑 Shutting down gracefully...');
    await (0, database_1.closeDriver)();
    console.log('✓ Database connections closed');
    process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
// Start the server
startServer();

"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const livekit_routes_1 = __importDefault(require("./livekit.routes"));
const profile_routes_1 = __importDefault(require("./profile.routes"));
const router = (0, express_1.Router)();
// Mount route modules
router.use('/livekit', livekit_routes_1.default);
router.use('/profile', profile_routes_1.default);
// Health check endpoint
router.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        service: 'VeriHire Core Backend'
    });
});
// Root endpoint
router.get('/', (req, res) => {
    res.json({
        message: 'VeriHire Core API',
        version: '1.0.0',
        endpoints: {
            health: '/api/health',
            livekit: '/api/livekit',
            profile: '/api/profile',
        }
    });
});
exports.default = router;

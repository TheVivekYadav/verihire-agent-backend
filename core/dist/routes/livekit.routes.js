"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const livekit_controller_1 = require("../controllers/livekit.controller");
const router = (0, express_1.Router)();
/**
 * POST /api/livekit/token
 * Generate LiveKit access token for voice agent
 * Requires: Authentication + Paid subscription
 */
router.post('/token', auth_1.requireAuth, auth_1.requirePaidUser, livekit_controller_1.livekitController.generateToken.bind(livekit_controller_1.livekitController));
exports.default = router;

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const profile_controller_1 = require("../controllers/profile.controller");
const router = (0, express_1.Router)();
/**
 * GET /api/profile
 * Get user profile
 * Requires: Authentication + Paid subscription
 */
router.get('/', auth_1.requireAuth, auth_1.requirePaidUser, profile_controller_1.profileController.getProfile.bind(profile_controller_1.profileController));
/**
 * GET /api/profile/graph
 * Get profile graph visualization data
 * Requires: Authentication + Paid subscription
 */
router.get('/graph', auth_1.requireAuth, auth_1.requirePaidUser, profile_controller_1.profileController.getProfileGraph.bind(profile_controller_1.profileController));
/**
 * PUT /api/profile
 * Update user profile
 * Requires: Authentication + Paid subscription
 */
router.put('/', auth_1.requireAuth, auth_1.requirePaidUser, profile_controller_1.profileController.updateProfile.bind(profile_controller_1.profileController));
/**
 * POST /api/profile/agent
 * Save profile data from voice agent
 * Requires: Agent authentication via X-Agent-Secret header
 */
router.post('/agent', auth_1.requireAgentAuth, profile_controller_1.profileController.saveAgentProfile.bind(profile_controller_1.profileController));
exports.default = router;

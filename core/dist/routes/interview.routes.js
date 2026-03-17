"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const interview_service_1 = require("../services/interview.service");
const router = (0, express_1.Router)();
router.post('/save', async (req, res) => {
    try {
        const { userId, topic, score, summary, details } = req.body;
        // Basic validation
        if (!userId || !topic) {
            return res.status(400).json({ error: 'Missing required fields' });
        }
        const result = await interview_service_1.interviewService.saveInterviewResult(userId, {
            topic,
            score,
            summary,
            details
        });
        res.json({ success: true, interview: result });
    }
    catch (error) {
        console.error('Error saving interview:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.default = router;

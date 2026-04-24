import { Router } from 'express';
import adminRoutes from './admin.routes';
import agentsRoutes from './agents.routes';
import authRoutes from './auth.routes';
import billingRoutes from './billing.routes';
import dashboardRoutes from './dashboard.routes';
import dlRoutes from './dl.routes';
import dsaRoutes from './dsa.routes';
import githubRoutes from './github.routes';
import interviewRoutes from './interview.routes';
import livekitRoutes from './livekit.routes';
import profileRoutes from './profile.routes';
import resumeRoutes from './resume.routes';
import sqlRoutes from './sql.routes';
import topicsRoutes from './topics.routes';
import webhookRoutes from './webhook.routes';
import agentRequestRoutes from './agentRequest.routes';

const router = Router();

// Mount route modules
router.use('/auth', authRoutes);
router.use('/livekit', livekitRoutes);
router.use('/profile', profileRoutes);
router.use('/interview', interviewRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/sql', sqlRoutes);
router.use('/resume', resumeRoutes);
router.use('/topics', topicsRoutes);
router.use('/github', githubRoutes);
router.use('/admin', adminRoutes);
router.use('/agents', agentsRoutes);
router.use('/webhooks', webhookRoutes);
router.use('/billing', billingRoutes);
router.use('/dsa', dsaRoutes);
router.use('/dl', dlRoutes);
router.use('/agent-requests', agentRequestRoutes);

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
            auth: '/api/auth',
            livekit: '/api/livekit',
            profile: '/api/profile',
            interview: '/api/interview',
            dashboard: '/api/dashboard',
            sql: '/api/sql',
            resume: '/api/resume',
            topics: '/api/topics',
            github: '/api/github',
            admin: '/api/admin',
            agents: '/api/agents',
            webhooks: '/api/webhooks',
            billing: '/api/billing',
            dsa: '/api/dsa',
            dl: '/api/dl',
        }
    });
});

export default router;

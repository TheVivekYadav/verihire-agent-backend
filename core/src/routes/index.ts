import { Router } from 'express';
import livekitRoutes from './livekit.routes';
import profileRoutes from './profile.routes';

const router = Router();

// Mount route modules
router.use('/livekit', livekitRoutes);
router.use('/profile', profileRoutes);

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

export default router;

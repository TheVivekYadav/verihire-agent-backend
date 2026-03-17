import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { sqlService } from '../services/sql.service';

const router = Router();

router.post('/execute', requireAuth, (req, res) => {
    const { query } = req.body;

    if (!query) {
        return res.status(400).json({ error: 'Query is required' });
    }

    const result = sqlService.executeQuery(query);
    res.json(result);
});

router.get('/schema', requireAuth, (req, res) => {
    const schema = sqlService.getSchema();
    res.json(schema);
});

export default router;

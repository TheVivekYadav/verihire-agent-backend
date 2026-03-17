import { Router } from 'express';
import { sqlService } from '../services/sql.service';

const router = Router();

router.post('/execute', (req, res) => {
    const { query } = req.body;

    if (!query) {
        return res.status(400).json({ error: 'Query is required' });
    }

    const result = sqlService.executeQuery(query);
    res.json(result);
});

router.get('/schema', (req, res) => {
    const schema = sqlService.getSchema();
    res.json(schema);
});

export default router;

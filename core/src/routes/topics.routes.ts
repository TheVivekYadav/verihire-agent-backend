import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { topicsService } from '../services/topics.service';

const router = Router();

/**
 * GET /api/topics
 * Returns all available interview topics grouped by category.
 */
router.get('/', requireAuth, (_req, res) => {
    const topics = topicsService.getAllTopics();
    const categories = topicsService.getCategoryList();
    res.json({ categories, topics });
});

/**
 * GET /api/topics/:id
 * Returns details for a single topic, including subtopics.
 */
router.get('/:id', requireAuth, (req, res) => {
    const topic = topicsService.getTopicById(req.params.id);
    if (!topic) {
        return res.status(404).json({ error: 'Topic not found' });
    }
    res.json(topic);
});

/**
 * GET /api/topics/category/:category
 * Returns topics filtered by category ("core" or "dev").
 */
router.get('/category/:category', requireAuth, (req, res) => {
    const { category } = req.params;
    if (category !== 'core' && category !== 'dev') {
        return res.status(400).json({ error: 'Category must be "core" or "dev"' });
    }
    const topics = topicsService.getTopicsByCategory(category);
    res.json(topics);
});

export default router;

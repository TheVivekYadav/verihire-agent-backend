/**
 * Example: Using Vector Search with Metadata Filtering in Routes
 *
 * This file demonstrates best practices for using the enhanced vector search
 * with metadata filtering in your API endpoints.
 */

import { Request, Response, Router } from 'express';
import { SearchFilter, vectorService } from '../services/vector.service';

const router = Router();

/**
 * POST /api/vector/index
 * Index a document with metadata for semantic search.
 */
router.post('/vector/index', async (req: Request, res: Response) => {
    try {
        const { id, text, metadata } = req.body;

        if (!id || !text) {
            return res.status(400).json({ error: 'id and text are required' });
        }

        await vectorService.upsert(id, text, metadata || {});
        res.json({ success: true, id });
    } catch (error) {
        console.error('Vector indexing error:', error);
        res.status(500).json({ error: 'Failed to index document' });
    }
});

/**
 * POST /api/vector/search
 * Search with optional metadata filtering.
 *
 * Request body:
 * {
 *   "query": "python programming",
 *   "topK": 5,
 *   "filter": {
 *     "must": [
 *       { "key": "type", "value": "knowledge_base" },
 *       { "key": "difficulty", "range": { "gte": 1, "lte": 2 } }
 *     ],
 *     "must_not": [
 *       { "key": "archived", "value": true }
 *     ]
 *   }
 * }
 */
router.post('/vector/search', async (req: Request, res: Response) => {
    try {
        const { query, topK = 5, filter } = req.body;

        if (!query) {
            return res.status(400).json({ error: 'query is required' });
        }

        const results = await vectorService.search(query, topK, filter as SearchFilter);
        res.json({
            query,
            count: results.length,
            results,
        });
    } catch (error) {
        console.error('Vector search error:', error);
        res.status(500).json({ error: 'Search failed' });
    }
});

/**
 * POST /api/interviews/:id/search-context
 * Retrieve context for an interview using vector search.
 * Automatically filters by userId for security.
 */
router.post('/api/interviews/:id/search-context', async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { query, topK = 3 } = req.body;

        // Automatically add userId filter for multi-tenant safety
        const filter: SearchFilter = {
            must: [
                { key: 'userId', value: userId },
                { key: 'type', value: 'interview' },
            ],
        };

        const contextDocs = await vectorService.search(query, topK, filter);
        res.json({
            query,
            interviewId: req.params.id,
            context: contextDocs,
        });
    } catch (error) {
        console.error('Interview context search error:', error);
        res.status(500).json({ error: 'Failed to retrieve context' });
    }
});

/**
 * POST /api/knowledge-base/search
 * Search knowledge base articles with filtering.
 */
router.post('/api/knowledge-base/search', async (req: Request, res: Response) => {
    try {
        const { query, topK = 5, difficulty, category } = req.body;

        if (!query) {
            return res.status(400).json({ error: 'query is required' });
        }

        // Build filter from query parameters
        const filter: SearchFilter = {
            must: [{ key: 'type', value: 'knowledge_base' }],
        };

        // Add difficulty range if specified
        if (difficulty) {
            filter.must!.push({
                key: 'difficulty',
                range: {
                    gte: difficulty.min || 1,
                    lte: difficulty.max || 3,
                },
            });
        }

        // Add category filter if specified (OR multiple categories)
        if (category) {
            filter.should = Array.isArray(category)
                ? category.map((cat: string) => ({ key: 'category', value: cat }))
                : [{ key: 'category', value: category }];
        }

        // Exclude archived articles
        filter.must_not = [{ key: 'status', value: 'archived' }];

        const results = await vectorService.search(query, topK, filter);
        res.json({
            query,
            difficulty,
            category,
            count: results.length,
            articles: results,
        });
    } catch (error) {
        console.error('KB search error:', error);
        res.status(500).json({ error: 'Search failed' });
    }
});

/**
 * DELETE /api/vector/:id
 * Remove a document from the vector store.
 */
router.delete('/api/vector/:id', async (req: Request, res: Response) => {
    try {
        await vectorService.delete(req.params.id);
        res.json({ success: true });
    } catch (error) {
        console.error('Vector deletion error:', error);
        res.status(500).json({ error: 'Failed to delete document' });
    }
});

/**
 * GET /api/vector/stats
 * Get vector store statistics.
 */
router.get('/api/vector/stats', async (req: Request, res: Response) => {
    try {
        const count = await vectorService.count();
        res.json({
            documentCount: count,
            embeddingModel: 'text-embedding-3-small',
            vectorDimension: 1536,
        });
    } catch (error) {
        console.error('Vector stats error:', error);
        res.status(500).json({ error: 'Failed to get stats' });
    }
});

export default router;

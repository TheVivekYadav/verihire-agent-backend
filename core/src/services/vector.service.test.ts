/**
 * Tests for src/services/vector.service.ts
 *
 * The tests run entirely in the in-memory fallback mode (no Qdrant client),
 * which is the path exercised when QDRANT_URL is not set.
 */

// ── Mock OpenAI embeddings ────────────────────────────────────────────────────
jest.mock('openai', () => ({
    OpenAI: jest.fn(() => ({
        embeddings: {
            create: jest.fn(async () => ({
                data: [
                    {
                        embedding: new Array(1536).fill(0.1), // Mock 1536-dim embedding
                    },
                ],
            })),
        },
    })),
}));

// ── Mock the Qdrant config so getQdrantClient() always returns null ───────────
jest.mock('../config/qdrant', () => ({
    getQdrantClient: jest.fn(() => null),
    QDRANT_COLLECTION: 'verihire_vectors',
    QDRANT_VECTOR_SIZE: 1536,
}));

import { VectorService } from './vector.service';

describe('VectorService – in-memory fallback', () => {
    let svc: VectorService;

    beforeEach(() => {
        svc = new VectorService(); // fresh instance per test
    });

    // ── upsert / count ─────────────────────────────────────────────────────

    it('count() returns 0 for a new instance', async () => {
        expect(await svc.count()).toBe(0);
    });

    it('upsert() increments count', async () => {
        await svc.upsert('doc1', 'hello world');
        expect(await svc.count()).toBe(1);
    });

    it('upsert() overwrites a document with the same id', async () => {
        await svc.upsert('doc1', 'first version');
        await svc.upsert('doc1', 'second version');
        expect(await svc.count()).toBe(1);
    });

    // ── search ─────────────────────────────────────────────────────────────

    it('search() returns results sorted by descending score', async () => {
        await svc.upsert('doc-a', 'python programming language');
        await svc.upsert('doc-b', 'javascript web development');
        await svc.upsert('doc-c', 'python data science machine learning');

        const results = await svc.search('python', 3);
        expect(results.length).toBeGreaterThan(0);
        // First result should relate to python more than javascript
        expect(results[0].id).not.toBe('doc-b');
        // Scores should be in descending order
        for (let i = 1; i < results.length; i++) {
            expect(results[i].score).toBeLessThanOrEqual(results[i - 1].score);
        }
    });

    it('search() respects topK limit', async () => {
        await svc.upsert('d1', 'one');
        await svc.upsert('d2', 'two');
        await svc.upsert('d3', 'three');

        const results = await svc.search('any query', 2);
        expect(results.length).toBeLessThanOrEqual(2);
    });

    it('search() returns empty array when store is empty', async () => {
        const results = await svc.search('anything');
        expect(results).toEqual([]);
    });

    it('search() returns documents with id, score, text and metadata', async () => {
        await svc.upsert('my-id', 'sample text', { userId: 'u1', type: 'resume' });

        const [result] = await svc.search('sample', 1);
        expect(result.id).toBe('my-id');
        expect(result.text).toBe('sample text');
        expect(result.score).toBeGreaterThanOrEqual(0);
        expect(result.metadata).toMatchObject({ userId: 'u1', type: 'resume' });
    });

    // ── delete ─────────────────────────────────────────────────────────────

    it('delete() removes a document', async () => {
        await svc.upsert('to-delete', 'some text');
        expect(await svc.count()).toBe(1);

        await svc.delete('to-delete');
        expect(await svc.count()).toBe(0);
    });

    it('delete() on a non-existent id is a no-op', async () => {
        await svc.upsert('existing', 'text');
        await svc.delete('non-existent');
        expect(await svc.count()).toBe(1);
    });
});

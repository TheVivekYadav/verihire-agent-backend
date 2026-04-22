/**
 * Vector store for semantic similarity search.
 *
 * When `QDRANT_URL` is set (via `initQdrant()` at startup) the service stores
 * and queries vectors in the Qdrant vector database, providing durability and
 * scalability.  Without `QDRANT_URL` it falls back to an in-process Map so
 * that the application works out-of-the-box without any external services.
 *
 * All public methods are async; callers should `await` them.
 */

import crypto from 'crypto';
import { OpenAI } from 'openai';
import { getQdrantClient, QDRANT_COLLECTION } from '../config/qdrant';

export interface VectorDocument {
    id: string;
    text: string;
    metadata: Record<string, unknown>;
    vector: number[];
}

// ── Embedding helpers ─────────────────────────────────────────────────────────

/**
 * Initialize OpenAI client lazily on first use.
 */
let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
    if (!openaiClient) {
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
            throw new Error('OPENAI_API_KEY environment variable is required for vector embeddings');
        }
        openaiClient = new OpenAI({ apiKey });
    }
    return openaiClient;
}

/**
 * Generate embedding using OpenAI's text-embedding-3-small model (1536 dimensions).
 * Provides high-quality semantic similarity matching for RAG and vector search.
 */
async function embed(text: string): Promise<number[]> {
    const client = getOpenAIClient();
    const response = await client.embeddings.create({
        model: 'text-embedding-3-small',
        input: text,
    });
    return response.data[0].embedding as number[];
}

function cosineSimilarity(a: number[], b: number[]): number {
    let dot = 0;
    for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
    return dot; // both vectors are L2-normalised
}

/**
 * Derive a deterministic UUID from an arbitrary string ID so Qdrant gets a
 * valid UUID point identifier.  Uses MD5 (128 bits) formatted as UUID v4.
 */
function toQdrantId(id: string): string {
    const h = crypto.createHash('md5').update(id).digest('hex');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// ── VectorService ─────────────────────────────────────────────────────────────

export class VectorService {
    /** In-memory fallback store — used when Qdrant is not configured. */
    private store: Map<string, VectorDocument> = new Map();

    /**
     * Insert or replace a document in the vector store.
     * The `id` string can be any unique key (e.g. `"interview:abc-123"`).
     */
    async upsert(id: string, text: string, metadata: Record<string, unknown> = {}): Promise<void> {
        const vector = await embed(text);
        const qdrant = getQdrantClient();

        if (qdrant) {
            await qdrant.upsert(QDRANT_COLLECTION, {
                wait: true,
                points: [
                    {
                        id: toQdrantId(id),
                        vector,
                        // Store the original string id + text in the payload so
                        // search results can reconstruct the full document.
                        payload: { id, text, ...metadata },
                    },
                ],
            });
        } else {
            this.store.set(id, { id, text, metadata, vector });
        }
    }

    /**
     * Return the `topK` most similar documents to `query`.
     */
    async search(
        query: string,
        topK = 5,
    ): Promise<{ id: string; score: number; metadata: Record<string, unknown>; text: string }[]> {
        const qv = await embed(query);
        const qdrant = getQdrantClient();

        if (qdrant) {
            const hits = await qdrant.search(QDRANT_COLLECTION, {
                vector: qv,
                limit: topK,
                with_payload: true,
            });

            return hits.map((hit) => {
                const payload = (hit.payload ?? {}) as Record<string, unknown>;
                const { id, text, ...rest } = payload;
                return {
                    id: id as string,
                    score: hit.score,
                    text: text as string,
                    metadata: rest,
                };
            });
        }

        // In-memory fallback
        return Array.from(this.store.values())
            .map((doc) => ({
                id: doc.id,
                score: cosineSimilarity(qv, doc.vector),
                metadata: doc.metadata,
                text: doc.text,
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, topK);
    }

    /**
     * Remove a document by its string `id`.
     */
    async delete(id: string): Promise<void> {
        const qdrant = getQdrantClient();

        if (qdrant) {
            await qdrant.delete(QDRANT_COLLECTION, {
                wait: true,
                points: [toQdrantId(id)],
            });
        } else {
            this.store.delete(id);
        }
    }

    /**
     * Return the total number of indexed documents.
     */
    async count(): Promise<number> {
        const qdrant = getQdrantClient();

        if (qdrant) {
            const info = await qdrant.getCollection(QDRANT_COLLECTION);
            return (info.points_count as number | undefined) ?? 0;
        }

        return this.store.size;
    }
}

export const vectorService = new VectorService();

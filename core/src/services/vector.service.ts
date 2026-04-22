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

/**
 * Filter for metadata-based constraints.
 * Supports exact matches and range queries.
 */
export interface MetadataFilter {
    key: string;
    value?: unknown; // Exact match
    range?: { gte?: number; lte?: number }; // Numeric range
}

/**
 * Search filter combining multiple metadata constraints with logical operations.
 */
export interface SearchFilter {
    must?: MetadataFilter[]; // All must match (AND)
    should?: MetadataFilter[]; // At least one matches (OR)
    must_not?: MetadataFilter[]; // None must match (NOT)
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

function toQdrantId(id: string): string {
    const h = crypto.createHash('md5').update(id).digest('hex');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Convert SearchFilter to Qdrant filter format.
 */
function toQdrantFilter(filter?: SearchFilter) {
    if (!filter) return undefined;

    const conditions: any[] = [];

    // MUST conditions (AND)
    if (filter.must && filter.must.length > 0) {
        filter.must.forEach((f) => {
            if (f.value !== undefined) {
                conditions.push({
                    key: f.key,
                    match: { value: f.value },
                });
            } else if (f.range) {
                conditions.push({
                    key: f.key,
                    range: f.range,
                });
            }
        });
    }

    // MUST_NOT conditions (NOT)
    const mustNotConditions: any[] = [];
    if (filter.must_not && filter.must_not.length > 0) {
        filter.must_not.forEach((f) => {
            if (f.value !== undefined) {
                mustNotConditions.push({
                    key: f.key,
                    match: { value: f.value },
                });
            } else if (f.range) {
                mustNotConditions.push({
                    key: f.key,
                    range: f.range,
                });
            }
        });
    }

    // If we have conditions, build the filter
    if (conditions.length === 0 && mustNotConditions.length === 0) {
        return undefined;
    }

    const qdrantFilter: any = {};

    if (conditions.length > 0) {
        qdrantFilter.must = conditions;
    }

    if (mustNotConditions.length > 0) {
        qdrantFilter.must_not = mustNotConditions;
    }

    // SHOULD conditions (OR) - requires special handling
    if (filter.should && filter.should.length > 0) {
        qdrantFilter.should = filter.should.map((f) => {
            if (f.value !== undefined) {
                return {
                    key: f.key,
                    match: { value: f.value },
                };
            } else if (f.range) {
                return {
                    key: f.key,
                    range: f.range,
                };
            }
        });
    }

    return qdrantFilter;
}

/**
 * Check if a document matches the filter criteria (in-memory fallback).
 */
function matchesFilter(metadata: Record<string, unknown>, filter?: SearchFilter): boolean {
    if (!filter) return true;

    // Check MUST conditions (all must match)
    if (filter.must && filter.must.length > 0) {
        const allMatch = filter.must.every((f) => {
            if (f.value !== undefined) {
                return metadata[f.key] === f.value;
            } else if (f.range) {
                const val = metadata[f.key];
                if (typeof val !== 'number') return false;
                if (f.range.gte !== undefined && val < f.range.gte) return false;
                if (f.range.lte !== undefined && val > f.range.lte) return false;
                return true;
            }
            return false;
        });
        if (!allMatch) return false;
    }

    // Check MUST_NOT conditions (none must match)
    if (filter.must_not && filter.must_not.length > 0) {
        const anyMatch = filter.must_not.some((f) => {
            if (f.value !== undefined) {
                return metadata[f.key] === f.value;
            } else if (f.range) {
                const val = metadata[f.key];
                if (typeof val !== 'number') return false;
                if (f.range.gte !== undefined && val < f.range.gte) return false;
                if (f.range.lte !== undefined && val > f.range.lte) return false;
                return true;
            }
            return false;
        });
        if (anyMatch) return false;
    }

    // Check SHOULD conditions (at least one must match)
    if (filter.should && filter.should.length > 0) {
        const anyMatch = filter.should.some((f) => {
            if (f.value !== undefined) {
                return metadata[f.key] === f.value;
            } else if (f.range) {
                const val = metadata[f.key];
                if (typeof val !== 'number') return false;
                if (f.range.gte !== undefined && val < f.range.gte) return false;
                if (f.range.lte !== undefined && val > f.range.lte) return false;
                return true;
            }
            return false;
        });
        if (!anyMatch) return false;
    }

    return true;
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
     * Return the `topK` most similar documents to `query` with optional metadata filtering.
     *
     * @param query - Text to search for
     * @param topK - Maximum number of results to return
     * @param filter - Optional metadata filter with must/should/must_not conditions
     *
     * Example filter:
     * ```
     * {
     *   must: [{ key: 'type', value: 'knowledge_base' }],
     *   must_not: [{ key: 'userId', value: 'blocked-user' }]
     * }
     * ```
     */
    async search(
        query: string,
        topK = 5,
        filter?: SearchFilter,
    ): Promise<{ id: string; score: number; metadata: Record<string, unknown>; text: string }[]> {
        const qv = await embed(query);
        const qdrant = getQdrantClient();

        if (qdrant) {
            const hits = await qdrant.search(QDRANT_COLLECTION, {
                vector: qv,
                limit: topK,
                with_payload: true,
                filter: toQdrantFilter(filter),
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

        // In-memory fallback with filtering
        return Array.from(this.store.values())
            .filter((doc) => matchesFilter(doc.metadata, filter))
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

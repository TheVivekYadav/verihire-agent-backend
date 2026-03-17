/**
 * In-process vector store for semantic similarity search.
 *
 * Stores text + a simple TF-IDF-style embedding vector so that the system can
 * find the most relevant interview questions or profile skills for a given query
 * without requiring an external vector-database service.
 *
 * When VECTOR_DB_URI is configured in the environment (e.g. pointing to a
 * Pinecone/Weaviate/Qdrant instance), swap this module out for the appropriate
 * client SDK – the interface remains the same.
 */

export interface VectorDocument {
    id: string;
    text: string;
    metadata: Record<string, unknown>;
    vector: number[];
}

/**
 * Very lightweight text → numeric vector using character-level n-gram hashing.
 * Dimension is kept small (128) so in-memory storage stays cheap.
 * Replace with a real embedding model call (e.g. OpenAI embeddings) for
 * production use.
 */
function embed(text: string, dim = 128): number[] {
    const v = new Array<number>(dim).fill(0);
    const lower = text.toLowerCase();
    for (let i = 0; i < lower.length - 1; i++) {
        const hash = (lower.charCodeAt(i) * 31 + lower.charCodeAt(i + 1)) % dim;
        v[Math.abs(hash)] += 1;
    }
    // L2-normalise
    const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
    return v.map((x) => x / norm);
}

function cosineSimilarity(a: number[], b: number[]): number {
    let dot = 0;
    for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
    return dot; // vectors are already L2-normalised
}

export class VectorService {
    private store: Map<string, VectorDocument> = new Map();

    upsert(id: string, text: string, metadata: Record<string, unknown> = {}): void {
        this.store.set(id, { id, text, metadata, vector: embed(text) });
    }

    search(query: string, topK = 5): { id: string; score: number; metadata: Record<string, unknown>; text: string }[] {
        const qv = embed(query);
        const results = Array.from(this.store.values())
            .map((doc) => ({
                id: doc.id,
                score: cosineSimilarity(qv, doc.vector),
                metadata: doc.metadata,
                text: doc.text,
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, topK);
        return results;
    }

    delete(id: string): void {
        this.store.delete(id);
    }

    count(): number {
        return this.store.size;
    }
}

export const vectorService = new VectorService();

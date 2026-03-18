import { QdrantClient } from '@qdrant/js-client-rest';

// ── Constants ─────────────────────────────────────────────────────────────────

/** Single shared Qdrant collection used for all vector documents. */
export const QDRANT_COLLECTION = 'verihire_vectors';

/**
 * Dimensionality of the n-gram embedding vectors produced by vector.service.ts.
 * If you switch to a real embedding model (e.g. OpenAI text-embedding-3-small),
 * change this to 1536 and recreate the collection.
 */
export const QDRANT_VECTOR_SIZE = 128;

// ── Module state ──────────────────────────────────────────────────────────────

let client: QdrantClient | null = null;

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Connect to Qdrant and ensure the shared collection exists.
 *
 * Optional – when `QDRANT_URL` is not set the module logs a warning and the
 * vector service falls back to an in-process Map (same behaviour as before,
 * but data is not persisted across restarts).
 */
export const initQdrant = async (): Promise<void> => {
    const url = process.env.QDRANT_URL;
    if (!url) {
        console.warn('⚠ QDRANT_URL not set – vector search will use in-memory fallback');
        return;
    }

    client = new QdrantClient({ url });

    // Ensure the collection exists
    const { collections } = await client.getCollections();
    const exists = collections.some((c) => c.name === QDRANT_COLLECTION);
    if (!exists) {
        await client.createCollection(QDRANT_COLLECTION, {
            vectors: { size: QDRANT_VECTOR_SIZE, distance: 'Cosine' },
        });
        console.log(`✓ Qdrant collection '${QDRANT_COLLECTION}' created`);
    }

    console.log(`✓ Qdrant connected (${url})`);
};

/**
 * Return the active Qdrant client, or `null` when running in in-memory mode.
 */
export const getQdrantClient = (): QdrantClient | null => client;

/**
 * Tear down the Qdrant connection (called during graceful shutdown).
 */
export const closeQdrant = async (): Promise<void> => {
    if (client) {
        client = null;
        console.log('✓ Qdrant connection closed');
    }
};

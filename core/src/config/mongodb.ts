import { MongoClient, Db } from 'mongodb';

let client: MongoClient | null = null;
let db: Db | null = null;

export const initMongoDB = async (): Promise<void> => {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
        console.warn('⚠ MONGODB_URI not set – MongoDB features will be unavailable');
        return;
    }
    client = new MongoClient(uri);
    await client.connect();
    db = client.db(process.env.MONGODB_DB_NAME || 'verihire');
    console.log('✓ MongoDB connected');
};

export const getMongoDB = (): Db | null => db;

export const closeMongoDB = async (): Promise<void> => {
    if (client) {
        await client.close();
        client = null;
        db = null;
        console.log('✓ MongoDB connection closed');
    }
};

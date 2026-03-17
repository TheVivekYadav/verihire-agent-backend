/**
 * Tests for src/config/mongodb.ts
 *
 * The MongoClient is mocked so no real network connection is attempted.
 */

// Mock the mongodb driver before any imports
jest.mock('mongodb', () => {
    const mockDb = { databaseName: 'verihire' };
    const mockClient = {
        connect: jest.fn().mockResolvedValue(undefined),
        db: jest.fn().mockReturnValue(mockDb),
        close: jest.fn().mockResolvedValue(undefined),
    };
    return {
        MongoClient: jest.fn().mockImplementation(() => mockClient),
        _mockClient: mockClient,
        _mockDb: mockDb,
    };
});

import * as mongodb from 'mongodb';
import { initMongoDB, getMongoDB, closeMongoDB } from './mongodb';

// Access the mock helpers injected above
const mockModule = mongodb as any;

beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.MONGODB_URI;
    delete process.env.MONGODB_DB_NAME;
});

describe('initMongoDB()', () => {
    it('no-ops and warns when MONGODB_URI is not set', async () => {
        const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
        await initMongoDB();
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('MONGODB_URI not set'));
        expect(getMongoDB()).toBeNull();
        warnSpy.mockRestore();
    });

    it('connects and exposes the db when MONGODB_URI is set', async () => {
        process.env.MONGODB_URI = 'mongodb://localhost:27017';
        const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

        await initMongoDB();

        expect(mockModule._mockClient.connect).toHaveBeenCalledTimes(1);
        expect(getMongoDB()).toBe(mockModule._mockDb);
        consoleSpy.mockRestore();

        // Cleanup – close connection so subsequent tests see null
        await closeMongoDB();
    });

    it('uses MONGODB_DB_NAME when provided', async () => {
        process.env.MONGODB_URI = 'mongodb://localhost:27017';
        process.env.MONGODB_DB_NAME = 'mydb';
        const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

        await initMongoDB();

        expect(mockModule._mockClient.db).toHaveBeenCalledWith('mydb');
        consoleSpy.mockRestore();

        await closeMongoDB();
    });
});

describe('closeMongoDB()', () => {
    it('closes the client and resets getMongoDB to null', async () => {
        process.env.MONGODB_URI = 'mongodb://localhost:27017';
        const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

        await initMongoDB();
        expect(getMongoDB()).not.toBeNull();

        await closeMongoDB();

        expect(mockModule._mockClient.close).toHaveBeenCalledTimes(1);
        expect(getMongoDB()).toBeNull();
        consoleSpy.mockRestore();
    });

    it('does nothing when already closed', async () => {
        // No initMongoDB call – client is already null
        await expect(closeMongoDB()).resolves.toBeUndefined();
        expect(mockModule._mockClient.close).not.toHaveBeenCalled();
    });
});

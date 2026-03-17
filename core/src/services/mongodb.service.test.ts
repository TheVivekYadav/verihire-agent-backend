/**
 * Tests for src/services/mongodb.service.ts
 *
 * When getMongoDB() returns null (i.e., MongoDB is not connected) every
 * method should degrade gracefully – returning null / false / [] rather than
 * throwing.
 */

// Keep the real getMongoDB/closeMongoDB from the config module but let Jest
// control what getMongoDB() returns via a spy.
jest.mock('../config/mongodb', () => ({
    getMongoDB: jest.fn(),
}));

import * as mongodbConfig from '../config/mongodb';
import { MongoDBService } from '../services/mongodb.service';

const getMongoDB = mongodbConfig.getMongoDB as jest.Mock;

const service = new MongoDBService();

beforeEach(() => {
    getMongoDB.mockReturnValue(null);
});

// ── Interview Sessions ────────────────────────────────────────────────────

describe('MongoDBService (disconnected)', () => {
    it('saveInterviewSession returns null', async () => {
        const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
        const result = await service.saveInterviewSession({} as any);
        expect(result).toBeNull();
        consoleSpy.mockRestore();
    });

    it('getInterviewSessions returns empty array', async () => {
        const result = await service.getInterviewSessions('user1');
        expect(result).toEqual([]);
    });

    it('getInterviewSessionsByTopic returns empty array', async () => {
        const result = await service.getInterviewSessionsByTopic('user1', 'python');
        expect(result).toEqual([]);
    });

    it('getInterviewSessionById returns null', async () => {
        const result = await service.getInterviewSessionById('sess1', 'user1');
        expect(result).toBeNull();
    });

    it('deleteInterviewSession returns false', async () => {
        const result = await service.deleteInterviewSession('sess1', 'user1');
        expect(result).toBe(false);
    });

    it('getInterviewSessionsPaginated returns empty sessions and total 0', async () => {
        const result = await service.getInterviewSessionsPaginated('user1', 1, 10);
        expect(result).toEqual({ sessions: [], total: 0 });
    });

    // ── Questions ─────────────────────────────────────────────────────────

    it('saveQuestion returns null', async () => {
        const result = await service.saveQuestion({} as any);
        expect(result).toBeNull();
    });

    it('getQuestionsByTopic returns empty array', async () => {
        const result = await service.getQuestionsByTopic('dsa');
        expect(result).toEqual([]);
    });

    // ── Resumes ───────────────────────────────────────────────────────────

    it('saveResumeData returns null', async () => {
        const result = await service.saveResumeData('user1', 'raw text', {});
        expect(result).toBeNull();
    });

    it('getLatestResume returns null', async () => {
        const result = await service.getLatestResume('user1');
        expect(result).toBeNull();
    });

    it('deleteResume returns false', async () => {
        const result = await service.deleteResume('user1');
        expect(result).toBe(false);
    });
});

// ── Connected path (happy path) ───────────────────────────────────────────

describe('MongoDBService (connected)', () => {
    const insertedId = { toString: () => 'mongo-id-123' };

    const buildCollection = (overrides: Partial<Record<string, any>> = {}) => ({
        insertOne: jest.fn().mockResolvedValue({ insertedId }),
        find: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnThis(),
            limit: jest.fn().mockReturnThis(),
            skip: jest.fn().mockReturnThis(),
            toArray: jest.fn().mockResolvedValue([]),
        }),
        findOne: jest.fn().mockResolvedValue(null),
        deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
        deleteMany: jest.fn().mockResolvedValue({ deletedCount: 2 }),
        countDocuments: jest.fn().mockResolvedValue(0),
        ...overrides,
    });

    let mockCollection: ReturnType<typeof buildCollection>;

    beforeEach(() => {
        mockCollection = buildCollection();
        getMongoDB.mockReturnValue({
            collection: jest.fn().mockReturnValue(mockCollection),
        });
    });

    it('saveInterviewSession returns the inserted id string', async () => {
        const result = await service.saveInterviewSession({} as any);
        expect(result).toBe('mongo-id-123');
    });

    it('saveQuestion returns the inserted id string', async () => {
        const result = await service.saveQuestion({} as any);
        expect(result).toBe('mongo-id-123');
    });

    it('saveResumeData returns the inserted id string', async () => {
        const result = await service.saveResumeData('user1', 'raw', {});
        expect(result).toBe('mongo-id-123');
    });

    it('deleteInterviewSession returns true when a document is deleted', async () => {
        const result = await service.deleteInterviewSession('sess1', 'user1');
        expect(result).toBe(true);
    });

    it('deleteResume returns true when documents are deleted', async () => {
        const result = await service.deleteResume('user1');
        expect(result).toBe(true);
    });
});

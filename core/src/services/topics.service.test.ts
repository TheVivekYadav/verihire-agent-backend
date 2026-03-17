/**
 * Tests for src/services/topics.service.ts
 *
 * TopicsService is a pure in-memory service with no external dependencies.
 */

import { TopicsService } from '../services/topics.service';

const service = new TopicsService();

describe('TopicsService.getAllTopics()', () => {
    it('returns a non-empty array', () => {
        const topics = service.getAllTopics();
        expect(topics.length).toBeGreaterThan(0);
    });

    it('each topic has required fields', () => {
        const topics = service.getAllTopics();
        for (const topic of topics) {
            expect(typeof topic.id).toBe('string');
            expect(typeof topic.name).toBe('string');
            expect(['core', 'dev']).toContain(topic.category);
            expect(Array.isArray(topic.subtopics)).toBe(true);
        }
    });
});

describe('TopicsService.getTopicsByCategory()', () => {
    it('returns only core topics when category is "core"', () => {
        const topics = service.getTopicsByCategory('core');
        expect(topics.length).toBeGreaterThan(0);
        topics.forEach((t) => expect(t.category).toBe('core'));
    });

    it('returns only dev topics when category is "dev"', () => {
        const topics = service.getTopicsByCategory('dev');
        expect(topics.length).toBeGreaterThan(0);
        topics.forEach((t) => expect(t.category).toBe('dev'));
    });

    it('core and dev sets are disjoint', () => {
        const coreIds = service.getTopicsByCategory('core').map((t) => t.id);
        const devIds = service.getTopicsByCategory('dev').map((t) => t.id);
        const overlap = coreIds.filter((id) => devIds.includes(id));
        expect(overlap).toHaveLength(0);
    });
});

describe('TopicsService.getTopicById()', () => {
    it('returns the correct topic for a known id', () => {
        const topic = service.getTopicById('os');
        expect(topic).toBeDefined();
        expect(topic!.name).toBe('Operating Systems');
    });

    it('returns the correct topic for a dev id', () => {
        const topic = service.getTopicById('react');
        expect(topic).toBeDefined();
        expect(topic!.category).toBe('dev');
    });

    it('returns undefined for an unknown id', () => {
        expect(service.getTopicById('nonexistent_topic')).toBeUndefined();
    });
});

describe('TopicsService.getCategoryList()', () => {
    it('returns exactly two categories: core and dev', () => {
        const list = service.getCategoryList();
        expect(list).toHaveLength(2);
        const ids = list.map((c) => c.id);
        expect(ids).toContain('core');
        expect(ids).toContain('dev');
    });

    it('count matches getTopicsByCategory', () => {
        const list = service.getCategoryList();
        for (const category of list) {
            const expected = service.getTopicsByCategory(category.id as 'core' | 'dev').length;
            expect(category.count).toBe(expected);
        }
    });

    it('each item has id, label, and count', () => {
        const list = service.getCategoryList();
        for (const item of list) {
            expect(typeof item.id).toBe('string');
            expect(typeof item.label).toBe('string');
            expect(typeof item.count).toBe('number');
        }
    });
});

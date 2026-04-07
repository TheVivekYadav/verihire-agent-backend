import { RoomServiceClient } from 'livekit-server-sdk';
import { getSession } from '../config/database';
import { livekitConfig } from '../config/livekit';

export interface PublicRoomInfo {
    name: string;
    numParticipants: number;
    creationTime: string;
}

export class DashboardService {
    async getDashboardStats(userId: string) {
        const session = getSession();
        try {
            console.log(`[Dashboard] Fetching stats for user: ${userId}`);

            // Fetch overall stats
            const statsResult = await session.run(
                `
                MATCH (u:User {userId: $userId})
                OPTIONAL MATCH (u)-[:COMPLETED]->(i:Interview)
                WITH u, i
                RETURN 
                    count(i) as totalInterviews,
                    avg(i.score) as averageScore,
                    collect(i)[0..5] as recentInterviews
                `,
                { userId }
            );

            const record = statsResult.records[0];
            const totalInterviews = record.get('totalInterviews').toNumber();
            const averageScore = Math.round(record.get('averageScore') || 0);
            const recentInterviews = record.get('recentInterviews').map((node: any) => node.properties);

            // Fetch domain proficiency (mock logic for now, or aggregate by topic)
            const proficiencyResult = await session.run(
                `
                MATCH (u:User {userId: $userId})-[:COMPLETED]->(i:Interview)
                RETURN i.topic as topic, avg(i.score) as score
                ORDER BY score DESC
                LIMIT 5
                `,
                { userId }
            );

            const proficiency = proficiencyResult.records.map((r: import('neo4j-driver').Record) => ({
                domain: r.get('topic'),
                score: Math.round(r.get('score'))
            }));

            // Calculate best performing domain
            const bestDomain = proficiency.length > 0 ? proficiency[0].domain : 'N/A';

            return {
                averageScore,
                totalInterviews,
                bestDomain,
                recentInterviews,
                proficiency
            };

        } catch (error) {
            console.error(`[Dashboard] Error fetching stats:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }

    async getPublicRooms(): Promise<PublicRoomInfo[]> {
        const client = new RoomServiceClient(
            livekitConfig.url,
            livekitConfig.apiKey,
            livekitConfig.apiSecret
        );

        const rooms = await client.listRooms();

        return rooms
            .filter((room) => {
                if (!room.metadata) return false;
                try {
                    const parsed = JSON.parse(room.metadata);
                    return parsed?.publicJoin === true;
                } catch {
                    return false;
                }
            })
            .map((room) => ({
                name: room.name,
                numParticipants: room.numParticipants,
                creationTime: new Date(Number(room.creationTime) * 1000).toISOString(),
            }));
    }
}

export const dashboardService = new DashboardService();

// ────────────────────────────────────────────────────────────────────────────
// Stats V2 – enriched graph-powered dashboard data
// ────────────────────────────────────────────────────────────────────────────

/** Day tolerance for considering consecutive interview days part of the same streak */
const STREAK_DAY_TOLERANCE = 1.5;
/** Number of past memories to inject into the agent's system prompt */
const MEMORY_INJECTION_LIMIT = 5;

export interface StatsV2 {
    totalInterviews: number;
    averageScore: number;
    currentStreak: number;
    skillGaps: { topic: string; avgScore: number; sessions: number }[];
    improvement: { delta: number; description: string };
    topSkills: { topic: string; avgScore: number; sessions: number }[];
}

export class DashboardServiceV2 {
    async getStatsV2(userId: string): Promise<StatsV2> {
        const session = getSession();
        try {
            // Single query: overall stats + PRACTICED edge data
            const result = await session.run(
                `
                MATCH (u:User {userId: $userId})
                OPTIONAL MATCH (u)-[:COMPLETED]->(i:Interview)
                WITH u,
                     count(i)    AS totalInterviews,
                     avg(i.score) AS averageScore,
                     collect(i.date) AS interviewDates
                OPTIONAL MATCH (u)-[p:PRACTICED]->(s:Skill)
                RETURN
                    totalInterviews,
                    averageScore,
                    interviewDates,
                    collect({
                        topic:    s.name,
                        avgScore: p.avgScore,
                        sessions: p.sessions
                    }) AS practicedSkills
                `,
                { userId }
            );

            if (result.records.length === 0) {
                return { totalInterviews: 0, averageScore: 0, currentStreak: 0, skillGaps: [], improvement: { delta: 0, description: 'No data yet' }, topSkills: [] };
            }

            const r = result.records[0];
            const totalInterviews: number = r.get('totalInterviews')?.toNumber() ?? 0;
            const averageScore: number = Math.round(r.get('averageScore') || 0);

            // Compute streak from interview dates
            const rawDates: unknown[] = r.get('interviewDates') || [];
            const streak = _computeStreak(rawDates);

            // Practiced skills
            const practicedRaw = (r.get('practicedSkills') as {
                topic: string | null;
                avgScore: number | null;
                sessions: number | null;
            }[]).filter((x) => x.topic);

        const skillGaps = practicedRaw
                .filter((x) => (x.avgScore ?? 0) < 60)
                .sort((a, b) => (a.avgScore ?? 0) - (b.avgScore ?? 0))
                .slice(0, 5)
                .map((x) => ({
                    topic: x.topic!,
                    avgScore: Math.round(x.avgScore ?? 0),
                    sessions: x.sessions ?? 0,
                }));

            const topSkills = practicedRaw
                .filter((x) => (x.avgScore ?? 0) >= 70)
                .sort((a, b) => (b.avgScore ?? 0) - (a.avgScore ?? 0))
                .slice(0, 3)
                .map((x) => ({
                    topic: x.topic!,
                    avgScore: Math.round(x.avgScore ?? 0),
                    sessions: x.sessions ?? 0,
                }));

            // Improvement: compare last 3 scores vs previous 3 scores
            const improvement = await _computeImprovement(userId);

            return { totalInterviews, averageScore, currentStreak: streak, skillGaps, improvement, topSkills };
        } catch (error) {
            console.error('[DashboardV2] Error:', error);
            throw error;
        } finally {
            await session.close();
        }
    }
}

export const dashboardServiceV2 = new DashboardServiceV2();

// ── Helpers ───────────────────────────────────────────────────────────────────

function _computeStreak(rawDates: unknown[]): number {
    if (!rawDates.length) return 0;
    // Convert Neo4j DateTime objects to JS Date strings (YYYY-MM-DD)
    const days = new Set<string>(
        rawDates
            .map((d) => {
                if (!d) return null;
                // Neo4j DateTime objects have year/month/day properties
                const neo = d as { year?: { toNumber(): number }; month?: { toNumber(): number }; day?: { toNumber(): number } };
                if (neo.year && neo.month && neo.day) {
                    const y = neo.year.toNumber();
                    const m = String(neo.month.toNumber()).padStart(2, '0');
                    const dd = String(neo.day.toNumber()).padStart(2, '0');
                    return `${y}-${m}-${dd}`;
                }
                return null;
            })
            .filter(Boolean) as string[]
    );

    const sorted = Array.from(days).sort().reverse();
    if (sorted.length === 0) return 0;

    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const yesterdayStr = new Date(today.getTime() - 86_400_000).toISOString().slice(0, 10);

    // Streak starts only if user interviewed today or yesterday
    if (sorted[0] !== todayStr && sorted[0] !== yesterdayStr) return 0;

    let streak = 1;
    for (let i = 1; i < sorted.length; i++) {
        const prev = new Date(sorted[i - 1]);
        const curr = new Date(sorted[i]);
        const diff = (prev.getTime() - curr.getTime()) / 86_400_000;
        if (diff <= STREAK_DAY_TOLERANCE) {
            streak++;
        } else {
            break;
        }
    }
    return streak;
}

async function _computeImprovement(userId: string): Promise<{ delta: number; description: string }> {
    const session = getSession();
    try {
        const result = await session.run(
            `
            MATCH (u:User {userId: $userId})-[:COMPLETED]->(i:Interview)
            WHERE i.score IS NOT NULL
            RETURN i.score AS score, i.date AS date
            ORDER BY i.date DESC
            LIMIT 6
            `,
            { userId }
        );

        const scores = result.records.map((r) => r.get('score') as number);
        if (scores.length < 2) return { delta: 0, description: 'Not enough data yet' };

        const recentHalf = scores.slice(0, Math.ceil(scores.length / 2));
        const olderHalf = scores.slice(Math.ceil(scores.length / 2));
        const recentAvg = recentHalf.reduce((a, b) => a + b, 0) / recentHalf.length;
        const olderAvg = olderHalf.reduce((a, b) => a + b, 0) / olderHalf.length;
        const delta = Math.round(recentAvg - olderAvg);

        const description = delta > 0
            ? `+${delta}pts improvement over last ${olderHalf.length} sessions`
            : delta < 0
                ? `${delta}pts vs last ${olderHalf.length} sessions`
                : 'Holding steady';

        return { delta, description };
    } catch {
        return { delta: 0, description: '' };
    } finally {
        await session.close();
    }
}

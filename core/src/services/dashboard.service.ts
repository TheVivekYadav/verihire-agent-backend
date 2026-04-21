import { RoomServiceClient } from 'livekit-server-sdk';
import { getSession } from '../config/database';
import { livekitConfig } from '../config/livekit';
import { mongoDBService } from './mongodb.service';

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

    async getScoreTrend(userId: string) {
        return mongoDBService.getScoreTrend(userId, 20);
    }

    async getWeakAreas(userId: string) {
        return mongoDBService.getWeakAreas(userId, 60);
    }

    async getBenchmark(userId: string, topic: string) {
        // User's own average score for this topic
        const session = getSession();
        let userScore = 0;
        try {
            const result = await session.run(
                `
                MATCH (u:User {userId: $userId})-[:COMPLETED]->(i:Interview)
                WHERE toLower(i.topic) CONTAINS toLower($topic)
                RETURN avg(i.score) as avgScore
                `,
                { userId, topic }
            );
            userScore = Math.round(result.records[0]?.get('avgScore') ?? 0);
        } finally {
            await session.close();
        }

        const { platformAverage, total } = await mongoDBService.getTopicAverageScoreAllUsers(topic);

        // Rough percentile: if platform average and user score are known
        let percentile = 50;
        if (platformAverage > 0 && userScore > 0) {
            // Simple linear estimation; a real implementation would need a distribution
            percentile = Math.min(99, Math.max(1, Math.round((userScore / platformAverage) * 50)));
        }

        return { userScore, platformAverage, percentile, totalResponses: total };
    }
}

export const dashboardService = new DashboardService();

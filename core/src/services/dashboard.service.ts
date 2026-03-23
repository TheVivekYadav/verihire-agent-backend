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

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dashboardService = exports.DashboardService = void 0;
const database_1 = require("../config/database");
class DashboardService {
    async getDashboardStats(userId) {
        const session = (0, database_1.getSession)();
        try {
            console.log(`[Dashboard] Fetching stats for user: ${userId}`);
            // Fetch overall stats
            const statsResult = await session.run(`
                MATCH (u:User {userId: $userId})
                OPTIONAL MATCH (u)-[:COMPLETED]->(i:Interview)
                WITH u, i
                RETURN 
                    count(i) as totalInterviews,
                    avg(i.score) as averageScore,
                    collect(i)[0..5] as recentInterviews
                `, { userId });
            const record = statsResult.records[0];
            const totalInterviews = record.get('totalInterviews').toNumber();
            const averageScore = Math.round(record.get('averageScore') || 0);
            const recentInterviews = record.get('recentInterviews').map((node) => node.properties);
            // Fetch domain proficiency (mock logic for now, or aggregate by topic)
            const proficiencyResult = await session.run(`
                MATCH (u:User {userId: $userId})-[:COMPLETED]->(i:Interview)
                RETURN i.topic as topic, avg(i.score) as score
                ORDER BY score DESC
                LIMIT 5
                `, { userId });
            const proficiency = proficiencyResult.records.map(r => ({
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
        }
        catch (error) {
            console.error(`[Dashboard] Error fetching stats:`, error);
            throw error;
        }
        finally {
            await session.close();
        }
    }
}
exports.DashboardService = DashboardService;
exports.dashboardService = new DashboardService();

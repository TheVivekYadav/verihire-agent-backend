import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getSession } from '@/lib/neo4j';

export async function GET() {
    const { userId } = await auth();

    if (!userId) {
        return new NextResponse('Unauthorized', { status: 401 });
    }

    const session = getSession();

    try {
        const result = await session.run(
            `
      MATCH (u:User {id: $userId})
      RETURN u {
        .*,
        skills: [(u)-[:HAS_SKILL]->(s:Skill) | s.name],
        experience: [(u)-[:HAS_EXPERIENCE]->(e:Experience)-[:AT_COMPANY]->(c:Company) | {
          title: e.title,
          duration: e.duration,
          company: c.name
        }],
        education: [(u)-[:HAS_EDUCATION]->(ed:Education)-[:AT_SCHOOL]->(sch:School) | {
          degree: ed.degree,
          school: sch.name
        }]
      } as profile
      `,
            { userId }
        );

        if (result.records.length === 0) {
            return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
        }

        const profile = result.records[0].get('profile');
        return NextResponse.json(profile);
    } catch (error) {
        console.error('Error fetching profile:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    } finally {
        await session.close();
    }
}

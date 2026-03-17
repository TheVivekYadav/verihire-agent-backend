import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function setupSchema() {
  const { getSession, closeDriver } = await import('../lib/neo4j');
  const session = getSession();
  try {
    console.log('Setting up Neo4j Schema...');

    // User Constraints
    await session.run(`
      CREATE CONSTRAINT user_id_unique IF NOT EXISTS
      FOR (u:User) REQUIRE u.id IS UNIQUE
    `);
    await session.run(`
      CREATE CONSTRAINT user_email_unique IF NOT EXISTS
      FOR (u:User) REQUIRE u.email IS UNIQUE
    `);

    // Skill Constraints
    await session.run(`
      CREATE CONSTRAINT skill_name_unique IF NOT EXISTS
      FOR (s:Skill) REQUIRE s.name IS UNIQUE
    `);

    console.log('Schema setup complete.');
  } catch (error) {
    console.error('Error setting up schema:', error);
  } finally {
    await session.close();
    await closeDriver();
  }
}

setupSchema();

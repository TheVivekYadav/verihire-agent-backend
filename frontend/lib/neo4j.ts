import neo4j from 'neo4j-driver';

const URI = process.env.NEO4J_URI as string;
const USER = process.env.NEO4J_USERNAME as string;
const PASSWORD = process.env.NEO4J_PASSWORD as string;

if (!URI || !USER || !PASSWORD) {
  console.warn('Neo4j environment variables are missing. Please check .env.local');
}

const driver = neo4j.driver(URI, neo4j.auth.basic(USER, PASSWORD));

export const getSession = () => {
  return driver.session();
};

export const closeDriver = async () => {
  await driver.close();
};

export const mergeUser = async (userId: string, email: string) => {
  const session = getSession();
  try {
    await session.run(
      `
      MERGE (u:User {id: $userId})
      ON CREATE SET u.email = $email, u.createdAt = datetime(), u.isPaid = false
      ON MATCH SET u.email = $email
      RETURN u
      `,
      { userId, email }
    );
  } finally {
    await session.close();
  }
};

export const updateUserSubscription = async (userId: string, isPaid: boolean) => {
  const session = getSession();
  try {
    await session.run(
      `
      MATCH (u:User {id: $userId})
      SET u.isPaid = $isPaid, u.updatedAt = datetime()
      RETURN u
      `,
      { userId, isPaid }
    );
  } finally {
    await session.close();
  }
};

export default driver;

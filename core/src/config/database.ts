import neo4j, { Driver, Session } from 'neo4j-driver';

let driver: Driver | null = null;

export const initDriver = () => {
    if (!driver) {
        const password = process.env.NEO4J_PASSWORD;
        if (!password) {
            throw new Error('NEO4J_PASSWORD environment variable is not set');
        }
        driver = neo4j.driver(
            process.env.NEO4J_URI || 'bolt://localhost:7687',
            neo4j.auth.basic(
                process.env.NEO4J_USERNAME || 'neo4j',
                password
            )
        );
        console.log('✓ Neo4j driver initialized');
    }
    return driver;
};

export const verifyConnectivity = async (): Promise<void> => {
    const d = initDriver();
    await d.verifyConnectivity();
    console.log('✓ Neo4j connectivity verified');
};

export const getSession = (): Session => {
    if (!driver) {
        initDriver();
    }
    return driver!.session();
};

export const closeDriver = async () => {
    if (driver) {
        await driver.close();
        driver = null;
        console.log('✓ Neo4j driver closed');
    }
};

export { driver };

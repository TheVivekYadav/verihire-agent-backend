import neo4j, { Driver, Session } from 'neo4j-driver';

let driver: Driver | null = null;

export const initDriver = () => {
    if (!driver) {
        driver = neo4j.driver(
            process.env.NEO4J_URI || 'bolt://localhost:7687',
            neo4j.auth.basic(
                process.env.NEO4J_USERNAME || 'neo4j',
                process.env.NEO4J_PASSWORD || 'password'
            )
        );
        console.log('✓ Neo4j driver initialized');
    }
    return driver;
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

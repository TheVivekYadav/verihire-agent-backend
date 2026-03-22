import fs from 'fs';
import path from 'path';

const envPath = path.join(process.cwd(), '.env.local');

const localConfig = `
# Local Neo4j Configuration
NEO4J_URI=bolt://localhost:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=password
`;

async function setupEnv() {
  try {
    // Check if file exists
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf-8');
      if (content.includes('NEO4J_URI')) {
        console.log('Neo4j configuration already exists in .env.local');
        return;
      }
      fs.appendFileSync(envPath, localConfig);
      console.log('Appended Neo4j configuration to .env.local');
    } else {
      fs.writeFileSync(envPath, localConfig);
      console.log('Created .env.local with Neo4j configuration');
    }
  } catch (error) {
    console.error('Error updating .env.local:', error);
  }
}

setupEnv();

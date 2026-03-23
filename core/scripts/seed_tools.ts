import * as dotenv from 'dotenv';
import { getMongoDB, initMongoDB } from '../src/config/mongodb';
import { AgentTool } from '../src/services/mongodb.service';

dotenv.config();

const BACKEND_URL = (process.env.BACKEND_URL || 'http://core:8000').replace(/\/+$/, '');

const BUILT_IN_TOOLS = [
  {
    name: 'saveBasicInfo',
    description: 'Save the candidate\'s basic information (name and email).',
    webhookUrl: `${BACKEND_URL}/api/webhooks/profile/save-basic-info`,
    parameters: {
      type: 'object',
      properties: {
        userId: { type: 'string' },
        name: { type: 'string' },
        email: { type: 'string' }
      },
      required: ['userId', 'name', 'email']
    }
  },
  {
    name: 'addSkill',
    description: 'Add a single technical or soft skill to the candidate\'s profile.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/profile/add-skill`,
    parameters: {
      type: 'object',
      properties: {
        userId: { type: 'string' },
        skill: { type: 'string' }
      },
      required: ['userId', 'skill']
    }
  },
  {
    name: 'addExperience',
    description: 'Add a work experience entry to the candidate\'s profile.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/profile/add-experience`,
    parameters: {
      type: 'object',
      properties: {
        userId: { type: 'string' },
        company: { type: 'string' },
        role: { type: 'string' },
        duration: { type: 'string' },
        description: { type: 'string' }
      },
      required: ['userId', 'company', 'role']
    }
  },
  {
    name: 'addEducation',
    description: 'Add an education entry to the candidate\'s profile.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/profile/add-education`,
    parameters: {
      type: 'object',
      properties: {
        userId: { type: 'string' },
        institution: { type: 'string' },
        degree: { type: 'string' },
        field: { type: 'string' },
        year: { type: 'string' }
      },
      required: ['userId', 'institution', 'degree']
    }
  },
  {
    name: 'finalizeProfile',
    description: 'Finalize the candidate\'s profile once all information has been gathered.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/profile/finalize`,
    parameters: {
      type: 'object',
      properties: {
        userId: { type: 'string' }
      },
      required: ['userId']
    }
  },
  {
    name: 'endInterview',
    description: 'End the interview and save the final score and feedback.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/interview/end`,
    parameters: {
      type: 'object',
      properties: {
        userId: { type: 'string' },
        topic: { type: 'string' },
        score: { type: 'number', description: 'Score from 0 to 100' },
        summary: { type: 'string' },
        questions_asked: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              question: { type: 'string' },
              answer: { type: 'string' },
              rating: { type: 'number' },
              feedback: { type: 'string' }
            }
          }
        }
      },
      required: ['userId', 'topic', 'score', 'summary']
    }
  },
  {
    name: 'searchKnowledge',
    description: 'Search the knowledge base for specific company context or technical guidelines.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/knowledge-search`,
    parameters: {
      type: 'object',
      properties: {
        userId: { type: 'string' },
        sessionId: { type: 'string' },
        interviewTypeId: { type: 'string' },
        query: { type: 'string' }
      },
      required: ['userId', 'sessionId', 'interviewTypeId', 'query']
    }
  }
];

async function run() {
  console.log('Connecting to MongoDB...');
  await initMongoDB();
  const db = getMongoDB();
  if (!db) {
    console.error('Failed to connect to MongoDB');
    process.exit(1);
  }

  const collection = db.collection('agent_tools');
  const now = new Date();

  console.log('Seeding tools...');
  for (const def of BUILT_IN_TOOLS) {
    const existing = await collection.findOne({ name: def.name });
    if (existing) {
      console.log(`Tool ${def.name} already exists, updating...`);
      await collection.updateOne(
        { name: def.name },
        {
          $set: {
             description: def.description,
             webhookUrl: def.webhookUrl,
             parameters: def.parameters,
             isBuiltIn: true,
             updatedAt: now
          }
        }
      );
    } else {
      console.log(`Creating tool ${def.name}...`);
      const tool: AgentTool = {
        id: `tool_builtin_${def.name}_${Date.now()}`,
        name: def.name,
        description: def.description,
        webhookUrl: def.webhookUrl,
        parameters: def.parameters,
        isBuiltIn: true,
        createdBy: 'system',
        createdAt: now,
        updatedAt: now
      };
      await collection.insertOne(tool);
    }
  }

  console.log('Done!');
  process.exit(0);
}

run().catch(console.error);

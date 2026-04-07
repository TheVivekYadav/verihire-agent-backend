import * as dotenv from 'dotenv';
import { getMongoDB, initMongoDB } from '../src/config/mongodb';
import { AgentTool } from '../src/services/mongodb.service';

dotenv.config();

const BACKEND_URL = (process.env.BACKEND_URL || 'http://core:8000').replace(/\/+$/, '');

const INJECTED_PARAMS = ['userId', 'sessionId', 'topic', 'interviewTypeId'] as const;

/**
 * Strip parameters that the Python agent injects automatically (userId, sessionId, topic,
 * interviewTypeId) from a tool's `required` array.  The LLM should never be asked to
 * supply these fields — it doesn't know them and the model will get confused.
 */
function stripInjectedRequired(parameters: Record<string, unknown>): Record<string, unknown> {
  if (!parameters || typeof parameters !== 'object') return parameters;
  const required = (parameters as any).required;
  if (!Array.isArray(required)) return parameters;
  const cleaned = required.filter((f: string) => !INJECTED_PARAMS.includes(f as any));
  return { ...parameters, required: cleaned };
}

const BUILT_IN_TOOLS = [
  {
    name: 'saveBasicInfo',
    description: 'Save the candidate\'s basic information (name and email).',
    webhookUrl: `${BACKEND_URL}/api/webhooks/profile/save-basic-info`,
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Full name of the candidate' },
        email: { type: 'string', description: 'Email address of the candidate' }
      },
      required: ['name', 'email']
    }
  },
  {
    name: 'addSkill',
    description: 'Add a single technical or soft skill to the candidate\'s profile.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/profile/add-skill`,
    parameters: {
      type: 'object',
      properties: {
        skill: { type: 'string', description: 'Skill name (e.g. "Python", "React")' }
      },
      required: ['skill']
    }
  },
  {
    name: 'addExperience',
    description: 'Add a work experience entry to the candidate\'s profile.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/profile/add-experience`,
    parameters: {
      type: 'object',
      properties: {
        company: { type: 'string', description: 'Company name' },
        role: { type: 'string', description: 'Job title or role' },
        duration: { type: 'string', description: 'Employment duration (e.g. "2 years")' },
        description: { type: 'string', description: 'Brief description of responsibilities' }
      },
      required: ['company', 'role']
    }
  },
  {
    name: 'addEducation',
    description: 'Add an education entry to the candidate\'s profile.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/profile/add-education`,
    parameters: {
      type: 'object',
      properties: {
        institution: { type: 'string', description: 'School or university name' },
        degree: { type: 'string', description: 'Degree type (e.g. "Bachelor\'s")' },
        field: { type: 'string', description: 'Field of study' },
        year: { type: 'string', description: 'Graduation year' }
      },
      required: ['institution', 'degree']
    }
  },
  {
    name: 'finalizeProfile',
    description: 'Finalize the candidate\'s profile once all information has been gathered. Call this after you have collected name, email, skills, experience and education.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/profile/finalize`,
    parameters: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'endInterview',
    description: 'End the interview, save the final score and feedback, and say goodbye to the candidate. You MUST call this tool when: the candidate asks to be scored, the candidate says "end the interview", or you have asked all planned questions. Provide a score from 0-100, a written summary, and the list of questions asked with answers and per-question ratings.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/interview/end`,
    parameters: {
      type: 'object',
      properties: {
        score: { type: 'number', description: 'Overall score from 0 to 100' },
        summary: { type: 'string', description: 'Written feedback summary for the candidate' },
        questions_asked: {
          type: 'array',
          description: 'All questions asked during the interview with answers and ratings',
          items: {
            type: 'object',
            properties: {
              question: { type: 'string' },
              answer: { type: 'string' },
              rating: { type: 'number', description: 'Per-question rating 1-10' },
              feedback: { type: 'string' }
            },
            required: ['question', 'answer', 'rating', 'feedback']
          }
        }
      },
      required: ['score', 'summary', 'questions_asked']
    }
  },
  {
    name: 'searchKnowledge',
    description: 'Search the knowledge base for specific company context or technical guidelines relevant to the interview.',
    webhookUrl: `${BACKEND_URL}/api/webhooks/knowledge-search`,
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query to find relevant knowledge base entries' }
      },
      required: ['query']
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

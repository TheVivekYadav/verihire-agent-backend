import dotenv from 'dotenv';
import { resolve } from 'path';
import { getMongoDB } from '../src/config/mongodb';
import { VoiceAgentConfig } from '../src/services/mongodb.service';

// Load environment variables for DB connection
dotenv.config({ path: resolve(__dirname, '../.env.local') });
dotenv.config({ path: resolve(__dirname, '../../.env') });

const BACKEND_URL = (process.env.BACKEND_URL || 'http://core:8000').replace(/\/+$/, '');

async function seedAgents() {
    const db = getMongoDB();
    if (!db) {
        throw new Error('MongoDB not connected');
    }

    const collection = db.collection<VoiceAgentConfig>('voice_agent_configs');
    
    // Clear out any existing configs that share the same names to avoid dupes during active development
    await collection.deleteMany({ name: { $in: ['System: Profile Builder', 'System: General Interview'] } });
    
    // ────────────────────────────────────────────────────────────
    // 1. Profile Builder Agent Config
    // ────────────────────────────────────────────────────────────
    const profileBuilder: VoiceAgentConfig = {
        id: `agent_profile_sys123`,
        name: 'System: Profile Builder',
        description: 'Auto-seeds user profiles with missing data through voice interaction.',
        agentType: 'profile',
        llmModel: 'gpt-4o-mini',
        sttModel: 'nova-3',
        ttsVoice: 'alloy',
        isActive: true,
        createdBy: 'system',
        createdAt: new Date(),
        updatedAt: new Date(),
        onEnterWebhook: `${BACKEND_URL}/api/webhooks/context/profile`,
        customInstructions: 
            "You are a friendly professional profile builder assistant for VeriHire. " +
            "Your goal is to help users create a comprehensive professional profile through " +
            "natural conversation. " +
            "Keep saving user data at each step using your provided tools. " +
            "\n\n" +
            "Start by warmly greeting the user and explaining that you'll help them build " +
            "their professional profile. Check the Candidate Profile Context provided to you. If fields are missing, ask for them. " +
            "Gather the following information:\n" +
            "1. Full name and email address\n" +
            "2. Technical and soft skills (ask for 3-5 key skills)\n" +
            "3. Work experience (company, role, duration, brief description)\n" +
            "4. Education background (institution, degree, field, year)\n" +
            "\n" +
            "Be conversational and encouraging. Ask one thing at a time. " +
            "When the user provides information, use the appropriate tool to save it. " +
            "After collecting all sections, confirm the profile with the user and call `finalize_profile`.",
        tools: [
            {
                name: 'save_basic_info',
                description: 'Save basic info for a candidate.',
                webhookUrl: `${BACKEND_URL}/api/webhooks/profile/save-basic-info`,
                parameters: {
                    type: "object",
                    properties: {
                        name: { type: "string" },
                        email: { type: "string" },
                    }
                }
            },
            {
                name: 'add_skill',
                description: 'Add a new skill string to the candidate profile.',
                webhookUrl: `${BACKEND_URL}/api/webhooks/profile/add-skill`,
                parameters: {
                    type: "object",
                    properties: {
                        skill: { type: "string" }
                    }
                }
            },
            {
                name: 'add_experience',
                description: 'Add work experience to the candidate profile.',
                webhookUrl: `${BACKEND_URL}/api/webhooks/profile/add-experience`,
                parameters: {
                    type: "object",
                    properties: {
                        company: { type: "string" },
                        role: { type: "string" },
                        duration: { type: "string" },
                        description: { type: "string" },
                    }
                }
            },
            {
                name: 'add_education',
                description: 'Add education history to the candidate profile.',
                webhookUrl: `${BACKEND_URL}/api/webhooks/profile/add-education`,
                parameters: {
                    type: "object",
                    properties: {
                        institution: { type: "string" },
                        degree: { type: "string" },
                        field: { type: "string" },
                        year: { type: "string" },
                    }
                }
            },
            {
                name: 'finalize_profile',
                description: 'Finalize the profile building operations.',
                webhookUrl: `${BACKEND_URL}/api/webhooks/profile/finalize`,
                parameters: { type: "object", properties: {} }
            }
        ]
    };
    
    // ────────────────────────────────────────────────────────────
    // 2. Generic Interview Agent Config
    // ────────────────────────────────────────────────────────────
    const interviewAgent: VoiceAgentConfig = {
        id: `agent_interview_sys123`,
        name: 'System: General Interview',
        description: 'Auto-seeds standard interview behavior. Assesses the user through a structured interview.',
        agentType: 'interview',
        llmModel: 'gpt-4o',
        sttModel: 'nova-3',
        ttsVoice: 'alloy',
        isActive: true,
        createdBy: 'system',
        createdAt: new Date(),
        updatedAt: new Date(),
        onEnterWebhook: `${BACKEND_URL}/api/webhooks/context/interview`,
        customInstructions: 
            "You are a technical interviewer for VeriHire. " +
            "Your goal is to assess the candidate's knowledge through a structured set of questions. " +
            "Review any context provided to you dynamically before starting." +
            "\n\n" +
            "Interview structure:\n" +
            "1. Welcome the candidate to the interview.\n" +
            "2. Ask a foundational question on a core concept related to their topic.\n" +
            "3. Ask follow-up or progressively harder questions (3-4 total).\n" +
            "4. Conclude with `end_interview`, provide a performance summary, a score out of 100, and a list of questions asked.\n" +
            "\n" +
            "Be professional but encouraging. If the candidate struggles, offer a hint. " +
            "Focus on understanding their thought process, not just correctness.",
        tools: [
            {
                name: 'end_interview',
                description: 'End the interview and finalize the score.',
                webhookUrl: `${BACKEND_URL}/api/webhooks/interview/end`,
                parameters: {
                    type: "object",
                    properties: {
                        score: { type: "integer", description: "Score out of 100" },
                        summary: { type: "string", description: "Feedback summary of the candidate's performance" },
                        questions_asked: {
                            type: "array",
                            description: "A list of questions you asked and the candidate's feedback",
                            items: {
                                type: "object",
                                properties: {
                                    question: { type: "string" },
                                    answer: { type: "string" },
                                    rating: { type: "integer", description: "Rating for this question answers (1-10)" },
                                    feedback: { type: "string", description: "A sentence of feedback" }
                                }
                            }
                        }
                    }
                }
            },
            {
                name: 'knowledge_search',
                description: 'Search the knowledge base for topic-specific information that was added by the admins. Use this at the start of the interview and whenever you need more context about the topic being evaluated.',
                webhookUrl: `${BACKEND_URL}/api/webhooks/knowledge-search`,
                parameters: {
                    type: "object",
                    properties: {
                        interviewTypeId: { type: "string", description: "The ID of the interview type" },
                        query: { type: "string", description: "The search query to find relevant knowledge base content" }
                    }
                }
            }
        ]
    };
    
    await collection.insertMany([profileBuilder, interviewAgent]);
    console.log("✅ Default built-in agents seeded successfully with tools and webhooks.");
    process.exit(0);
}

// Ensure the MongoDB connection resolves correctly
import { initMongoDB } from '../src/config/mongodb';
initMongoDB().then(() => {
    seedAgents().catch(console.error);
});

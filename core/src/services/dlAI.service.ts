/**
 * Digital Logic AI Service
 *
 * Thin wrapper around the OpenAI chat completions API for:
 *   - Generating the opening interview question for a circuit.
 *   - Evaluating a candidate's text answer (structured JSON output).
 *   - Generating focused hints without revealing the answer.
 *   - Generating the final AI feedback report at session end.
 *
 * Follows the same fetch + OpenAI SDK pattern used in dsaAI.service.ts /
 * resume.service.ts. Uses response_format: { type: 'json_object' } for
 * structured responses and falls back to plain text where rich JSON is not
 * needed.
 */

import { OpenAI } from 'openai';
import type { AiFeedback, DlConversationTurn, DlSimSession, DigitalLogicCircuit, TruthTableRow } from './mongodb.service';

// ── OpenAI client ─────────────────────────────────────────────────────────────

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
    if (!openaiClient) {
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
            throw new Error('OPENAI_API_KEY environment variable is required for DL AI service');
        }
        openaiClient = new OpenAI({ apiKey });
    }
    return openaiClient;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Render a truth table as a human-readable Markdown table string. */
function renderTruthTable(
    truthTable: TruthTableRow[],
    inputSignals: string[],
    outputSignals: string[]
): string {
    if (truthTable.length === 0) return '(no truth table available)';
    // Cap at 16 rows to keep prompt size manageable
    const rows = truthTable.slice(0, 16);
    const header = [...inputSignals, ...outputSignals].join(' | ');
    const separator = [...inputSignals, ...outputSignals].map(() => '---').join(' | ');
    const body = rows
        .map((r) =>
            [
                ...inputSignals.map((s) => r.inputs[s] ?? '?'),
                ...outputSignals.map((s) => r.outputs[s] ?? '?'),
            ].join(' | ')
        )
        .join('\n');
    return `| ${header} |\n| ${separator} |\n${body}`;
}

/** Build a concise circuit description for the LLM context. */
function buildCircuitContext(circuit: DigitalLogicCircuit): string {
    const gateList = circuit.components
        .map((c) => `  • ${c.gateId}: ${c.type}(${c.inputs.join(', ')}) → ${c.output}`)
        .join('\n');
    return `Circuit: "${circuit.title}"
Type: ${circuit.circuitType}
Inputs: ${circuit.inputSignals.join(', ')}
Outputs: ${circuit.outputSignals.join(', ')}
Gates:
${gateList}

Truth Table:
${renderTruthTable(circuit.truthTable, circuit.inputSignals, circuit.outputSignals)}`;
}

/** Build a short conversation history string for the LLM context. */
function buildConversationContext(history: DlConversationTurn[]): string {
    if (history.length === 0) return '';
    const recent = history.slice(-8); // last 8 turns to keep context compact
    return '\n\nConversation so far:\n' +
        recent
            .filter((t) => t.role !== 'system')
            .map((t) => `${t.role === 'user' ? 'Candidate' : 'Interviewer'}: ${t.content}`)
            .join('\n');
}

// ── DlAIService ───────────────────────────────────────────────────────────────

export interface AnswerEvaluation {
    isCorrect: boolean;
    feedback: string;
    partialScore: number; // 0-10
    followUpQuestion: string | null;
}

export class DlAIService {
    /**
     * Generate the opening question for a simulation interview.
     * Returns plain text (the question to show the candidate).
     */
    async generateOpeningQuestion(
        circuit: DigitalLogicCircuit,
        systemPrompt: string,
        aiModel: string
    ): Promise<string> {
        const client = getOpenAIClient();
        const circuitContext = buildCircuitContext(circuit);

        const response = await client.chat.completions.create({
            model: aiModel,
            messages: [
                { role: 'system', content: systemPrompt },
                {
                    role: 'user',
                    content: `${circuitContext}\n\nStart the interview. Ask the candidate one focused question about this circuit to assess their understanding. The question should be appropriate for difficulty level: ${circuit.difficulty}.`,
                },
            ],
            temperature: 0.5,
            max_tokens: 300,
        });

        return response.choices[0]?.message?.content?.trim() ?? 'What can you tell me about this circuit?';
    }

    /**
     * Evaluate a candidate's answer given the circuit context and conversation history.
     * Returns a structured JSON evaluation.
     */
    async evaluateAnswer(
        circuit: DigitalLogicCircuit,
        conversationHistory: DlConversationTurn[],
        userAnswer: string,
        systemPrompt: string,
        aiModel: string
    ): Promise<AnswerEvaluation> {
        const client = getOpenAIClient();
        const circuitContext = buildCircuitContext(circuit);
        const convContext = buildConversationContext(conversationHistory);

        const defaults: AnswerEvaluation = {
            isCorrect: false,
            feedback: 'Unable to evaluate answer at this time.',
            partialScore: 0,
            followUpQuestion: null,
        };

        try {
            const response = await client.chat.completions.create({
                model: aiModel,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: systemPrompt },
                    {
                        role: 'user',
                        content: `${circuitContext}${convContext}\n\nCandidate's latest answer:\n${userAnswer}\n\nEvaluate the answer and return a JSON object with fields: isCorrect (boolean), feedback (string, max 200 words), partialScore (integer 0-10), followUpQuestion (string or null — only provide one if there is still something meaningful to ask).`,
                    },
                ],
                temperature: 0.3,
                max_tokens: 500,
            });

            const raw = response.choices[0]?.message?.content ?? '{}';
            const parsed = JSON.parse(raw) as Partial<AnswerEvaluation>;
            return {
                isCorrect: typeof parsed.isCorrect === 'boolean' ? parsed.isCorrect : false,
                feedback: typeof parsed.feedback === 'string' ? parsed.feedback : defaults.feedback,
                partialScore:
                    typeof parsed.partialScore === 'number'
                        ? Math.min(10, Math.max(0, Math.round(parsed.partialScore)))
                        : 0,
                followUpQuestion:
                    typeof parsed.followUpQuestion === 'string' ? parsed.followUpQuestion : null,
            };
        } catch (err) {
            console.error('[DlAI] evaluateAnswer error:', err);
            return defaults;
        }
    }

    /**
     * Generate a single focused hint without revealing the answer.
     * Returns plain text.
     */
    async generateHint(
        circuit: DigitalLogicCircuit,
        conversationHistory: DlConversationTurn[],
        systemPrompt: string,
        aiModel: string
    ): Promise<string> {
        const client = getOpenAIClient();
        const circuitContext = buildCircuitContext(circuit);
        const convContext = buildConversationContext(conversationHistory);

        const response = await client.chat.completions.create({
            model: aiModel,
            messages: [
                { role: 'system', content: systemPrompt },
                {
                    role: 'user',
                    content: `${circuitContext}${convContext}\n\nThe candidate needs a hint. Provide one focused hint that nudges them without giving away the full answer.`,
                },
            ],
            temperature: 0.4,
            max_tokens: 150,
        });

        return response.choices[0]?.message?.content?.trim() ?? 'Think about the role of each gate and trace the signal path.';
    }

    /**
     * Generate a full AI feedback report at the end of a simulation session.
     * Returns an AiFeedback object (same shape used for voice interviews).
     */
    async generateFinalFeedback(
        session: DlSimSession,
        systemPrompt: string,
        aiModel: string
    ): Promise<AiFeedback> {
        const client = getOpenAIClient();

        const circuit = session.circuitSnapshot;
        const transcript = session.conversationHistory
            .filter((t) => t.role !== 'system')
            .map((t, i) => `[${i + 1}] ${t.role === 'user' ? 'Candidate' : 'Interviewer'}: ${t.content}`)
            .join('\n');

        const defaultFeedback: AiFeedback = {
            strengths: [],
            weaknesses: [],
            recommendations: [],
            scoreBreakdown: { technical: 0, communication: 0, problemSolving: 0, clarity: 0 },
            generatedAt: new Date(),
        };

        try {
            const response = await client.chat.completions.create({
                model: aiModel,
                response_format: { type: 'json_object' },
                messages: [
                    {
                        role: 'system',
                        content:
                            'You are an expert digital logic design interviewer. Analyze the interview transcript and produce a structured JSON feedback report. Be honest and constructive.',
                    },
                    {
                        role: 'user',
                        content: `Circuit: "${circuit.title}" (${circuit.circuitType}, ${circuit.difficulty})
Overall Session Score: ${session.score}/100
Hints Used: ${session.hintsUsed}

Full Transcript:
${transcript}

Return ONLY a JSON object with this exact structure:
{
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "weaknesses": ["weakness 1", "weakness 2"],
  "recommendations": ["recommendation 1", "recommendation 2", "recommendation 3"],
  "scoreBreakdown": {
    "technical": <0-100>,
    "communication": <0-100>,
    "problemSolving": <0-100>,
    "clarity": <0-100>
  }
}`,
                    },
                ],
                temperature: 0.3,
                max_tokens: 800,
            });

            const raw = response.choices[0]?.message?.content ?? '{}';
            const parsed = JSON.parse(raw) as Partial<Omit<AiFeedback, 'generatedAt'>>;
            return {
                strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
                weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses : [],
                recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
                scoreBreakdown: {
                    technical: parsed.scoreBreakdown?.technical ?? 0,
                    communication: parsed.scoreBreakdown?.communication ?? 0,
                    problemSolving: parsed.scoreBreakdown?.problemSolving ?? 0,
                    clarity: parsed.scoreBreakdown?.clarity ?? 0,
                },
                generatedAt: new Date(),
            };
        } catch (err) {
            console.error('[DlAI] generateFinalFeedback error:', err);
            return { ...defaultFeedback, generatedAt: new Date() };
        }
    }

    /**
     * Generate a contextual follow-up question based on the current simulation state.
     * Used to dynamically ask about a specific probe result.
     */
    async generateContextualQuestion(
        circuit: DigitalLogicCircuit,
        probeInputs: Record<string, 0 | 1>,
        probeOutputs: Record<string, 0 | 1>,
        conversationHistory: DlConversationTurn[],
        systemPrompt: string,
        aiModel: string
    ): Promise<string> {
        const client = getOpenAIClient();
        const circuitContext = buildCircuitContext(circuit);
        const convContext = buildConversationContext(conversationHistory);

        const probeDesc = `Input vector: ${JSON.stringify(probeInputs)} → Outputs: ${JSON.stringify(probeOutputs)}`;

        const response = await client.chat.completions.create({
            model: aiModel,
            messages: [
                { role: 'system', content: systemPrompt },
                {
                    role: 'user',
                    content: `${circuitContext}${convContext}\n\nThe candidate just applied the following input vector to the circuit:\n${probeDesc}\n\nAsk one targeted follow-up question based on this simulation result. The question should test deeper understanding.`,
                },
            ],
            temperature: 0.5,
            max_tokens: 200,
        });

        return response.choices[0]?.message?.content?.trim() ?? 'What do you observe about the output for this input combination?';
    }
}

export const dlAIService = new DlAIService();

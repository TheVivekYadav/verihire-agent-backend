/**
 * Digital Logic AI Service
 *
 * Wraps the OpenAI SDK for three interview operations:
 *   1. generateQuestion  – produce the next interview question
 *   2. evaluateAnswer    – score a user's answer
 *   3. generateFinalFeedback – end-of-session report
 *
 * All responses are returned as structured JSON via response_format json_object.
 */

import { OpenAI } from 'openai';
import type { DlAdminConfig, DlCircuit, DlQuestion, DlSession } from './mongodb.service';

let client: OpenAI | null = null;

function getClient(): OpenAI {
    if (!client) {
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) throw new Error('OPENAI_API_KEY is not configured');
        client = new OpenAI({ apiKey });
    }
    return client;
}

function circuitSummary(circuit: DlCircuit): string {
    const gateLines = circuit.gates.map(
        (g) => `  ${g.id} [${g.type}] ← ${g.inputs.join(', ')}${g.label ? ` (${g.label})` : ''}`
    );
    return [
        `Title: ${circuit.title}`,
        `Description: ${circuit.description}`,
        `Inputs: ${circuit.inputs.join(', ')}`,
        `Outputs (gate IDs): ${circuit.outputs.join(', ')}`,
        `Gates:\n${gateLines.join('\n')}`,
        `Conceptual notes: ${circuit.conceptualNotes}`,
    ].join('\n');
}

function historyContext(questions: DlQuestion[]): string {
    if (questions.length === 0) return '';
    const lines = questions.map((q, i) => {
        const ans = q.userAnswer ? `Answer: ${q.userAnswer}` : '(not yet answered)';
        const eval_ = q.aiEvaluation ? `Evaluation: ${q.aiEvaluation}` : '';
        return `Q${i + 1} [${q.questionType}]: ${q.questionText}\n${ans}\n${eval_}`;
    });
    return '\nPrevious questions:\n' + lines.join('\n\n');
}

export interface GeneratedQuestion {
    questionText: string;
    questionType: 'simulation' | 'conceptual' | 'design';
    /** Only set for simulation-type questions. */
    inputVector?: Record<string, number>;
}

export interface EvaluatedAnswer {
    evaluation: string;
    rating: number;
}

export interface FinalFeedback {
    score: number;
    summary: string;
    strengths: string[];
    weaknesses: string[];
    recommendations: string[];
}

export interface ObservationResult {
    message: string;
    type: 'insight' | 'question' | 'hint';
}

export class DlAIService {
    /**
     * Generate the next interview question for the given circuit.
     * For simulation-type questions, the caller should pre-populate expectedOutput
     * using the simulator before storing the question.
     */
    async generateQuestion(
        circuit: DlCircuit,
        history: DlQuestion[],
        kbContext: string,
        config: DlAdminConfig
    ): Promise<GeneratedQuestion> {
        const userMessage = [
            circuitSummary(circuit),
            kbContext ? `\nRelevant knowledge:\n${kbContext}` : '',
            historyContext(history),
            `\nGenerate question ${history.length + 1} of ${config.maxQuestionsPerSession}.`,
            'Vary the type across simulation, conceptual, and design.',
            'For simulation type, include an inputVector object with each input port name mapped to 0 or 1.',
            '\nRespond with JSON: { "questionText": string, "questionType": "simulation"|"conceptual"|"design", "inputVector"?: Record<string,number> }',
        ].join('\n');

        const response = await getClient().chat.completions.create({
            model: config.aiModel,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: config.systemPromptQuestion },
                { role: 'user', content: userMessage },
            ],
            temperature: 0.7,
            max_tokens: 400,
        });

        const raw = response.choices[0]?.message?.content ?? '{}';
        const parsed = JSON.parse(raw) as GeneratedQuestion;
        return {
            questionText: parsed.questionText ?? 'What is the output of this circuit?',
            questionType: parsed.questionType ?? 'conceptual',
            inputVector: parsed.inputVector,
        };
    }

    /**
     * Evaluate the user's answer to an interview question.
     */
    async evaluateAnswer(
        question: DlQuestion,
        userAnswer: string,
        circuit: DlCircuit,
        simulationResult: Record<string, number> | null,
        config: DlAdminConfig
    ): Promise<EvaluatedAnswer> {
        const simNote = simulationResult
            ? `\nCorrect output for input vector ${JSON.stringify(question.inputVector)}: ${JSON.stringify(simulationResult)}`
            : '';

        const userMessage = [
            circuitSummary(circuit),
            simNote,
            `\nQuestion [${question.questionType}]: ${question.questionText}`,
            `User's answer: ${userAnswer}`,
            '\nEvaluate correctness, completeness, and clarity. Rate 0–10.',
            'Respond with JSON: { "evaluation": string, "rating": number }',
        ].join('\n');

        const response = await getClient().chat.completions.create({
            model: config.aiModel,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: config.systemPromptEvaluate },
                { role: 'user', content: userMessage },
            ],
            temperature: 0.3,
            max_tokens: 400,
        });

        const raw = response.choices[0]?.message?.content ?? '{}';
        const parsed = JSON.parse(raw) as EvaluatedAnswer;
        return {
            evaluation: parsed.evaluation ?? 'No evaluation available.',
            rating: typeof parsed.rating === 'number' ? Math.min(10, Math.max(0, parsed.rating)) : 5,
        };
    }

    /**
     * Generate a final feedback report for a completed session.
     */
    async generateFinalFeedback(
        session: DlSession,
        circuit: DlCircuit,
        config: DlAdminConfig
    ): Promise<FinalFeedback> {
        const transcript = session.questionsAsked
            .map((q, i) => {
                const ans = q.userAnswer ?? '(no answer)';
                const eval_ = q.aiEvaluation ?? '';
                const rating = q.rating ?? 'N/A';
                return `Q${i + 1} [${q.questionType}]: ${q.questionText}\nAnswer: ${ans}\nRating: ${rating}/10\n${eval_}`;
            })
            .join('\n\n');

        const userMessage = [
            circuitSummary(circuit),
            `\nSession transcript:\n${transcript}`,
            '\nGenerate an overall assessment.',
            'Score 0–100. Include 3 strengths, 3 weaknesses, 3 recommendations.',
            'Respond with JSON: { "score": number, "summary": string, "strengths": string[], "weaknesses": string[], "recommendations": string[] }',
        ].join('\n');

        const response = await getClient().chat.completions.create({
            model: config.aiModel,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: config.systemPromptFinal },
                { role: 'user', content: userMessage },
            ],
            temperature: 0.3,
            max_tokens: 600,
        });

        const raw = response.choices[0]?.message?.content ?? '{}';
        const parsed = JSON.parse(raw) as FinalFeedback;
        return {
            score: typeof parsed.score === 'number' ? Math.min(100, Math.max(0, parsed.score)) : 50,
            summary: parsed.summary ?? '',
            strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
            weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses : [],
            recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
        };
    }

    /**
     * Generate a short contextual observation based on the current simulation state.
     * Called when the user is interacting with the circuit (toggling inputs, placing gates).
     * Should be fast (max_tokens 150) and conversational.
     */
    async generateObservation(
        circuit: DlCircuit,
        inputs: Record<string, number>,
        signals: Record<string, number>,
        interactionCount: number,
        config: DlAdminConfig
    ): Promise<ObservationResult> {
        const inputStr = Object.entries(inputs).map(([k, v]) => `${k}=${v}`).join(', ');
        const signalStr = Object.entries(signals).map(([k, v]) => `${k}=${v}`).join(', ');

        const systemPrompt = `You are an AI tutor observing a student interact with a digital logic circuit simulator.
Be concise (1-2 sentences max). Alternate between:
- Pointing out interesting patterns in the current signal state
- Asking a quick conceptual question about what they observe
- Giving a hint to deepen understanding
Never repeat yourself. Keep it friendly and encouraging.`;

        const userMessage = [
            circuitSummary(circuit),
            `\nCurrent inputs: ${inputStr}`,
            `Current signals: ${signalStr}`,
            `User has made ${interactionCount} interaction(s) so far.`,
            '\nGenerate a brief observation, insight, or question about this state.',
            'Respond with JSON: { "message": string, "type": "insight"|"question"|"hint" }',
        ].join('\n');

        const response = await getClient().chat.completions.create({
            model: config.aiModel,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userMessage },
            ],
            temperature: 0.8,
            max_tokens: 150,
        });

        const raw = response.choices[0]?.message?.content ?? '{}';
        const parsed = JSON.parse(raw) as ObservationResult;
        return {
            message: parsed.message ?? 'Interesting circuit state. Keep exploring!',
            type: parsed.type ?? 'insight',
        };
    }
}

export const dlAIService = new DlAIService();

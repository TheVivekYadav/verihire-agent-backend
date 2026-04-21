/**
 * DSA AI Service
 *
 * Thin wrapper around the OpenAI chat completions API for evaluating
 * user pseudo-code submissions and generating scoped hints.
 * Follows the same fetch-based pattern used in interview.routes.ts.
 */

import type { DsaProblem, DsaSubmission } from './mongodb.service';

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

function buildConversationContext(submissions: DsaSubmission[]): string {
    if (submissions.length === 0) return '';
    const lines = submissions.map((s, i) => {
        const role = s.isHintRequest ? 'Hint request' : 'Pseudo-code submission';
        return `[${i + 1}] ${role} (${new Date(s.submittedAt).toISOString()})\nUser: ${s.pseudoCode}\nAI: ${s.aiFeedback}`;
    });
    return '\n\nPrevious conversation:\n' + lines.join('\n\n');
}

/**
 * Call the OpenAI API and return the assistant message text.
 * Throws if OPENAI_API_KEY is not set or the API returns an error.
 */
async function callOpenAI(
    model: string,
    systemPrompt: string,
    userMessage: string
): Promise<string> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
        throw new Error('OPENAI_API_KEY is not configured');
    }

    const response = await fetch(OPENAI_API_URL, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            model,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userMessage },
            ],
            temperature: 0.4,
            max_tokens: 600,
        }),
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`OpenAI API error (${response.status}): ${errText}`);
    }

    const data = (await response.json()) as {
        choices: { message: { content: string } }[];
    };
    return data.choices?.[0]?.message?.content?.trim() ?? '';
}

export class DsaAIService {
    /**
     * Evaluate a user's pseudo-code explanation for a given DSA problem.
     * Returns AI feedback as a plain-text string.
     */
    async evaluatePseudoCode(
        problem: DsaProblem,
        pseudoCode: string,
        previousSubmissions: DsaSubmission[],
        aiModel: string,
        systemPrompt: string
    ): Promise<string> {
        const context = buildConversationContext(previousSubmissions);

        const userMessage = `Problem: ${problem.title}
Difficulty: ${problem.difficulty} | Category: ${problem.category}
Description:
${problem.description}
${context}

User's pseudo-code / explanation:
${pseudoCode}

Evaluate the above explanation and provide constructive feedback.`;

        return callOpenAI(aiModel, systemPrompt, userMessage);
    }

    /**
     * Generate a single, scoped hint for the user without revealing the solution.
     * Returns the hint as a plain-text string.
     */
    async generateHint(
        problem: DsaProblem,
        latestPseudoCode: string,
        previousSubmissions: DsaSubmission[],
        aiModel: string,
        systemPrompt: string
    ): Promise<string> {
        const context = buildConversationContext(previousSubmissions);

        const userMessage = `Problem: ${problem.title}
Difficulty: ${problem.difficulty} | Category: ${problem.category}
Description:
${problem.description}
${context}

User's current thinking / pseudo-code:
${latestPseudoCode || '(No explanation provided yet)'}

Provide one focused hint to help the user move forward without giving away the solution.`;

        return callOpenAI(aiModel, systemPrompt, userMessage);
    }
}

export const dsaAIService = new DsaAIService();

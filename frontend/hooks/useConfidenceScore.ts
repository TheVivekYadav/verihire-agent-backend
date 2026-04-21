import { useMemo } from 'react';
import { useTranscriptions } from '@livekit/components-react';

const FILLER_WORDS = /\b(um|uh|like|you know|actually|basically|literally|i mean|sort of|kind of|right\?|okay so|so yeah)\b/gi;

/**
 * Derives a 0-100 real-time confidence score from the live transcription stream.
 * Scoring heuristics:
 *  - Filler word density (−3 pts each, up to −40)
 *  - Short answers (< 15 words) are penalized slightly
 *  - Baseline is 75; higher means fewer filler words and longer responses
 */
export function useConfidenceScore(): { score: number; label: string; color: string } {
  const transcriptions = useTranscriptions();

  const score = useMemo(() => {
    if (transcriptions.length === 0) return 75;

    // Look at the last 5 transcription chunks for recency
    const recent = transcriptions.slice(-5);
    const fullText = recent.map((t) => t.text).join(' ');
    const words = fullText.trim().split(/\s+/).filter(Boolean);
    const wordCount = words.length;

    if (wordCount === 0) return 75;

    const fillerMatches = fullText.match(FILLER_WORDS) ?? [];
    const fillerPenalty = Math.min(fillerMatches.length * 3, 40);

    // Reward longer, more complete answers
    const lengthBonus = Math.min(Math.floor(wordCount / 10) * 2, 20);

    const raw = 75 - fillerPenalty + lengthBonus;
    return Math.max(10, Math.min(100, raw));
  }, [transcriptions]);

  const label = score >= 75 ? 'High' : score >= 50 ? 'Medium' : 'Low';
  const color =
    score >= 75
      ? 'text-emerald-600'
      : score >= 50
        ? 'text-amber-500'
        : 'text-red-500';

  return { score, label, color };
}

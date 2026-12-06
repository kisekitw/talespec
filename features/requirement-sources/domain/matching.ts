/**
 * The demo facilitator's guess at which sentence a passage supports: the
 * sentence that shares the most character pairs with it. It is only a
 * suggestion; nothing is linked until the expert accepts it.
 */

const IGNORED = /[\s\p{P}\p{S}]/gu;

function pairs(text: string): Set<string> {
  const chars = [...text.toLowerCase().replace(IGNORED, "")];
  const result = new Set<string>();
  for (let index = 0; index < chars.length - 1; index += 1) result.add(chars[index]! + chars[index + 1]!);
  return result;
}

/** Share of the smaller text's character pairs that the other text also has (0–1). */
export function overlap(a: string, b: string): number {
  const left = pairs(a);
  const right = pairs(b);
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const pair of left) if (right.has(pair)) shared += 1;
  return shared / Math.min(left.size, right.size);
}

export const SUGGESTION_THRESHOLD = 0.3;

export type SentenceCandidate = { id: string; text: string };

/** The best-matching sentence above the threshold; ties go to the earlier sentence. */
export function suggestSentence(passageText: string, sentences: SentenceCandidate[]): { sentenceId: string; score: number } | null {
  let best: { sentenceId: string; score: number } | null = null;
  for (const sentence of sentences) {
    const score = overlap(passageText, sentence.text);
    if (score >= SUGGESTION_THRESHOLD && (!best || score > best.score)) best = { sentenceId: sentence.id, score };
  }
  return best;
}

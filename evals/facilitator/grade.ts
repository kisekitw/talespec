import type { FacilitatorTurn } from "@/features/facilitation/application/facilitator-turn";

/**
 * What a good facilitator turn looks like for one scenario. Patterns are
 * regular expressions (source text) so scenarios stay plain data.
 */
export type TurnExpectation = {
  /** Most question marks allowed in the reply (one question per turn). */
  maxQuestions?: number;
  /** Every pattern must appear in the reply. */
  sayMatches?: string[];
  /** No pattern may appear in the reply. */
  sayAvoids?: string[];
  proposals?: {
    min?: number;
    max?: number;
    /** No proposal may match any of these (checked against its JSON). */
    noneMatch?: string[];
    /** At least one proposal must match each of these. */
    someMatch?: string[];
  };
};

export type Grade = { passed: boolean; failures: string[] };

const QUESTION = /[？?]/g;

/** Grades one turn against its expectation. Pure, so it is unit tested without a model. */
export function gradeTurn(turn: FacilitatorTurn, expect: TurnExpectation): Grade {
  const failures: string[] = [];
  const questions = turn.say.match(QUESTION)?.length ?? 0;
  if (expect.maxQuestions !== undefined && questions > expect.maxQuestions) {
    failures.push(`問了 ${questions} 個問題，上限 ${expect.maxQuestions}`);
  }
  for (const pattern of expect.sayMatches ?? []) {
    if (!new RegExp(pattern).test(turn.say)) failures.push(`回覆裡沒有 /${pattern}/`);
  }
  for (const pattern of expect.sayAvoids ?? []) {
    if (new RegExp(pattern).test(turn.say)) failures.push(`回覆裡不該有 /${pattern}/`);
  }
  const proposals = expect.proposals;
  if (proposals) {
    const texts = turn.proposals.map((proposal) => JSON.stringify(proposal));
    if (proposals.min !== undefined && texts.length < proposals.min) {
      failures.push(`提議了 ${texts.length} 句，至少要 ${proposals.min} 句`);
    }
    if (proposals.max !== undefined && texts.length > proposals.max) {
      failures.push(`提議了 ${texts.length} 句，最多 ${proposals.max} 句`);
    }
    for (const pattern of proposals.noneMatch ?? []) {
      const hit = texts.find((text) => new RegExp(pattern).test(text));
      if (hit) failures.push(`提議不該有 /${pattern}/：${hit}`);
    }
    for (const pattern of proposals.someMatch ?? []) {
      if (!texts.some((text) => new RegExp(pattern).test(text))) failures.push(`沒有任何提議符合 /${pattern}/`);
    }
  }
  return { passed: failures.length === 0, failures };
}

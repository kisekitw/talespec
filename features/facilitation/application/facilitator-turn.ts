import type { FacilitationPhase } from "@/features/facilitation/domain/phase";
import type { ProposedSentence } from "@/features/facilitation/domain/proposal";
import { buildInstructions, type Skill } from "@/features/facilitation/domain/skill";

export type FacilitatorTurnInput = {
  workshopTitle: string;
  storyTitle: string;
  sentences: string[];
  phase: FacilitationPhase;
  messages: { role: "user" | "assistant"; text: string }[];
  /** Requirement passages the provider uploaded: clues to ask about, never facts to draw. */
  sources?: { id: string; label: string; text: string }[];
};

export type FacilitatorTurn = { say: string; proposals: ProposedSentence[] };

/** Where the facilitator's method comes from (`.github/skills` in production). */
export interface SkillSource {
  load(): Promise<Skill[]>;
}

/** A model that runs one facilitator turn under the given instructions. */
export interface FacilitatorModel {
  reply(instructions: string, input: FacilitatorTurnInput): Promise<FacilitatorTurn>;
}

/**
 * One live facilitator turn: the skills covering the current phase become the
 * model's instructions. Throws SkillFormatError or NoSkillForPhaseError when
 * the skills cannot guide this phase, so the caller can tell that apart from a
 * model failure.
 */
export async function runFacilitatorTurn(
  deps: { skills: SkillSource; model: FacilitatorModel },
  input: FacilitatorTurnInput,
): Promise<FacilitatorTurn> {
  const instructions = buildInstructions(await deps.skills.load(), input.phase);
  return deps.model.reply(instructions, input);
}

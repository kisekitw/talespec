import { nextPhase, type FacilitationPhase } from "@/features/facilitation/domain/phase";
import { proposalProblems, type ProposedSentence } from "@/features/facilitation/domain/proposal";
import { buildInstructions, readSkillFile, type Skill, type SkillFileRead } from "@/features/facilitation/domain/skill";

export type FacilitatorTurnInput = {
  workshopTitle: string;
  storyTitle: string;
  sentences: string[];
  phase: FacilitationPhase;
  messages: { role: "user" | "assistant"; text: string }[];
  /** Requirement passages the provider uploaded: clues to ask about, never facts to draw. */
  sources?: { id: string; label: string; text: string }[];
};

export type FacilitatorTurn = {
  say: string;
  proposals: ProposedSentence[];
  /**
   * The facilitator offers to move to this phase. Only an offer: the screen
   * changes the phase when the expert accepts it.
   */
  advance?: FacilitationPhase;
};

/** Where the facilitator's method comes from (`.github/skills` in production). */
export interface SkillSource {
  load(): Promise<Skill[]>;
}

/**
 * What the model works from in one turn: the instructions (skill overviews and
 * file index) and a way to open an indexed skill file on demand.
 */
export type FacilitatorBrief = {
  instructions: string;
  readSkillFile(skill: string, path: string): SkillFileRead;
};

/** A model that runs one facilitator turn under the given brief. */
export interface FacilitatorModel {
  reply(brief: FacilitatorBrief, input: FacilitatorTurnInput): Promise<FacilitatorTurn>;
}

/**
 * One live facilitator turn: the skills covering the current phase become the
 * model's instructions, their bundled files are readable on demand, and only
 * proposals that pass the sentence grammar are returned. Throws SkillFormatError or NoSkillForPhaseError when
 * the skills cannot guide this phase, so the caller can tell that apart from a
 * model failure.
 */
export async function runFacilitatorTurn(
  deps: { skills: SkillSource; model: FacilitatorModel },
  input: FacilitatorTurnInput,
): Promise<FacilitatorTurn> {
  const skills = await deps.skills.load();
  const brief: FacilitatorBrief = {
    instructions: buildInstructions(skills, input.phase),
    readSkillFile: (skill, path) => readSkillFile(skills, input.phase, skill, path),
  };
  const turn = await deps.model.reply(brief, input);
  // Whatever the model adapter did, nothing that breaks a sentence rule leaves the server,
  // and the only phase that can be offered is the next one.
  const next = nextPhase(input.phase);
  return {
    say: turn.say,
    proposals: turn.proposals.filter((proposal) => proposalProblems(proposal).length === 0),
    ...(turn.advance && turn.advance === next ? { advance: next } : {}),
  };
}

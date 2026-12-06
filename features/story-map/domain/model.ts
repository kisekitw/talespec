import type { DecisionTag } from "@/shared/kernel/decision-tag";

/** Story map: backbone activities left to right, user stories under the step they refine, release slices top to bottom. */

export type UserStory = {
  id: string;
  title: string;
  /** As a … I want … so that … */
  text: string;
  sourceSentenceIds: string[];
  emCandidate?: boolean;
  /** Lower means thinner. Slice 1 picks the lowest (SL4 tie-break). */
  thinRank: number;
  priority: number;
  tag?: DecisionTag;
};

export type MapStep = {
  id: string;
  title: string;
  sourceSentenceIds: string[];
  /** When false, the activity stays with people and is not a system requirement. */
  systemSupported: boolean;
  stories: UserStory[];
};

export type Backbone = {
  id: string;
  title: string;
  /** Why these sentences share a column, including R7 merges. */
  note?: string;
  steps: MapStep[];
};

export type StoryMap = {
  persona: string;
  goal: string;
  sourceStoryIds: string[];
  status: "confirmed" | "awaiting-confirmation";
  statusNote: string;
  backbones: Backbone[];
  /** Human activities shown beside the map, not as backbone columns. */
  keptWithPeople: { sentenceId: string; reason: string }[];
  openQuestions: { tag: DecisionTag; text: string }[];
  /** Slice goals, inferred and never blank. Index 0 is the walking skeleton. */
  sliceGoals: string[];
};

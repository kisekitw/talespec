import type { DecisionTag } from "@/shared/kernel/decision-tag";

/** Domain model for a Domain Storytelling workshop.
 *  The sentence is the source of truth. Diagrams, maps, and scenarios are derived.
 *  Sentence ids follow the book: `A6-2` is Alphorn 6, sentence 2.
 */

export type Granularity = "coarse" | "medium" | "fine";

export type PointInTime = "AS-IS" | "TO-BE";

export type Purity = "PURE" | "DIGITALIZED";

export type GoalLevel = "cloud" | "kite" | "sea" | "fish" | "clam";

export type IconName =
  | "person"
  | "system"
  | "speech"
  | "document"
  | "ticket"
  | "seat"
  | "film"
  | "grid"
  | "money"
  | "car"
  | "calendar"
  | "chart"
  | "info"
  | "snacks"
  | "catalog"
  | "shield"
  | "vote";

export type Scope = {
  granularity: Granularity;
  /** Short token used in the diagram title, e.g. FINE. */
  granularityLabel: "COARSE" | "MEDIUM" | "FINE";
  pointInTime: PointInTime;
  purity: Purity;
  goalLevel: GoalLevel;
};

export type Actor = {
  id: string;
  name: string;
  nameEn: string;
  kind: "person" | "system";
  icon: IconName;
};

/** One appearance of a work object. The same name may occur many times (G3). */
export type ObjectUse = {
  id: string;
  name: string;
  nameEn: string;
  icon: IconName;
};

export type ObjectLink = {
  objectId: string;
  preposition: string;
  prepositionEn: string;
};

export type Sentence = {
  id: string;
  storyId: string;
  number: number;
  actorId: string;
  verb: string;
  verbEn: string;
  objectId: string;
  links: ObjectLink[];
  receiverId?: string;
  /** Preposition only on the arrow to the receiver. No sequence number. */
  receiverPrep?: string;
  receiverPrepEn?: string;
  /** Spoken Traditional Chinese, for retelling to a domain expert. */
  natural: string;
  annotation?: string;
  annotationTag?: DecisionTag;
  emCandidate?: boolean;
  /** Highlight: this sentence differs from the reference story (G12). */
  differs?: boolean;
  /** Parallel activities may share a number. Unused in the seeded stories. */
  parallel?: boolean;
  /** Requirement-source passages the expert confirmed this sentence comes from. */
  sourcePassageIds?: string[];
};

export type StoryGroup = {
  id: string;
  label: string;
  sentenceIds: string[];
};

export type DomainStory = {
  id: string;
  /** Book name, e.g. "Metropolis 2" or "Alphorn 6". */
  code: string;
  title: string;
  titleEn: string;
  scenario: string;
  scope: Scope;
  /** Whole-story annotation: when and where (G7). */
  setting: string;
  actors: Actor[];
  objects: ObjectUse[];
  sentences: Sentence[];
  groups?: StoryGroup[];
  referenceStoryId?: string;
  /** Required when colour carries meaning (G12). */
  colorLegend?: string;
};

/** A coarse actor may become several roles in the finer story. */
export type ActorSplit = {
  parentActorId: string;
  childActorIds: string[];
};

/** One or more coarse sentences are refined by a finer story. Variants share the same parent sentences. */
export type RefinementLink = {
  parentStoryId: string;
  parentSentenceIds: string[];
  childStoryId: string;
  actorSplits: ActorSplit[];
};

export type GrammarSeverity = "ok" | "gentle" | "attention";

export type GrammarNote = {
  rule: string;
  severity: GrammarSeverity;
  sentenceId?: string;
  message: string;
};

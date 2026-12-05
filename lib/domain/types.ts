/** Domain model for a Domain Storytelling workshop.
 *  The sentence is the source of truth. Diagrams, maps, and scenarios are derived.
 *  Sentence ids follow the book: `A6-2` is Alphorn 6, sentence 2.
 */

export type Granularity = "coarse" | "medium" | "fine";
export type PointInTime = "AS-IS" | "TO-BE";
export type Purity = "PURE" | "DIGITALIZED";
export type GoalLevel = "cloud" | "kite" | "sea" | "fish" | "clam";
export type DecisionTag = "AGENT" | "USER" | "OPEN";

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

export type ExampleCard = {
  id: string;
  /** The blue rule this green note sits under. */
  ruleId: string;
  title: string;
  prose: string;
  headers?: string[];
  row?: string[];
  given: string[];
  when: string;
  /** Empty when the example challenges a rule and the outcome is still open. */
  then: string[];
  concrete?: {
    car: string;
    price: number;
    currency: string;
    termMonths: number;
    interestPercent: number;
    installment: number;
  };
  agreed?: boolean;
  /** Host proposal, visually distinct until a person accepts or rejects it. */
  proposed?: boolean;
};

export type EmRule = { id: string; text: string; proposed?: boolean };
export type EmQuestion = { id: string; text: string; tag: DecisionTag; proposed?: boolean };

export type ExampleMap = {
  id: string;
  userStoryId: string;
  sentenceIds: string[];
  /** Yellow card. */
  story: string;
  storyDetail: string;
  rules: EmRule[];
  examples: ExampleCard[];
  questions: EmQuestion[];
};

export type Scenario = {
  id: string;
  title: string;
  titleEn: string;
  sentenceIds: string[];
  userStoryId?: string;
  exampleId?: string;
  ruleIds: string[];
  prose: string;
  headers?: string[];
  rows?: string[][];
  given: string[];
  when: string;
  then: string[];
  givenEn?: string[];
  whenEn?: string;
  thenEn?: string[];
  concrete?: ExampleCard["concrete"];
  /** From a decision-point Example Mapping session, or straight from the sentences. */
  origin: "example-mapping" | "sentence";
};

export type ChatMessage = {
  id: string;
  role: "moderator" | "expert";
  text: string;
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

export type Workshop = {
  id: string;
  title: string;
  titleEn: string;
  blurb: string;
  persona: string;
  goal: string;
  focusStoryId: string;
  stories: DomainStory[];
  map: StoryMap;
  exampleMaps: ExampleMap[];
  scenarios: Scenario[];
  refinements: RefinementLink[];
  /** Transcript of the finished demo session. */
  transcript: ChatMessage[];
};

export type GrammarSeverity = "ok" | "gentle" | "attention";

export type GrammarNote = {
  rule: string;
  severity: GrammarSeverity;
  sentenceId?: string;
  message: string;
};

import type { ExampleCard } from "@/features/example-mapping/domain/model";

/** A concrete scenario, derived from an example or straight from sentences, tracing back to them. */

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

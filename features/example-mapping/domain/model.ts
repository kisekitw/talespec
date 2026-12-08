import type { DecisionTag } from "@/shared/kernel/decision-tag";

/** Example mapping board for one user story: yellow story, blue rules, green examples, red questions. */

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
  /** What the expert decided about the facilitator's split proposal, and at how many kept rules. */
  splitDecision?: { choice: "asked" | "declined"; atRules: number };
};

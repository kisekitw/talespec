/**
 * Requirement sources: material the requirement provider already has (notes,
 * slide decks) that the facilitator reads before and during the workshop.
 * A source is split into passages, the smallest unit a sentence can trace to.
 */

export type SourceKind = "markdown" | "slides";

/** Where a passage sits in its file, so a reader can find it again. */
export type PassageLocator =
  | { kind: "markdown"; headingPath: string[]; line: number }
  | { kind: "slide"; slide: number; hidden?: boolean; notes?: boolean };

export type SourcePassage = {
  id: string;
  sourceId: string;
  locator: PassageLocator;
  text: string;
  /** The expert said this passage does not describe the domain story. */
  dismissed?: boolean;
};

export type RequirementSource = {
  id: string;
  /** File name as uploaded, e.g. "租車需求.md". */
  name: string;
  kind: SourceKind;
  /** ISO time of the upload. */
  importedAt: string;
  passages: SourcePassage[];
  /** Set when the file had more passages than a source may hold; only the first ones were kept. */
  truncatedFrom?: number;
};

/** Limits that keep a workshop small enough to live in the browser. */
export const SOURCE_LIMITS = {
  /** Longer passages are split at sentence ends, never cut. */
  maxFileBytes: 5 * 1024 * 1024,
  maxPassagesPerSource: 300,
  maxPassageChars: 2000,
  maxTotalChars: 200_000,
} as const;

/** What the live facilitator may receive; the API route enforces the same numbers. */
export const FACILITATOR_CONTEXT_LIMITS = {
  maxPassages: 60,
  maxLabelChars: 400,
  maxTextChars: 2000,
  budgetChars: 6000,
} as const;

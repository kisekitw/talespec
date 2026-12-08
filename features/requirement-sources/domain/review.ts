import type { Sentence } from "@/features/domain-story/domain/model";
import { suggestSentence } from "@/features/requirement-sources/domain/matching";
import { FACILITATOR_CONTEXT_LIMITS, type RequirementSource, type SourcePassage } from "@/features/requirement-sources/domain/model";
import { passageLabel } from "@/features/requirement-sources/domain/passages";
import type { Workshop } from "@/features/workshop/domain/workshop";

export type PassageReview = {
  source: RequirementSource;
  passage: SourcePassage;
  label: string;
  /** Sentences the expert linked to this passage. */
  linkedSentenceIds: string[];
  status: "linked" | "dismissed" | "open";
  /** The facilitator's guess for an open passage, if any. */
  suggestion: { sentenceId: string; score: number } | null;
};

export function sourcesOf(workshop: Workshop): RequirementSource[] {
  return workshop.sources ?? [];
}

function allSentences(workshop: Workshop): Sentence[] {
  return workshop.stories.flatMap((story) => story.sentences);
}

function mapSentences(workshop: Workshop, update: (sentence: Sentence) => Sentence): Workshop {
  return {
    ...workshop,
    stories: workshop.stories.map((story) => ({ ...story, sentences: story.sentences.map(update) })),
  };
}

function withoutDismissal(passage: SourcePassage): SourcePassage {
  const restored = { ...passage };
  delete restored.dismissed;
  return restored;
}

function mapPassage(workshop: Workshop, passageId: string, update: (passage: SourcePassage) => SourcePassage): Workshop {
  return {
    ...workshop,
    sources: sourcesOf(workshop).map((source) => ({
      ...source,
      passages: source.passages.map((passage) => (passage.id === passageId ? update(passage) : passage)),
    })),
  };
}

export function findPassage(workshop: Workshop, passageId: string): { source: RequirementSource; passage: SourcePassage } | null {
  for (const source of sourcesOf(workshop)) {
    const passage = source.passages.find((item) => item.id === passageId);
    if (passage) return { source, passage };
  }
  return null;
}

/** Sentence ids linked to each passage, built in one pass over the sentences. */
function linksByPassage(workshop: Workshop): Map<string, string[]> {
  const links = new Map<string, string[]>();
  for (const sentence of allSentences(workshop)) {
    for (const passageId of sentence.sourcePassageIds ?? []) links.set(passageId, [...(links.get(passageId) ?? []), sentence.id]);
  }
  return links;
}

function statusOf(passage: SourcePassage, linked: string[] | undefined): PassageReview["status"] {
  return linked?.length ? "linked" : passage.dismissed ? "dismissed" : "open";
}

/** How many passages are linked, set aside, or still open; cheap, with no suggestions computed. */
export function passageStatusCounts(workshop: Workshop): Record<PassageReview["status"], number> {
  const links = linksByPassage(workshop);
  const counts = { linked: 0, dismissed: 0, open: 0 };
  for (const source of sourcesOf(workshop)) for (const passage of source.passages) counts[statusOf(passage, links.get(passage.id))] += 1;
  return counts;
}

/** Every passage with what the expert decided about it, and the facilitator's guess where nothing is decided. */
export function reviewPassages(workshop: Workshop): PassageReview[] {
  const links = linksByPassage(workshop);
  const candidates = allSentences(workshop).map((sentence) => ({ id: sentence.id, text: sentence.natural }));
  return sourcesOf(workshop).flatMap((source) =>
    source.passages.map((passage) => {
      const linkedSentenceIds = links.get(passage.id) ?? [];
      const status = statusOf(passage, linkedSentenceIds);
      return {
        source,
        passage,
        label: passageLabel(source, passage),
        linkedSentenceIds,
        status,
        suggestion: status === "open" ? suggestSentence(passage.text, candidates) : null,
      };
    }),
  );
}

export function addSource(workshop: Workshop, source: RequirementSource): Workshop {
  return { ...workshop, sources: [...sourcesOf(workshop), source] };
}

/** Removes a source and every link to its passages. */
export function removeSource(workshop: Workshop, sourceId: string): Workshop {
  const source = sourcesOf(workshop).find((item) => item.id === sourceId);
  if (!source) return workshop;
  const gone = new Set(source.passages.map((passage) => passage.id));
  const unlinked = mapSentences(workshop, (sentence) =>
    sentence.sourcePassageIds?.some((id) => gone.has(id))
      ? { ...sentence, sourcePassageIds: sentence.sourcePassageIds.filter((id) => !gone.has(id)) }
      : sentence,
  );
  return { ...unlinked, sources: sourcesOf(unlinked).filter((item) => item.id !== sourceId) };
}

/** The expert confirms that `sentenceId` comes from `passageId`. Unknown ids leave the workshop unchanged. */
export function linkPassage(workshop: Workshop, passageId: string, sentenceId: string): Workshop {
  if (!findPassage(workshop, passageId) || !allSentences(workshop).some((sentence) => sentence.id === sentenceId)) {
    return workshop;
  }
  const linked = mapSentences(workshop, (sentence) =>
    sentence.id === sentenceId && !sentence.sourcePassageIds?.includes(passageId)
      ? { ...sentence, sourcePassageIds: [...(sentence.sourcePassageIds ?? []), passageId] }
      : sentence,
  );
  return mapPassage(linked, passageId, withoutDismissal);
}

export function unlinkPassage(workshop: Workshop, passageId: string, sentenceId: string): Workshop {
  return mapSentences(workshop, (sentence) =>
    sentence.id === sentenceId && sentence.sourcePassageIds?.includes(passageId)
      ? { ...sentence, sourcePassageIds: sentence.sourcePassageIds.filter((id) => id !== passageId) }
      : sentence,
  );
}

/** The expert says this passage is not part of the story. Existing links are kept. */
export function dismissPassage(workshop: Workshop, passageId: string): Workshop {
  return mapPassage(workshop, passageId, (passage) => ({ ...passage, dismissed: true }));
}

export function restorePassage(workshop: Workshop, passageId: string): Workshop {
  return mapPassage(workshop, passageId, withoutDismissal);
}

/** Passages behind a set of sentences, labelled, in source order. */
export function passagesBehind(workshop: Workshop, sentenceIds: string[]): { id: string; label: string; text: string }[] {
  const wanted = new Set(
    allSentences(workshop)
      .filter((sentence) => sentenceIds.includes(sentence.id))
      .flatMap((sentence) => sentence.sourcePassageIds ?? []),
  );
  return sourcesOf(workshop).flatMap((source) =>
    source.passages
      .filter((passage) => wanted.has(passage.id))
      .map((passage) => ({ id: passage.id, label: passageLabel(source, passage), text: passage.text })),
  );
}

/**
 * Passages the live facilitator may read: open ones first, then linked ones,
 * within FACILITATOR_CONTEXT_LIMITS (the same limits the API route enforces).
 * A passage too big for the remaining budget is skipped, not the rest.
 */
export function facilitatorContext(
  workshop: Workshop,
  limits: { maxPassages: number; maxLabelChars: number; maxTextChars: number; budgetChars: number } = FACILITATOR_CONTEXT_LIMITS,
): { id: string; label: string; text: string }[] {
  const reviews = reviewPassages(workshop).filter((review) => review.status !== "dismissed");
  const ordered = [...reviews.filter((review) => review.status === "open"), ...reviews.filter((review) => review.status === "linked")];
  const picked: { id: string; label: string; text: string }[] = [];
  let used = 0;
  for (const review of ordered) {
    if (picked.length >= limits.maxPassages) break;
    const label = review.label.slice(0, limits.maxLabelChars);
    const text = review.passage.text.slice(0, limits.maxTextChars);
    if (used + label.length + text.length > limits.budgetChars) continue;
    picked.push({ id: review.passage.id, label, text });
    used += label.length + text.length;
  }
  return picked;
}

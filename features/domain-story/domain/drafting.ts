import { hardGrammarNotes, reviewGrammar } from "@/features/domain-story/domain/grammar";
import type { DomainStory, IconName } from "@/features/domain-story/domain/model";

/**
 * A sentence described in the expert's words, before it has ids: who does
 * what with which work object. The facilitator's proposals have this shape.
 */
export type SentenceDraft = {
  actorName: string;
  verb: string;
  objectName: string;
  natural: string;
  annotation?: string;
  emCandidate?: boolean;
};

/**
 * Adds a drafted sentence to the end of the story. A draft that would break the
 * domain-story grammar is dropped and the story is returned unchanged.
 */
export function appendDraftSentence(story: DomainStory, draft: SentenceDraft): DomainStory {
  const number = (story.sentences.at(-1)?.number ?? 0) + 1;
  const existing = story.actors.find((actor) => actor.name === draft.actorName);
  const actor = existing ?? {
    id: `${story.id}-live-actor-${number}`,
    name: draft.actorName,
    nameEn: draft.actorName,
    kind: "person" as const,
    icon: "person" as IconName,
  };
  const objectId = `${story.id}-live-object-${number}`;
  const sentence = {
    id: `${story.id}-${number}`,
    storyId: story.id,
    number,
    actorId: actor.id,
    verb: draft.verb,
    verbEn: draft.verb,
    objectId,
    links: [],
    natural: draft.natural,
    annotation: draft.annotation,
    annotationTag: draft.annotation ? ("AGENT" as const) : undefined,
    emCandidate: Boolean(draft.emCandidate),
  };
  const next: DomainStory = {
    ...story,
    actors: existing ? story.actors : [...story.actors, actor],
    objects: [...story.objects, { id: objectId, name: draft.objectName, nameEn: draft.objectName, icon: "document" }],
    sentences: [...story.sentences, sentence],
  };
  if (hardGrammarNotes(reviewGrammar(next)).length) return story;
  return next;
}

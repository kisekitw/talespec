import {
  actorGrammarNotes,
  hardGrammarNotes,
  reviewGrammar,
  sentenceGrammarNotes,
} from "@/features/domain-story/domain/grammar";
import type { GrammarNote } from "@/features/domain-story/domain/model";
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
  /** Who the work object is handed to, if anyone (sentence pattern 3 in ch. 2). */
  receiverName?: string;
  /** The word on the arrow to the receiver, e.g. 給 or 向. Defaults to 給. */
  receiverPrep?: string;
};

function findOrAddActor(story: DomainStory, name: string, id: string): { story: DomainStory; actorId: string } {
  const existing = story.actors.find((actor) => actor.name === name);
  if (existing) return { story, actorId: existing.id };
  const actor = { id, name, nameEn: name, kind: "person" as const, icon: "person" as IconName };
  return { story: { ...story, actors: [...story.actors, actor] }, actorId: actor.id };
}

const noteKey = (note: GrammarNote) => `${note.rule}|${note.sentenceId ?? ""}|${note.message}`;

type DraftIds = {
  sentenceId: string;
  objectId: string;
  actorId: string;
  receiverId: string;
};

/** Adds one draft, or returns null when that draft would create a new hard grammar problem. */
function addDraft(story: DomainStory, draft: SentenceDraft, number: number, ids: DraftIds): DomainStory | null {
  const withActor = findOrAddActor(story, draft.actorName, ids.actorId);
  const receiverName = draft.receiverName?.trim();
  const withReceiver = receiverName
    ? findOrAddActor(withActor.story, receiverName, ids.receiverId)
    : { story: withActor.story, actorId: undefined };
  const sentence = {
    id: ids.sentenceId,
    storyId: story.id,
    number,
    actorId: withActor.actorId,
    verb: draft.verb,
    verbEn: draft.verb,
    objectId: ids.objectId,
    links: [],
    ...(withReceiver.actorId
      ? { receiverId: withReceiver.actorId, receiverPrep: draft.receiverPrep?.trim() || "給" }
      : {}),
    natural: draft.natural,
    annotation: draft.annotation,
    annotationTag: draft.annotation ? ("AGENT" as const) : undefined,
    emCandidate: Boolean(draft.emCandidate),
  };
  const base = withReceiver.story;
  const next: DomainStory = {
    ...base,
    objects: [...base.objects, { id: ids.objectId, name: draft.objectName, nameEn: draft.objectName, icon: "document" }],
    sentences: [...base.sentences, sentence],
  };
  const before = new Set(hardGrammarNotes(reviewGrammar(story)).map(noteKey));
  if (hardGrammarNotes(reviewGrammar(next)).some((note) => !before.has(noteKey(note)))) return null;
  return next;
}

/**
 * Adds a drafted sentence to the end of the story. A draft that would add a
 * blocking grammar problem is dropped and the story is returned unchanged.
 * Problems the story already had (a missing title, say) are not the draft's
 * and do not stop it.
 */
export function appendDraftSentence(story: DomainStory, draft: SentenceDraft): DomainStory {
  const number = (story.sentences.at(-1)?.number ?? 0) + 1;
  return (
    addDraft(story, draft, number, {
      sentenceId: `${story.id}-${number}`,
      objectId: `${story.id}-live-object-${number}`,
      actorId: `${story.id}-live-actor-${number}`,
      receiverId: `${story.id}-live-receiver-${number}`,
    }) ?? story
  );
}

/** Sentence id for a proposal the expert has accepted. It does not change when the display number does. */
export function acceptedSentenceId(storyId: string, proposalId: string): string {
  return `${storyId}-p-${proposalId}`;
}

/**
 * Rebuilds the accepted drafts in the given order. Ids stay tied to proposalId.
 * A draft that would add a hard grammar problem is left out. Sentences that
 * were not accepted this way stay where they are.
 */
export function placeAcceptedDrafts(
  story: DomainStory,
  accepted: readonly { proposalId: string; draft: SentenceDraft }[],
): DomainStory {
  const prefix = `${story.id}-p-`;
  const kept = story.sentences.filter((sentence) => !sentence.id.startsWith(prefix));
  const keptActors = new Set(kept.flatMap((sentence) => [sentence.actorId, sentence.receiverId].filter((id) => id !== undefined)));
  const remembered = new Map(story.actors.map((actor) => [actor.name, actor.id]));
  let next: DomainStory = {
    ...story,
    sentences: kept,
    objects: story.objects.filter((object) => !object.id.startsWith(prefix)),
    actors: story.actors.filter((actor) => keptActors.has(actor.id) || !actor.id.startsWith(prefix)),
  };
  let number = kept.at(-1)?.number ?? 0;
  for (const item of accepted) {
    number += 1;
    const receiverName = item.draft.receiverName?.trim();
    const added = addDraft(next, item.draft, number, {
      sentenceId: acceptedSentenceId(story.id, item.proposalId),
      objectId: `${story.id}-p-${item.proposalId}-object`,
      actorId: remembered.get(item.draft.actorName) ?? `${story.id}-p-${item.proposalId}-actor`,
      receiverId: receiverName ? (remembered.get(receiverName) ?? `${story.id}-p-${item.proposalId}-receiver`) : "",
    });
    if (!added) {
      number -= 1;
      continue;
    }
    next = added;
  }
  return next;
}

/**
 * The grammar rules a draft can break on its own (G1, G4, G5, G8), checked
 * before it is drawn. Rules that need the whole story (numbering, plot holes,
 * title) are checked when the draft joins the story.
 */
export function reviewDraft(draft: SentenceDraft): GrammarNote[] {
  const receiver = draft.receiverName?.trim();
  return [
    ...actorGrammarNotes({ name: draft.actorName, nameEn: draft.actorName }),
    ...(receiver ? actorGrammarNotes({ name: receiver, nameEn: receiver }) : []),
    ...sentenceGrammarNotes(
      { id: "draft", actorId: draft.actorName.trim(), verb: draft.verb, objectId: draft.objectName.trim(), natural: draft.natural },
      { name: draft.objectName },
    ),
  ];
}

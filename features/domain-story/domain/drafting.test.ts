import { describe, expect, it } from "vitest";
import { getWorkshop } from "@/features/workshop/domain/catalog";
import { appendDraftSentence, type SentenceDraft } from "./drafting";

const story = getWorkshop("metropolis")!.stories[0]!;
const proposal: SentenceDraft = { actorName: "收銀員", verb: "交給", objectName: "電影票", natural: "收銀員把電影票交給觀眾。" };

describe("appendDraftSentence", () => {
  it("adds the sentence as the next number, reusing a known actor", () => {
    const next = appendDraftSentence(story, proposal);
    expect(next.sentences).toHaveLength(story.sentences.length + 1);
    const added = next.sentences.at(-1)!;
    expect(added.number).toBe((story.sentences.at(-1)?.number ?? 0) + 1);
    expect(added.natural).toBe("收銀員把電影票交給觀眾。");
    expect(next.objects.at(-1)?.name).toBe("電影票");
    const known = story.actors.find((actor) => actor.name === "收銀員");
    if (known) {
      expect(added.actorId).toBe(known.id);
      expect(next.actors).toHaveLength(story.actors.length);
    }
  });

  it("adds a new role when the actor is new", () => {
    const next = appendDraftSentence(story, { ...proposal, actorName: "放映師" });
    expect(next.actors.at(-1)?.name).toBe("放映師");
    expect(next.sentences.at(-1)?.actorId).toBe(next.actors.at(-1)?.id);
  });

  it("marks an annotation as the agent's and keeps the example-mapping flag", () => {
    const added = appendDraftSentence(story, { ...proposal, annotation: "學生票要看證件", emCandidate: true }).sentences.at(-1)!;
    expect(added.annotationTag).toBe("AGENT");
    expect(added.emCandidate).toBe(true);
  });

  it("drops a proposal that breaks the grammar and leaves the story unchanged", () => {
    expect(appendDraftSentence(story, { ...proposal, verb: "" })).toBe(story);
    expect(appendDraftSentence(story, { ...proposal, verb: "如果有票就賣" })).toBe(story);
  });
});

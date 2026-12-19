import { describe, expect, it } from "vitest";
import { getWorkshop } from "@/features/workshop/domain/catalog";
import { appendDraftSentence, reviewDraft, type SentenceDraft } from "./drafting";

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

describe("reviewDraft", () => {
  const ok: SentenceDraft = { actorName: "業務員", verb: "算出", objectName: "月付", natural: "業務員算出月付。" };
  const rules = (draft: SentenceDraft) => reviewDraft(draft).map((note) => note.rule);

  it("passes a sentence with a role, a verb and a work object", () => {
    expect(reviewDraft(ok)).toEqual([]);
  });

  it("flags each rule one sentence can break on its own", () => {
    expect(rules({ ...ok, actorName: "Anna" })).toEqual(["G1"]);
    expect(rules({ ...ok, verb: "算出月付" })).toEqual(["G4"]);
    expect(rules({ ...ok, verb: "如果核准就算出" })).toEqual(["G5"]);
    expect(rules({ ...ok, objectName: "  " })).toEqual(["G5"]);
    expect(rules({ ...ok, verb: " " })).toEqual(["G5"]);
    expect(rules({ ...ok, natural: "業務員點擊計算按鈕。" })).toEqual(["G8"]);
  });

  it("agrees with the whole-story check on what stops a sentence from being drawn", () => {
    const story = getWorkshop("metropolis")!.stories[0]!;
    const conditional = { ...ok, verb: "如果核准就算出" };
    expect(reviewDraft(conditional).some((note) => note.severity === "attention")).toBe(true);
    expect(appendDraftSentence(story, conditional)).toBe(story);
  });
});

describe("appendDraftSentence with a receiver and an imperfect story", () => {
  it("hands the work object to the receiver, reusing a known role or adding one", () => {
    const next = appendDraftSentence(story, { ...proposal, receiverName: "觀眾" });
    const added = next.sentences.at(-1)!;
    const receiver = next.actors.find((actor) => actor.id === added.receiverId);
    expect(receiver?.name).toBe("觀眾");
    expect(added.receiverPrep).toBe("給");
    const fresh = appendDraftSentence(story, { ...proposal, receiverName: "帶位員", receiverPrep: "向" });
    expect(fresh.actors.at(-1)?.name).toBe("帶位員");
    expect(fresh.sentences.at(-1)?.receiverPrep).toBe("向");
  });

  it("still adds a good sentence when the story already has a blocking problem of its own", () => {
    const untitled = { ...story, code: "" };
    const next = appendDraftSentence(untitled, proposal);
    expect(next.sentences).toHaveLength(untitled.sentences.length + 1);
    expect(appendDraftSentence(untitled, { ...proposal, verb: "如果有票就賣" })).toBe(untitled);
  });
});

describe("reviewDraft on the spoken sentence and the receiver", () => {
  const ok: SentenceDraft = { actorName: "業務員", verb: "交給", objectName: "合約", natural: "業務員把合約交給客戶。" };
  it("refuses 如果 in the sentence read to the expert, and a person as receiver", () => {
    expect(reviewDraft({ ...ok, natural: "如果客戶同意，業務員交合約。" }).map((note) => note.rule)).toEqual(["G5"]);
    expect(reviewDraft({ ...ok, receiverName: "Sandy" }).map((note) => note.rule)).toEqual(["G1"]);
    expect(reviewDraft({ ...ok, receiverName: "客戶" })).toEqual([]);
  });
});

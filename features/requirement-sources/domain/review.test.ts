import { describe, expect, it } from "vitest";
import { getWorkshop } from "@/features/workshop/domain/catalog";
import { FACILITATOR_CONTEXT_LIMITS, type RequirementSource } from "./model";
import {
  addSource,
  dismissPassage,
  facilitatorContext,
  linkPassage,
  passagesBehind,
  removeSource,
  restorePassage,
  reviewPassages,
  unlinkPassage,
} from "./review";

const base = structuredClone(getWorkshop("alphorn")!);
const sentenceId = "A6-2"; // 業務員依價格、期數和利率，算出這份合約的月付。
const source: RequirementSource = {
  id: "src",
  name: "租車需求.md",
  kind: "markdown",
  importedAt: "2026-12-06T00:00:00.000Z",
  passages: [
    { id: "src-p1", sourceId: "src", locator: { kind: "markdown", headingPath: ["算月付"], line: 12 }, text: "業務員依價格、期數和利率算出合約的月付。" },
    { id: "src-p2", sourceId: "src", locator: { kind: "markdown", headingPath: [], line: 20 }, text: "今天天氣很好。" },
  ],
};
const withSource = addSource(base, source);
const sentence = (workshop: typeof base, id: string) =>
  workshop.stories.flatMap((story) => story.sentences).find((item) => item.id === id)!;

describe("reviewing passages", () => {
  it("starts open, with the facilitator's suggestion where one fits", () => {
    const [first, second] = reviewPassages(withSource);
    expect(first).toMatchObject({ status: "open", label: "租車需求.md › 算月付 · 第 12 行" });
    expect(first!.suggestion?.sentenceId).toBeDefined();
    expect(second).toMatchObject({ status: "open", suggestion: null });
  });

  it("links a passage only when the expert accepts, and clears a dismissal", () => {
    const linked = linkPassage(dismissPassage(withSource, "src-p1"), "src-p1", sentenceId);
    expect(sentence(linked, sentenceId).sourcePassageIds).toEqual(["src-p1"]);
    expect(reviewPassages(linked)[0]).toMatchObject({ status: "linked", linkedSentenceIds: [sentenceId], suggestion: null });
    expect(linked.sources![0]!.passages[0]!.dismissed).toBeUndefined();
  });

  it("does not link twice, and ignores unknown ids", () => {
    const twice = linkPassage(linkPassage(withSource, "src-p1", sentenceId), "src-p1", sentenceId);
    expect(sentence(twice, sentenceId).sourcePassageIds).toEqual(["src-p1"]);
    expect(linkPassage(withSource, "nope", sentenceId)).toBe(withSource);
    expect(linkPassage(withSource, "src-p1", "nope")).toBe(withSource);
  });

  it("unlinks, dismisses, and restores", () => {
    const unlinked = unlinkPassage(linkPassage(withSource, "src-p1", sentenceId), "src-p1", sentenceId);
    expect(sentence(unlinked, sentenceId).sourcePassageIds).toEqual([]);
    expect(reviewPassages(dismissPassage(withSource, "src-p2"))[1]!.status).toBe("dismissed");
    expect(reviewPassages(restorePassage(dismissPassage(withSource, "src-p2"), "src-p2"))[1]!.status).toBe("open");
  });

  it("removing a source removes its links", () => {
    const removed = removeSource(linkPassage(withSource, "src-p1", sentenceId), "src");
    expect(removed.sources).toEqual([]);
    expect(sentence(removed, sentenceId).sourcePassageIds).toEqual([]);
    expect(removeSource(withSource, "nope")).toBe(withSource);
  });

  it("leaves a workshop saved before sources existed readable", () => {
    expect(reviewPassages(base)).toEqual([]);
  });
});

describe("passages behind sentences", () => {
  it("lists the linked passages with their labels", () => {
    const linked = linkPassage(withSource, "src-p1", sentenceId);
    expect(passagesBehind(linked, [sentenceId])).toEqual([
      { id: "src-p1", label: "租車需求.md › 算月付 · 第 12 行", text: source.passages[0]!.text },
    ]);
    expect(passagesBehind(linked, ["A1-1"])).toEqual([]);
  });
});

describe("facilitator context", () => {
  const limits = { maxPassages: 60, maxLabelChars: 400, maxTextChars: 2000, budgetChars: 6000 };

  it("leaves out dismissed passages", () => {
    expect(facilitatorContext(dismissPassage(withSource, "src-p2")).map((item) => item.id)).toEqual(["src-p1"]);
  });

  it("never exceeds the passage count the API accepts", () => {
    const many = addSource(base, {
      ...source,
      id: "many",
      passages: Array.from({ length: 120 }, (_, index) => ({
        id: `many-p${index}`,
        sourceId: "many",
        locator: { kind: "markdown" as const, headingPath: [], line: index + 1 },
        text: `需求 ${index}`,
      })),
    });
    expect(facilitatorContext(many)).toHaveLength(FACILITATOR_CONTEXT_LIMITS.maxPassages);
  });

  it("skips a passage too big for what is left, and keeps going", () => {
    const mixed = addSource(base, {
      ...source,
      passages: [
        { ...source.passages[0]!, id: "big", text: "長".repeat(90) },
        { ...source.passages[1]!, id: "small", text: "短" },
      ],
    });
    expect(facilitatorContext(mixed, { ...limits, budgetChars: 60 }).map((item) => item.id)).toEqual(["small"]);
  });

  it("trims labels and text to the API's limits", () => {
    const [item] = facilitatorContext(withSource, { ...limits, maxLabelChars: 5, maxTextChars: 3 });
    expect(item!.label).toHaveLength(5);
    expect(item!.text).toHaveLength(3);
  });
});

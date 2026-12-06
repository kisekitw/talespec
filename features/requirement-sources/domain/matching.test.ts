import { describe, expect, it } from "vitest";
import { overlap, suggestSentence, SUGGESTION_THRESHOLD } from "./matching";

describe("matching a passage to a sentence", () => {
  const sentences = [
    { id: "s1", text: "客戶從型錄裡選一輛車。" },
    { id: "s2", text: "業務員依價格、期數和利率，算出這份合約的月付。" },
  ];

  it("suggests the sentence that shares the most wording", () => {
    expect(suggestSentence("業務員依價格、期數和利率算出合約的月付。", sentences)?.sentenceId).toBe("s2");
  });

  it("suggests nothing below the threshold", () => {
    expect(suggestSentence("今天天氣很好。", sentences)).toBeNull();
    expect(overlap("今天天氣很好。", sentences[1]!.text)).toBeLessThan(SUGGESTION_THRESHOLD);
  });

  it("ignores punctuation, spacing, and case", () => {
    expect(overlap("Monthly Rate!", "monthly   rate")).toBe(1);
  });

  it("treats empty or one-character text as no match", () => {
    expect(overlap("", "abc")).toBe(0);
    expect(overlap("a", "abc")).toBe(0);
  });
});

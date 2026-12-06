import { describe, expect, it } from "vitest";
import { helpPhrase, plainLanguage, sharpen } from "@/features/facilitation/application/writing-helpers";

describe("composer helpers", () => {
  it("rewrites a vague line without doing the work", () => {
    const result = sharpen("把售票做好");
    expect(result.missed).toContain("誰");
    expect(result.material).toContain("表單");
    expect(result.method).toContain("具體例子");
    expect(result.check).toContain("真實");
    expect(result.rewrite).toContain("把售票做好");
    expect(result.rewrite).not.toBe("把售票做好");
  });

  it("restates jargon in everyday words", () => {
    expect(plainLanguage("這則是實例對照候選，先不要寫 Gherkin。")).toBe("這則是之後要對例子，先不要寫 給開發的條列。");
  });

  it("hands a phrase for the map step and does not claim the map was updated", () => {
    const help = helpPhrase("map", "故事地圖 3/5：要沿用這條嗎？");
    expect(help.intent).toContain("地圖");
    expect(help.phrase).toContain("就用這條骨幹");
    expect(help.how.length).toBeGreaterThan(0);
  });
});

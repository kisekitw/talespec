import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isDuplicateSource, passageLabel, slidePassages, splitLong, splitMarkdown } from "./passages";

const fixture = readFileSync(path.join(__dirname, "../../../e2e/fixtures/rental-requirements.md"), "utf8");

describe("splitMarkdown", () => {
  const drafts = splitMarkdown(fixture);

  it("makes one passage per paragraph, list item, and table row, with heading path and line", () => {
    expect(drafts.map((draft) => draft.text)).toEqual([
      "業務部希望新系統能幫業務員報價，客戶簽名後就成交。",
      "業務員依價格、期數和利率算出合約的月付。",
      "月付要四捨五入到小數第二位。",
      "客戶看過報價後，在合約上簽名， 再把合約交回業務員。",
      "欄位；說明",
      "合約編號；系統自動產生",
    ]);
    expect(drafts[1]!.locator).toEqual({ kind: "markdown", headingPath: ["租車報價", "算月付"], line: 12 });
    expect(drafts[3]!.locator).toEqual({ kind: "markdown", headingPath: ["租車報價", "客戶簽約"], line: 17 });
  });

  it("skips front matter and code blocks", () => {
    const text = drafts.map((draft) => draft.text).join("\n");
    expect(text).not.toContain("owner");
    expect(text).not.toContain("範例程式");
  });

  it("closes a heading level when a shallower heading starts", () => {
    const result = splitMarkdown("# A\n## B\ntext b\n# C\ntext c\n");
    expect(result.map((draft) => draft.locator)).toEqual([
      { kind: "markdown", headingPath: ["A", "B"], line: 3 },
      { kind: "markdown", headingPath: ["C"], line: 5 },
    ]);
  });

  it("ignores skipped heading levels and handles CRLF and a BOM", () => {
    const result = splitMarkdown("﻿# A\r\n### C\r\ntext\r\n");
    expect(result).toEqual([{ locator: { kind: "markdown", headingPath: ["A", "C"], line: 3 }, text: "text" }]);
  });

  it("returns nothing for headings alone", () => {
    expect(splitMarkdown("# Only a title\n\n## Another\n")).toEqual([]);
  });

  it("reads setext headings and skips thematic breaks", () => {
    const result = splitMarkdown("報價\n====\n內文一\n\n細節\n----\n內文二\n\n***\n內文三\n");
    expect(result.map((draft) => [draft.text, draft.locator.kind === "markdown" && draft.locator.headingPath])).toEqual([
      ["內文一", ["報價"]],
      ["內文二", ["報價", "細節"]],
      ["內文三", ["報價", "細節"]],
    ]);
  });

  it("skips HTML comments, inline and across lines", () => {
    const result = splitMarkdown("前<!-- 註解 -->後\n\n<!--\n整段註解\n-->\n真的內容\n");
    expect(result.map((draft) => draft.text)).toEqual(["前後", "真的內容"]);
  });

  it("treats a leading --- block as front matter only when it is YAML", () => {
    // Not YAML, so the opening --- is a thematic break and the content is kept.
    expect(splitMarkdown("---\n# 需求\n客戶要能退訂。\n\n---\n結尾\n").map((draft) => draft.text)).toEqual(["客戶要能退訂。", "結尾"]);
    expect(splitMarkdown("---\ntitle: x\ntags:\n  - a\n---\n內文\n").map((draft) => draft.text)).toEqual(["內文"]);
  });

  it("splits a very long paragraph at sentence ends instead of cutting it", () => {
    const sentence = "業務員依價格算出月付。";
    const long = sentence.repeat(300);
    const result = splitMarkdown(long);
    expect(result.length).toBeGreaterThan(1);
    expect(result.every((draft) => draft.text.length <= 2000)).toBe(true);
    expect(result.map((draft) => draft.text).join("")).toBe(long);
  });
});

describe("splitLong", () => {
  it("cuts a run with no sentence end at the limit, losing nothing", () => {
    const text = "x".repeat(25);
    expect(splitLong(text, 10)).toEqual(["x".repeat(10), "x".repeat(10), "x".repeat(5)]);
  });

  it("leaves short text alone", () => {
    expect(splitLong("短的。", 10)).toEqual(["短的。"]);
  });
});

describe("slidePassages with notes and hidden slides", () => {
  it("adds notes after the slide body and keeps the hidden flag", () => {
    expect(slidePassages([{ slide: 1, hidden: true, paragraphs: ["標題"], notes: ["備註"] }])).toEqual([
      { locator: { kind: "slide", slide: 1, hidden: true }, text: "標題" },
      { locator: { kind: "slide", slide: 1, hidden: true, notes: true }, text: "備註" },
    ]);
  });
});

describe("slidePassages", () => {
  it("keeps slide order and drops empty paragraphs", () => {
    expect(
      slidePassages([
        { slide: 2, paragraphs: ["b1"] },
        { slide: 1, paragraphs: ["a1", "  ", "a2"] },
      ]),
    ).toEqual([
      { locator: { kind: "slide", slide: 1 }, text: "a1" },
      { locator: { kind: "slide", slide: 1 }, text: "a2" },
      { locator: { kind: "slide", slide: 2 }, text: "b1" },
    ]);
  });
});

describe("passageLabel", () => {
  it("names the file, heading path, and line for markdown", () => {
    expect(passageLabel({ name: "需求.md" }, { locator: { kind: "markdown", headingPath: ["報價", "月付"], line: 12 } })).toBe(
      "需求.md › 報價 › 月付 · 第 12 行",
    );
    expect(passageLabel({ name: "需求.md" }, { locator: { kind: "markdown", headingPath: [], line: 3 } })).toBe("需求.md · 第 3 行");
  });

  it("names the file and slide number for slides, notes, and hidden slides", () => {
    expect(passageLabel({ name: "簡報.pptx" }, { locator: { kind: "slide", slide: 4 } })).toBe("簡報.pptx · 第 4 頁");
    expect(passageLabel({ name: "簡報.pptx" }, { locator: { kind: "slide", slide: 4, notes: true } })).toBe("簡報.pptx · 第 4 頁備註");
    expect(passageLabel({ name: "簡報.pptx" }, { locator: { kind: "slide", slide: 4, hidden: true } })).toBe("簡報.pptx · 第 4 頁（隱藏頁）");
  });
});

describe("isDuplicateSource", () => {
  const source = (name: string, text: string) => ({
    id: name,
    name,
    kind: "markdown" as const,
    importedAt: "",
    passages: [{ id: "p", sourceId: name, locator: { kind: "markdown" as const, headingPath: [], line: 1 }, text }],
  });

  it("matches the same name with the same text only", () => {
    expect(isDuplicateSource([source("a.md", "x")], source("a.md", "x"))).toBe(true);
    expect(isDuplicateSource([source("a.md", "x")], source("a.md", "y"))).toBe(false);
    expect(isDuplicateSource([source("a.md", "x")], source("b.md", "x"))).toBe(false);
  });
});

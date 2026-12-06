import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pptxSlideReader } from "@/features/requirement-sources/infrastructure/pptx-slide-reader";
import { SOURCE_LIMITS } from "@/features/requirement-sources/domain/model";
import { decodeText, importSource, kindOf, SourceImportError, type SlideReader } from "./import-source";

const fixture = (name: string) => new Uint8Array(readFileSync(path.join(__dirname, "../../../e2e/fixtures", name)));
const deps = { slides: pptxSlideReader, newId: () => "src-1", now: () => new Date("2026-12-06T00:00:00Z") };
const utf8 = (text: string) => new TextEncoder().encode(text);

async function problem(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error instanceof SourceImportError ? error.problem : `unexpected: ${String(error)}`;
  }
  return "no error";
}

describe("importSource", () => {
  it("imports markdown into numbered passages", async () => {
    const source = await importSource({ name: "租車需求.md", bytes: fixture("rental-requirements.md") }, deps);
    expect(source).toMatchObject({ id: "src-1", name: "租車需求.md", kind: "markdown", importedAt: "2026-12-06T00:00:00.000Z" });
    expect(source.passages[0]).toMatchObject({ id: "src-1-p1", sourceId: "src-1" });
    expect(source.passages).toHaveLength(6);
  });

  it("imports a slide deck through the slide reader", async () => {
    const source = await importSource({ name: "租車簡報.pptx", bytes: fixture("rental-deck.pptx") }, deps);
    expect(source.kind).toBe("slides");
    expect(source.passages[0]).toMatchObject({ locator: { kind: "slide", slide: 1 }, text: "報價流程" });
    expect(source.passages.find((passage) => passage.text === "報價要在當天回覆客戶。")?.locator).toEqual({ kind: "slide", slide: 1, notes: true });
    expect(source.passages.find((passage) => passage.text === "舊流程")?.locator).toEqual({ kind: "slide", slide: 3, hidden: true });
  });

  it.each([
    ["notes.txt", utf8("hello"), "unsupported"],
    ["deck.ppt", utf8("x"), "unsupported"],
    ["empty.md", utf8("# Title only\n"), "empty"],
    ["binary.md", new Uint8Array([0x81, 0x20]), "encoding"],
    ["broken.pptx", utf8("not a zip"), "unreadable"],
  ])("refuses %s as %s", async (name, bytes, expected) => {
    expect(await problem(importSource({ name, bytes }, deps))).toBe(expected);
  });

  it("refuses a file over the size limit before reading it", async () => {
    const slides: SlideReader = { read: async () => Promise.reject(new Error("should not be read")) };
    const bytes = new Uint8Array(SOURCE_LIMITS.maxFileBytes + 1);
    expect(await problem(importSource({ name: "big.pptx", bytes }, { ...deps, slides }))).toBe("too-large");
  });

  it("refuses text that would push the workshop past its total", async () => {
    const bytes = fixture("rental-requirements.md");
    const full = {
      id: "big",
      name: "big.md",
      kind: "markdown" as const,
      importedAt: "",
      passages: [{ id: "p", sourceId: "big", locator: { kind: "markdown" as const, headingPath: [], line: 1 }, text: "x".repeat(SOURCE_LIMITS.maxTotalChars) }],
    };
    expect(await problem(importSource({ name: "租車需求.md", bytes }, deps, [full]))).toBe("too-much-text");
  });

  it("refuses the same file twice", async () => {
    const first = await importSource({ name: "租車需求.md", bytes: fixture("rental-requirements.md") }, deps);
    expect(await problem(importSource({ name: "租車需求.md", bytes: fixture("rental-requirements.md") }, deps, [first]))).toBe("duplicate");
  });

  it("keeps the first passages of a very large file and says how many there were", async () => {
    const markdown = Array.from({ length: SOURCE_LIMITS.maxPassagesPerSource + 50 }, (_, index) => `- 需求 ${index + 1}`).join("\n");
    const source = await importSource({ name: "大.md", bytes: utf8(markdown) }, deps);
    expect(source.passages).toHaveLength(SOURCE_LIMITS.maxPassagesPerSource);
    expect(source.truncatedFrom).toBe(SOURCE_LIMITS.maxPassagesPerSource + 50);
  });

  it("does not mark a file that fits as truncated", async () => {
    const source = await importSource({ name: "租車需求.md", bytes: fixture("rental-requirements.md") }, deps);
    expect(source.truncatedFrom).toBeUndefined();
  });

  it("recognises file kinds case-insensitively", () => {
    expect(kindOf("A.MD")).toBe("markdown");
    expect(kindOf("a.markdown")).toBe("markdown");
    expect(kindOf("Deck.PPTX")).toBe("slides");
    expect(kindOf("a.docx")).toBeNull();
  });
});

describe("decodeText", () => {
  const text = "客戶簽名後成交。";

  it("reads UTF-8 with and without a BOM", () => {
    expect(decodeText(utf8(text))).toBe(text);
    expect(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...utf8(text)]))).toBe(text);
  });

  it("reads UTF-16 with a byte-order mark", () => {
    const le = new Uint8Array([0xff, 0xfe, ...Array.from(text).flatMap((char) => [char.charCodeAt(0) & 0xff, char.charCodeAt(0) >> 8])]);
    expect(decodeText(le)).toBe(text);
  });

  it("reads Big5", () => {
    // 「客戶」 in Big5.
    expect(decodeText(new Uint8Array([0xab, 0xc8, 0xa4, 0xe1]))).toBe("客戶");
  });

  it("refuses bytes that are no supported encoding", () => {
    expect(() => decodeText(new Uint8Array([0x81, 0x20]))).toThrow(SourceImportError);
  });
});

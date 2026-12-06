import { readFileSync } from "node:fs";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { decodeXml, notesParagraphs, pptxSlideReader, slideOrder, slideParagraphs } from "./pptx-slide-reader";

const deck = new Uint8Array(readFileSync(path.join(__dirname, "../../../e2e/fixtures/rental-deck.pptx")));

describe("pptxSlideReader", () => {
  it("reads slides in presentation order, not file order", async () => {
    const slides = await pptxSlideReader.read(deck);
    expect(slides.map((slide) => slide.paragraphs[0])).toEqual(["報價流程", "風險評估", "舊流程"]);
    expect(slides.map((slide) => slide.slide)).toEqual([1, 2, 3]);
    expect(slides[0]!.paragraphs).toEqual(["報價流程", "業務員把合約報給客戶。", "客戶簽名，把合約交回業務員。"]);
  });

  it("reads speaker notes without the slide number, and marks hidden slides", async () => {
    const slides = await pptxSlideReader.read(deck);
    expect(slides[0]).toMatchObject({ notes: ["報價要在當天回覆客戶。"], hidden: false });
    expect(slides[1]!.notes).toEqual([]);
    expect(slides[2]!.hidden).toBe(true);
  });

  it("decodes XML entities", async () => {
    const slides = await pptxSlideReader.read(deck);
    expect(slides[1]!.paragraphs).toContain('R&D <測試> "引號"');
  });

  it("rejects a zip with no slides", async () => {
    await expect(pptxSlideReader.read(zipSync({ "readme.txt": strToU8("hi") }))).rejects.toThrow();
  });

  it("rejects bytes that are not a zip", async () => {
    await expect(pptxSlideReader.read(strToU8("not a pptx"))).rejects.toThrow();
  });
});

describe("scanning slide XML", () => {
  it("joins runs in a paragraph, turns line breaks into spaces, and keeps CDATA", () => {
    const xml =
      '<p:sld><!-- <a:p><a:t>註解不算</a:t></a:p> --><a:p><a:r><a:t>月付</a:t></a:r><a:br/><a:r><a:t xml:space="preserve"><![CDATA[四捨五入]]></a:t></a:r></a:p><a:p/></p:sld>';
    expect(slideParagraphs(xml)).toEqual(["月付 四捨五入"]);
  });

  it("keeps only the notes body", () => {
    const xml =
      '<p:notes><p:sp><p:nvSpPr><p:nvPr><p:ph type="sldNum"/></p:nvPr></p:nvSpPr><a:p><a:t>3</a:t></a:p></p:sp><p:sp><p:nvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><a:p><a:t>備註</a:t></a:p></p:sp></p:notes>';
    expect(notesParagraphs(xml)).toEqual(["備註"]);
  });

  it("stays linear on hostile input with thousands of unclosed paragraphs", () => {
    const hostile = `<p:sld><!-- ${"<a:p>".repeat(200_000)} --></p:sld>${"<a:p><a:t>x".repeat(100_000)}`;
    const started = performance.now();
    slideParagraphs(hostile);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it("stops cleanly on truncated XML", () => {
    expect(slideParagraphs("<p:sld><a:p><a:t>半截")).toEqual([]);
  });
});

describe("decodeXml", () => {
  it("decodes once, so an escaped entity stays escaped", () => {
    expect(decodeXml("&#38;lt;")).toBe("&lt;");
    expect(decodeXml("&amp;lt;")).toBe("&lt;");
  });

  it("keeps an invalid code point as written instead of failing", () => {
    expect(decodeXml("a&#x110000;b&#xD800;c")).toBe("a&#x110000;b&#xD800;c");
  });
});

describe("slideOrder", () => {
  it("falls back to file numbers when presentation.xml is missing", () => {
    expect(slideOrder(undefined, undefined, ["ppt/slides/slide10.xml", "ppt/slides/slide2.xml"])).toEqual([
      "ppt/slides/slide2.xml",
      "ppt/slides/slide10.xml",
    ]);
  });
});

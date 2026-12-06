import { unzipSync } from "fflate";
import type { SlideReader, SlideText } from "@/features/requirement-sources/application/import-source";

const MAX_UNZIPPED_BYTES = 50 * 1024 * 1024;
const SLIDE_FILE = /^ppt\/slides\/slide(\d+)\.xml$/;
const WANTED =
  /^ppt\/(slides\/slide\d+\.xml|slides\/_rels\/slide\d+\.xml\.rels|notesSlides\/notesSlide\d+\.xml|presentation\.xml|_rels\/presentation\.xml\.rels)$/;
const NAMED_ENTITIES: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

/** Decodes XML character and entity references in one pass; an invalid code point stays as written. */
export function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|lt|gt|amp|quot|apos);/g, (match, entity: string) => {
    if (!entity.startsWith("#")) return NAMED_ENTITIES[entity]!;
    const code = entity[1] === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
    const valid = code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
    return valid ? String.fromCodePoint(code) : match;
  });
}

type Shape = { placeholder?: string; paragraphs: string[] };
export type SlideXml = { hidden: boolean; shapes: Shape[] };

/**
 * Reads DrawingML text out of a slide or notes part with a single forward
 * scan, so hostile input (unclosed tags, huge files) costs linear time.
 * Each shape keeps its placeholder type so notes can skip the slide number.
 */
export function scanSlideXml(xml: string): SlideXml {
  const loose: Shape = { paragraphs: [] };
  const shapes: Shape[] = [loose];
  let shape: Shape | null = null;
  let paragraph: string[] | null = null;
  let inText = false;
  let hidden = false;
  let index = 0;

  while (index < xml.length) {
    const open = xml.indexOf("<", index);
    const textEnd = open < 0 ? xml.length : open;
    if (inText && paragraph && textEnd > index) paragraph.push(xml.slice(index, textEnd));
    if (open < 0) break;

    if (xml.startsWith("<!--", open)) {
      const end = xml.indexOf("-->", open + 4);
      if (end < 0) break;
      index = end + 3;
      continue;
    }
    if (xml.startsWith("<![CDATA[", open)) {
      const end = xml.indexOf("]]>", open + 9);
      if (end < 0) break;
      if (inText && paragraph) paragraph.push(xml.slice(open + 9, end));
      index = end + 3;
      continue;
    }
    const close = xml.indexOf(">", open + 1);
    if (close < 0) break;
    const raw = xml.slice(open + 1, close);
    index = close + 1;

    const closing = raw.startsWith("/");
    const selfClosing = raw.endsWith("/");
    const body = closing ? raw.slice(1) : raw;
    let nameEnd = 0;
    while (nameEnd < body.length && !/[\s/]/.test(body[nameEnd]!)) nameEnd += 1;
    const name = body.slice(0, nameEnd);

    switch (name) {
      case "p:sld":
        if (!closing && /\sshow="(0|false)"/.test(raw)) hidden = true;
        break;
      case "p:sp":
      case "p:graphicFrame":
        if (closing) shape = null;
        else if (!selfClosing) {
          shape = { paragraphs: [] };
          shapes.push(shape);
        }
        break;
      case "p:ph":
        if (shape && !closing) shape.placeholder = /\stype="([^"]*)"/.exec(raw)?.[1] ?? "obj";
        break;
      case "a:p":
        if (closing) {
          if (paragraph) {
            const text = decodeXml(paragraph.join("")).replace(/\s+/g, " ").trim();
            if (text) (shape ?? loose).paragraphs.push(text);
          }
          paragraph = null;
          inText = false;
        } else if (!selfClosing) {
          paragraph = [];
        }
        break;
      case "a:t":
        inText = !closing && !selfClosing;
        break;
      case "a:br":
        if (paragraph) paragraph.push(" ");
        break;
    }
  }
  return { hidden, shapes: shapes.filter((item) => item.paragraphs.length) };
}

/** Text of each paragraph on a slide, in reading order. */
export function slideParagraphs(xml: string): string[] {
  return scanSlideXml(xml).shapes.flatMap((shape) => shape.paragraphs);
}

/** Speaker notes: only the notes body, not the slide number or the slide image. */
export function notesParagraphs(xml: string): string[] {
  return scanSlideXml(xml)
    .shapes.filter((shape) => shape.placeholder === "body")
    .flatMap((shape) => shape.paragraphs);
}

function relationshipTargets(relsXml: string | undefined): { id: string; type: string; target: string }[] {
  return (relsXml?.match(/<Relationship\s[^>]*>/g) ?? []).map((tag) => ({
    id: /\sId="([^"]+)"/.exec(tag)?.[1] ?? "",
    type: /\sType="([^"]+)"/.exec(tag)?.[1] ?? "",
    target: /\sTarget="([^"]+)"/.exec(tag)?.[1] ?? "",
  }));
}

/** Resolves a relationship target against the folder of the part that declares it. */
function resolvePart(base: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const parts = base.split("/");
  for (const segment of target.split("/")) {
    if (segment === "..") parts.pop();
    else if (segment && segment !== ".") parts.push(segment);
  }
  return parts.join("/");
}

/** Slide file paths in the order PowerPoint shows them, from presentation.xml and its relationships. */
export function slideOrder(presentationXml: string | undefined, relsXml: string | undefined, slideFiles: string[]): string[] {
  const byNumber = [...slideFiles].sort((a, b) => Number(SLIDE_FILE.exec(a)![1]) - Number(SLIDE_FILE.exec(b)![1]));
  if (!presentationXml || !relsXml) return byNumber;
  const targets = new Map(relationshipTargets(relsXml).map((rel) => [rel.id, resolvePart("ppt", rel.target)]));
  const ordered = (presentationXml.match(/<p:sldId\s[^>]*>/g) ?? [])
    .map((tag) => targets.get(/\sr:id="([^"]+)"/.exec(tag)?.[1] ?? ""))
    .filter((path): path is string => Boolean(path && slideFiles.includes(path)));
  return ordered.length ? ordered : byNumber;
}

/** Reads slide text, hidden flags, and speaker notes from a .pptx (Office Open XML) file in memory. */
export const pptxSlideReader: SlideReader = {
  async read(bytes) {
    let unzipped = 0;
    const files = unzipSync(bytes, {
      filter: (file) => {
        if (!WANTED.test(file.name)) return false;
        unzipped += file.originalSize;
        if (unzipped > MAX_UNZIPPED_BYTES) throw new Error("pptx expands beyond the size limit");
        return true;
      },
    });
    const text = (name: string) => (files[name] ? new TextDecoder().decode(files[name]) : undefined);
    const slideFiles = Object.keys(files).filter((name) => SLIDE_FILE.test(name));
    if (!slideFiles.length) throw new Error("no slides in this file");
    return slideOrder(text("ppt/presentation.xml"), text("ppt/_rels/presentation.xml.rels"), slideFiles).map(
      (name, index): SlideText => {
        const slide = scanSlideXml(text(name) ?? "");
        const rels = relationshipTargets(text(name.replace("slides/", "slides/_rels/") + ".rels"));
        const notesRel = rels.find((rel) => rel.type.endsWith("/notesSlide"));
        const notesXml = notesRel ? text(resolvePart("ppt/slides", notesRel.target)) : undefined;
        return {
          slide: index + 1,
          hidden: slide.hidden,
          paragraphs: slide.shapes.flatMap((shape) => shape.paragraphs),
          notes: notesXml ? notesParagraphs(notesXml) : [],
        };
      },
    );
  },
};

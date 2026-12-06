import type { PassageLocator, RequirementSource, SourcePassage } from "@/features/requirement-sources/domain/model";
import { SOURCE_LIMITS } from "@/features/requirement-sources/domain/model";

export type PassageDraft = { locator: PassageLocator; text: string };

const ATX_HEADING = /^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const SETEXT_UNDERLINE = /^ {0,3}(=+|-+)\s*$/;
const THEMATIC_BREAK = /^ {0,3}([-*_])(\s*\1){2,}\s*$/;
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/;
const FENCE = /^\s*(```|~~~)/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const YAML_LINE = /^(\s*$|\s*#|[\w-]+\s*:|\s+\S|\s*-\s)/;

function normalize(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Splits text longer than a passage may be at sentence ends; a run with no sentence end is cut at the limit. */
export function splitLong(text: string, limit: number = SOURCE_LIMITS.maxPassageChars): string[] {
  if (text.length <= limit) return [text];
  const sentences = text.match(/[^。！？!?.]+[。！？!?.]*\s*/g) ?? [text];
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    for (let start = 0; start < sentence.length; start += limit) {
      const piece = sentence.slice(start, start + limit);
      if (current.length + piece.length > limit) {
        if (current.trim()) chunks.push(current.trim());
        current = "";
      }
      current += piece;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

function withLongSplit(drafts: PassageDraft[]): PassageDraft[] {
  return drafts.flatMap((draft) => splitLong(draft.text).map((text) => ({ locator: draft.locator, text })));
}

/** A leading `---` block counts as front matter only when every line looks like YAML. */
function frontMatterEnd(lines: string[]): number {
  if (lines[0]?.trim() !== "---") return 0;
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (end <= 1) return 0;
  return lines.slice(1, end).every((line) => YAML_LINE.test(line)) ? end + 1 : 0;
}

/**
 * Splits markdown into passages: one per paragraph, list item, or table row,
 * each with its heading path and starting line. Front matter, code blocks,
 * HTML comments, thematic breaks, and table separator rows are skipped.
 */
export function splitMarkdown(markdown: string): PassageDraft[] {
  const lines = markdown.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n");
  const drafts: PassageDraft[] = [];
  const headings: string[] = [];
  let paragraph: { start: number; parts: string[] } | null = null;
  let inFence = false;
  let inComment = false;

  const flush = () => {
    if (paragraph) {
      const text = normalize(paragraph.parts.join(" "));
      if (text) drafts.push({ locator: { kind: "markdown", headingPath: headings.filter(Boolean), line: paragraph.start }, text });
    }
    paragraph = null;
  };
  const setHeading = (level: number, text: string) => {
    headings.length = Math.min(headings.length, level - 1);
    headings[level - 1] = normalize(text);
    headings.length = level;
  };

  for (let index = frontMatterEnd(lines); index < lines.length; index += 1) {
    let line = lines[index]!;
    const lineNumber = index + 1;

    if (inComment) {
      const end = line.indexOf("-->");
      if (end < 0) continue;
      inComment = false;
      line = line.slice(end + 3);
    }
    if (!inFence) {
      line = line.replace(/<!--[\s\S]*?-->/g, "");
      const open = line.indexOf("<!--");
      if (open >= 0) {
        inComment = true;
        line = line.slice(0, open);
      }
    }
    if (FENCE.test(line)) {
      flush();
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (!line.trim()) {
      flush();
      continue;
    }
    const setext = SETEXT_UNDERLINE.exec(line);
    const current: { start: number; parts: string[] } | null = paragraph;
    if (setext && current && current.parts.length === 1) {
      setHeading(setext[1]!.startsWith("=") ? 1 : 2, current.parts[0]!);
      paragraph = null;
      continue;
    }
    if (THEMATIC_BREAK.test(line)) {
      flush();
      continue;
    }
    const heading = ATX_HEADING.exec(line);
    if (heading) {
      flush();
      setHeading(heading[1]!.length, heading[2]!);
      continue;
    }
    const item = LIST_ITEM.exec(line);
    if (item) {
      flush();
      paragraph = { start: lineNumber, parts: [item[1]!] };
      continue;
    }
    if (line.trim().startsWith("|")) {
      flush();
      if (!TABLE_SEPARATOR.test(line)) {
        const cells = line.split("|").map((cell) => cell.trim()).filter(Boolean);
        paragraph = { start: lineNumber, parts: [cells.join("；")] };
        flush();
      }
      continue;
    }
    if (paragraph) paragraph.parts.push(line.trim());
    else paragraph = { start: lineNumber, parts: [line.trim()] };
  }
  flush();
  return withLongSplit(drafts);
}

export type SlideTextInput = { slide: number; hidden?: boolean; paragraphs: string[]; notes?: string[] };

/** One passage per non-empty paragraph on each slide, then its speaker notes, in slide order. */
export function slidePassages(slides: SlideTextInput[]): PassageDraft[] {
  return withLongSplit(
    [...slides]
      .sort((a, b) => a.slide - b.slide)
      .flatMap((slide) => {
        const base = { kind: "slide" as const, slide: slide.slide, ...(slide.hidden ? { hidden: true } : {}) };
        const body = slide.paragraphs.map(normalize).filter(Boolean).map((text) => ({ locator: base, text }));
        const notes = (slide.notes ?? [])
          .map(normalize)
          .filter(Boolean)
          .map((text) => ({ locator: { ...base, notes: true }, text }));
        return [...body, ...notes];
      }),
  );
}

/** Where to find the passage, in the words a facilitator would say. */
export function passageLabel(source: Pick<RequirementSource, "name">, passage: Pick<SourcePassage, "locator">): string {
  const { locator } = passage;
  if (locator.kind === "slide") {
    return `${source.name} · 第 ${locator.slide} 頁${locator.notes ? "備註" : ""}${locator.hidden ? "（隱藏頁）" : ""}`;
  }
  const path = locator.headingPath.length ? ` › ${locator.headingPath.join(" › ")}` : "";
  return `${source.name}${path} · 第 ${locator.line} 行`;
}

/** True when the workshop already holds a source with this name and the same text. */
export function isDuplicateSource(existing: RequirementSource[], incoming: RequirementSource): boolean {
  const fingerprint = (source: RequirementSource) => source.passages.map((passage) => passage.text).join("\n");
  return existing.some((source) => source.name === incoming.name && fingerprint(source) === fingerprint(incoming));
}

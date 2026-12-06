import { SOURCE_LIMITS, type RequirementSource, type SourceKind } from "@/features/requirement-sources/domain/model";
import {
  isDuplicateSource,
  slidePassages,
  splitMarkdown,
  type PassageDraft,
  type SlideTextInput,
} from "@/features/requirement-sources/domain/passages";

export type SlideText = SlideTextInput & { hidden: boolean; notes: string[] };

/** Reads the text of each slide in a .pptx file, in presentation order. */
export interface SlideReader {
  read(bytes: Uint8Array): Promise<SlideText[]>;
}

export type SourceImportProblem = "unsupported" | "too-large" | "empty" | "unreadable" | "encoding" | "too-much-text" | "duplicate";

export class SourceImportError extends Error {
  constructor(readonly problem: SourceImportProblem) {
    super(problem);
    this.name = "SourceImportError";
  }
}

/** What the person sees when an upload is refused. */
export const IMPORT_PROBLEM_COPY: Record<SourceImportProblem, string> = {
  unsupported: "目前只收 Markdown（.md）和 PowerPoint（.pptx）。",
  "too-large": "檔案超過 5 MB。請拆成幾份再上傳。",
  empty: "這份檔案裡找不到文字。",
  unreadable: "讀不了這份 PowerPoint，可能已經損壞，或不是真的 .pptx。",
  encoding: "讀不出這份 Markdown 的文字編碼。請用 UTF-8 另存後再上傳。",
  "too-much-text": "這個工作坊的需求資料太多了。先移除一份，或只上傳要談的那一段。",
  duplicate: "這份資料已經上傳過了。",
};

export function kindOf(fileName: string): SourceKind | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".md") || lower.endsWith(".markdown")) return "markdown";
  if (lower.endsWith(".pptx")) return "slides";
  return null;
}

/**
 * Decodes Markdown text: UTF-8 (with or without BOM), UTF-16 with a BOM, and
 * Big5, which many files written in Taiwan still use.
 */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  for (const encoding of ["utf-8", "big5"]) {
    try {
      return new TextDecoder(encoding, { fatal: true }).decode(bytes);
    } catch {
      // Try the next encoding.
    }
  }
  throw new SourceImportError("encoding");
}

/**
 * Turns an uploaded file into a requirement source split into passages.
 * `existing` are the workshop's sources, so the total stays within what the
 * browser can keep and the same file is not added twice.
 */
export async function importSource(
  file: { name: string; bytes: Uint8Array },
  deps: { slides: SlideReader; newId: () => string; now: () => Date },
  existing: RequirementSource[] = [],
): Promise<RequirementSource> {
  const kind = kindOf(file.name);
  if (!kind) throw new SourceImportError("unsupported");
  if (file.bytes.byteLength > SOURCE_LIMITS.maxFileBytes) throw new SourceImportError("too-large");

  let drafts: PassageDraft[];
  if (kind === "markdown") {
    drafts = splitMarkdown(decodeText(file.bytes));
  } else {
    let slides: SlideText[];
    try {
      slides = await deps.slides.read(file.bytes);
    } catch {
      throw new SourceImportError("unreadable");
    }
    drafts = slidePassages(slides);
  }
  if (!drafts.length) throw new SourceImportError("empty");

  const total = drafts.length;
  drafts = drafts.slice(0, SOURCE_LIMITS.maxPassagesPerSource);
  const existingChars = existing.reduce((sum, source) => sum + source.passages.reduce((chars, passage) => chars + passage.text.length, 0), 0);
  const chars = drafts.reduce((sum, draft) => sum + draft.text.length, 0);
  if (existingChars + chars > SOURCE_LIMITS.maxTotalChars) throw new SourceImportError("too-much-text");

  const id = deps.newId();
  const source: RequirementSource = {
    id,
    name: file.name,
    kind,
    importedAt: deps.now().toISOString(),
    passages: drafts.map((draft, index) => ({ id: `${id}-p${index + 1}`, sourceId: id, ...draft })),
    ...(total > drafts.length ? { truncatedFrom: total } : {}),
  };
  if (isDuplicateSource(existing, source)) throw new SourceImportError("duplicate");
  return source;
}

/** What the upload screen calls; the composition root binds the slide reader, ids, and clock. */
export type SourceImporter = (file: { name: string; bytes: Uint8Array }, existing: RequirementSource[]) => Promise<RequirementSource>;

export function createSourceImporter(deps: { slides: SlideReader; newId: () => string; now: () => Date }): SourceImporter {
  return (file, existing) => importSource(file, deps, existing);
}

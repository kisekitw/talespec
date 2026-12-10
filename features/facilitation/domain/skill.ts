import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { FACILITATION_PHASES, type FacilitationPhase } from "@/features/facilitation/domain/phase";

/**
 * A file bundled with a skill (Agent Skills `references/` or `assets/`). The
 * facilitator sees only its path and title until it asks to read it.
 */
export type SkillResource = {
  /** Relative to the skill folder, e.g. `references/pictographic-grammar.md`. */
  path: string;
  /** The file's first `# ` heading, shown in the index. */
  title: string;
  content: string;
};

/**
 * A facilitation skill read from `.github/skills/<name>/`.
 * The format follows the Agent Skills specification: `SKILL.md` with YAML
 * frontmatter (`name`, `description`, optional `metadata`) and a markdown body,
 * plus optional `references/` and `assets/` loaded on demand.
 * Talespec reads one extra key, `metadata.phases`, to know when a skill applies.
 */
export type Skill = {
  name: string;
  description: string;
  /** Facilitation phases this skill guides. */
  phases: FacilitationPhase[];
  /** Markdown body: the overview the facilitator always sees. */
  body: string;
  /** Bundled files, read only when the facilitator asks for one. */
  resources: SkillResource[];
};

/** Folders a skill may bundle files in, one level deep. */
export const RESOURCE_DIRS = ["references", "assets"] as const;
/** Anthropic best practice: keep SKILL.md under 500 lines. */
export const SKILL_BODY_MAX_LINES = 500;
/** Anthropic best practice: a reference file longer than this needs a table of contents. */
export const RESOURCE_TOC_FROM_LINES = 100;

export class SkillFormatError extends Error {
  constructor(
    readonly source: string,
    message: string,
  ) {
    super(`${source}: ${message}`);
    this.name = "SkillFormatError";
  }
}

const PHASE_IDS = FACILITATION_PHASES.map((phase) => phase.id);
const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const frontmatterSchema = z.object({
  name: z.string().min(1).max(64).regex(NAME_PATTERN, "name 只能用小寫英數字與單一連字號"),
  description: z.string().trim().min(1).max(1024),
  metadata: z.record(z.string(), z.string()).optional(),
});

function parsePhases(raw: string | undefined, source: string): FacilitationPhase[] {
  if (raw === undefined) {
    throw new SkillFormatError(source, "缺少 metadata.phases，寫 all 或逗號分隔的階段");
  }
  const value = raw.trim();
  if (value === "all") return [...PHASE_IDS];
  const items = value.split(",").map((item) => item.trim()).filter(Boolean);
  if (items.length === 0) throw new SkillFormatError(source, "metadata.phases 是空的");
  const unknown = items.filter((item) => !PHASE_IDS.includes(item as FacilitationPhase));
  if (unknown.length > 0) {
    throw new SkillFormatError(source, `不認識的階段：${unknown.join("、")}；可用：${PHASE_IDS.join(", ")}`);
  }
  return PHASE_IDS.filter((phase) => items.includes(phase));
}

const RESOURCE_PATH = /^(references|assets)\/[a-z0-9]+(-[a-z0-9]+)*\.md$/;

/** Reads a bundled file's title from its first `# ` heading. */
export function parseResource(path: string, content: string, source: string): SkillResource {
  if (!RESOURCE_PATH.test(path)) {
    throw new SkillFormatError(source, `${path} 不符合規則：只能放在 references/ 或 assets/ 底下一層，檔名用小寫英數字與連字號，副檔名 .md`);
  }
  const text = content.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const title = /^# (.+)$/m.exec(text)?.[1]?.trim();
  if (!title) throw new SkillFormatError(source, `${path} 缺少 # 標題`);
  return { path, title, content: text.trim() };
}

/** Parses one SKILL.md. `source` is only used in error messages. */
export function parseSkill(markdown: string, source: string, resources: SkillResource[] = []): Skill {
  const text = markdown.replace(/^﻿/, "").replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  if (!match) throw new SkillFormatError(source, "開頭缺少 --- 包起來的 frontmatter");
  let data: unknown;
  try {
    data = parseYaml(match[1]);
  } catch (error) {
    throw new SkillFormatError(source, `frontmatter 不是合法的 YAML：${(error as Error).message}`);
  }
  const parsed = frontmatterSchema.safeParse(data);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => `${issue.path.join(".") || "frontmatter"} ${issue.message}`).join("；");
    throw new SkillFormatError(source, detail);
  }
  const body = match[2].trim();
  if (!body) throw new SkillFormatError(source, "內文是空的");
  return {
    name: parsed.data.name,
    description: parsed.data.description,
    phases: parsePhases(parsed.data.metadata?.phases, source),
    body,
    resources: [...resources].sort((a, b) => a.path.localeCompare(b.path)),
  };
}

const LINK = /\]\(([^)\s]+)\)/g;
/** A bundled path named in prose, e.g. `references/x.md`: a reference may not point onward. */
const BUNDLED_PATH = /(references|assets)\/[\w-]+\.md/;

function relativeLinks(markdown: string): string[] {
  return [...markdown.matchAll(LINK)]
    .map((match) => match[1] ?? "")
    .filter((target) => !/^[a-z]+:/i.test(target) && !target.startsWith("#"));
}

/**
 * Checks a skill against the Agent Skills specification and Anthropic's
 * skill-authoring best practices. Returns problems; an empty list means clean.
 * Run by the test suite over `.github/skills`, so a bad skill fails `npm test`.
 */
export function lintSkill(skill: Skill): string[] {
  const problems: string[] = [];
  const lines = skill.body.split("\n").length;
  if (lines > SKILL_BODY_MAX_LINES) {
    problems.push(`SKILL.md 內文 ${lines} 行，超過 ${SKILL_BODY_MAX_LINES} 行；把細節移到 references/`);
  }
  if (!/用在/.test(skill.description)) {
    problems.push("description 要說明什麼時候用（寫「用在…」）");
  }
  if (/anthropic|claude/i.test(skill.name)) problems.push("name 不能用保留字 anthropic 或 claude");
  if (/<[^>]+>/.test(skill.description)) problems.push("description 不能有 XML 標籤");
  const known = new Set(skill.resources.map((resource) => resource.path));
  const linked = new Set<string>();
  for (const target of relativeLinks(skill.body)) {
    if (!known.has(target)) problems.push(`SKILL.md 連到不存在或不在規則內的檔案：${target}`);
    linked.add(target);
  }
  const basenames = skill.resources.map((resource) => resource.path.split("/").pop() ?? "");
  for (const resource of skill.resources) {
    if (!linked.has(resource.path)) problems.push(`${resource.path} 沒有從 SKILL.md 連過去`);
    const own = resource.path.split("/").pop();
    const namesSibling = basenames.some((name) => name !== own && resource.content.includes(name));
    if (relativeLinks(resource.content).length > 0 || BUNDLED_PATH.test(resource.content) || namesSibling) {
      problems.push(`${resource.path} 又連到其他檔案；參考檔只能從 SKILL.md 往下一層`);
    }
    const resourceLines = resource.content.split("\n").length;
    if (resourceLines > RESOURCE_TOC_FROM_LINES && !/^## 目錄$/m.test(resource.content)) {
      problems.push(`${resource.path} 有 ${resourceLines} 行，要在開頭加「## 目錄」`);
    }
  }
  return problems;
}

/** Rejects duplicate names so one skill cannot silently shadow another. */
export function assertUniqueNames(skills: Skill[]): void {
  const seen = new Set<string>();
  for (const skill of skills) {
    if (seen.has(skill.name)) throw new SkillFormatError(skill.name, "技能名稱重複");
    seen.add(skill.name);
  }
}

/** Skills that guide `phase`, in a stable order: all-phase skills first, then by name. */
export function selectSkills(skills: Skill[], phase: FacilitationPhase): Skill[] {
  return skills
    .filter((skill) => skill.phases.includes(phase))
    .sort((a, b) => b.phases.length - a.phases.length || a.name.localeCompare(b.name));
}

/**
 * The part of the instructions that belongs to the code, not to a skill:
 * the tool contract the server relies on. The workshop method lives in skills.
 */
export const TOOL_CONTRACT = [
  "一律用繁體中文（台灣用語）回覆領域專家。",
  "",
  "## 工具",
  "每聽懂一句、而且角色和用詞都是對方說過或確認過的，就呼叫 proposeSentence 記下來。回傳 recorded 為 true 才重述那一句；為 false 時照 problems 改好再提，不要把被退回的版本念給對方聽。",
  "proposeSentence 的行為者用角色不用人名，verb 只放動詞，不放「如果」或按鈕操作。",
  "業務規則或決策點把 emCandidate 設為 true，當場不要展開。",
  "這個階段的收尾摘要說完、對方同意往下時，呼叫 proposeNextPhase。畫面會出現按鈕，由對方按下才換階段；你不能自己換。",
  "技能附帶的檔案列在各技能的「可讀取的檔案」裡。需要細節時，用 readSkillFile 讀，skill 和 path 照列表填。",
].join("\n");

export class NoSkillForPhaseError extends Error {
  constructor(readonly phase: FacilitationPhase) {
    super(`沒有任何技能涵蓋階段 ${phase}`);
    this.name = "NoSkillForPhaseError";
  }
}

function fileIndex(skill: Skill): string {
  if (skill.resources.length === 0) return "";
  return [
    "",
    "可讀取的檔案（用 readSkillFile 讀）：",
    ...skill.resources.map((resource) => `- ${resource.path}：${resource.title}`),
  ].join("\n");
}

/**
 * Builds the facilitator's system instructions from the skills that apply to
 * `phase`: each SKILL.md body plus an index of its files (progressive
 * disclosure), then the tool contract.
 */
export function buildInstructions(skills: Skill[], phase: FacilitationPhase): string {
  const selected = selectSkills(skills, phase);
  if (selected.length === 0) throw new NoSkillForPhaseError(phase);
  return [
    ...selected.map((skill) => `<skill name="${skill.name}">\n${skill.body}${fileIndex(skill)}\n</skill>`),
    TOOL_CONTRACT,
  ].join("\n\n");
}

export type SkillFileRead =
  | { found: true; content: string }
  | { found: false; available: string[] };

/**
 * Reads a bundled file for the facilitator. Only files listed in the index of
 * a skill that applies to `phase` can be read; the path must match exactly, so
 * nothing outside the indexed files is reachable.
 */
export function readSkillFile(
  skills: Skill[],
  phase: FacilitationPhase,
  skillName: string,
  path: string,
): SkillFileRead {
  const selected = selectSkills(skills, phase);
  const resource = selected.find((skill) => skill.name === skillName)?.resources.find((item) => item.path === path);
  if (resource) return { found: true, content: resource.content };
  return {
    found: false,
    available: selected.flatMap((skill) => skill.resources.map((item) => `${skill.name} ${item.path}`)),
  };
}

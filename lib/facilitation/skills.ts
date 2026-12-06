import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { FACILITATION_PHASES, type FacilitationPhase } from "./guide";

/**
 * A facilitation skill read from `.github/skills/<name>/SKILL.md`.
 * The file format follows the Agent Skills convention: YAML frontmatter
 * (`name`, `description`, optional `metadata`) followed by a markdown body.
 * Talespec reads one extra key, `metadata.phases`, to know when a skill applies.
 */
export type Skill = {
  name: string;
  description: string;
  /** Facilitation phases this skill guides. */
  phases: FacilitationPhase[];
  /** Markdown body: the method the facilitator follows. */
  body: string;
};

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

/** Parses one SKILL.md. `source` is only used in error messages. */
export function parseSkill(markdown: string, source: string): Skill {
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
  };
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
  "## 工具",
  "每聽懂一句，就呼叫 proposeSentence 記下來，再把那一句重述給對方。",
  "proposeSentence 的行為者用角色不用人名，verb 只放動詞，不放「如果」或按鈕操作。",
  "業務規則或決策點把 emCandidate 設為 true，當場不要展開。",
].join("\n");

export class NoSkillForPhaseError extends Error {
  constructor(readonly phase: FacilitationPhase) {
    super(`沒有任何技能涵蓋階段 ${phase}`);
    this.name = "NoSkillForPhaseError";
  }
}

/** Builds the facilitator's system instructions from the skills that apply to `phase`. */
export function buildInstructions(skills: Skill[], phase: FacilitationPhase): string {
  const selected = selectSkills(skills, phase);
  if (selected.length === 0) throw new NoSkillForPhaseError(phase);
  return [
    ...selected.map((skill) => `<skill name="${skill.name}">\n${skill.body}\n</skill>`),
    TOOL_CONTRACT,
  ].join("\n\n");
}

export function isFacilitationPhase(value: unknown): value is FacilitationPhase {
  return typeof value === "string" && PHASE_IDS.includes(value as FacilitationPhase);
}

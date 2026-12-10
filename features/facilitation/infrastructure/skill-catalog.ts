import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { SkillSource } from "@/features/facilitation/application/facilitator-turn";
import {
  assertUniqueNames,
  parseResource,
  parseSkill,
  RESOURCE_DIRS,
  SkillFormatError,
  type Skill,
  type SkillResource,
} from "@/features/facilitation/domain/skill";

/** Skills live in the repo so developers and the app read the same files. */
export const SKILLS_DIR = path.join(process.cwd(), ".github", "skills");

/** A bundled file larger than this is refused: it would crowd out the conversation. */
export const MAX_RESOURCE_BYTES = 32 * 1024;

async function readResources(root: string, folder: string): Promise<SkillResource[]> {
  const resources: SkillResource[] = [];
  for (const dir of RESOURCE_DIRS) {
    const entries = await readdir(path.join(root, folder, dir), { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return [];
      throw new SkillFormatError(`${folder}/${dir}`, `讀不到資料夾：${error.message}`);
    });
    for (const entry of entries) {
      const relative = `${dir}/${entry.name}`;
      const source = `${folder}/${relative}`;
      if (!entry.isFile()) throw new SkillFormatError(source, "只能放檔案，不能再分資料夾");
      const buffer = await readFile(path.join(root, folder, relative));
      if (buffer.byteLength > MAX_RESOURCE_BYTES) {
        throw new SkillFormatError(source, `檔案超過 ${MAX_RESOURCE_BYTES / 1024} KB，請拆小`);
      }
      resources.push(parseResource(relative, buffer.toString("utf8"), `${folder}/SKILL.md`));
    }
  }
  return resources;
}

/**
 * Reads every `<dir>/SKILL.md` under `root`, with the files in its
 * `references/` and `assets/` folders. The skill's `name` must match its
 * folder, as in the Agent Skills convention, so a file cannot pose as another skill.
 */
export async function readSkills(root: string = SKILLS_DIR): Promise<Skill[]> {
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch (error) {
    throw new SkillFormatError(root, `讀不到技能資料夾：${(error as Error).message}`);
  }
  const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  const skills = await Promise.all(
    folders.map(async (folder) => {
      const file = path.join(root, folder, "SKILL.md");
      const markdown = await readFile(file, "utf8").catch(() => {
        throw new SkillFormatError(`${folder}/SKILL.md`, "找不到 SKILL.md");
      });
      const skill = parseSkill(markdown, `${folder}/SKILL.md`, await readResources(root, folder));
      if (skill.name !== folder) {
        throw new SkillFormatError(`${folder}/SKILL.md`, `name 是 ${skill.name}，必須和資料夾名稱 ${folder} 相同`);
      }
      return skill;
    }),
  );
  assertUniqueNames(skills);
  return skills;
}

let cached: Promise<Skill[]> | null = null;

/**
 * Production reads the files once per server instance. Development re-reads on
 * every call so an edited SKILL.md takes effect without a restart.
 */
export function loadSkills(): Promise<Skill[]> {
  if (process.env.NODE_ENV !== "production") return readSkills();
  if (!cached) {
    cached = readSkills().catch((error) => {
      cached = null;
      throw error;
    });
  }
  return cached;
}

/** The production skill source: `.github/skills` in the repo. */
export const repoSkillSource: SkillSource = { load: loadSkills };

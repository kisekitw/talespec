import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { SkillSource } from "@/features/facilitation/application/facilitator-turn";
import { assertUniqueNames, parseSkill, SkillFormatError, type Skill } from "@/features/facilitation/domain/skill";

/** Skills live in the repo so developers and the app read the same files. */
export const SKILLS_DIR = path.join(process.cwd(), ".github", "skills");

/**
 * Reads every `<dir>/SKILL.md` under `root`. The skill's `name` must match its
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
      const skill = parseSkill(markdown, `${folder}/SKILL.md`);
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

import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FACILITATION_PHASES } from "@/features/facilitation/domain/phase";
import { buildInstructions, SkillFormatError } from "@/features/facilitation/domain/skill";
import { readSkills } from "@/features/facilitation/infrastructure/skill-catalog";

async function tempSkills(files: Record<string, string>) {
  const root = await mkdtemp(path.join(os.tmpdir(), "skills-"));
  for (const [folder, text] of Object.entries(files)) {
    await mkdir(path.join(root, folder), { recursive: true });
    await writeFile(path.join(root, folder, "SKILL.md"), text);
  }
  return root;
}

const valid = (name: string) => `---\nname: ${name}\ndescription: d\nmetadata:\n  phases: all\n---\n內文\n`;

describe("repo skills in .github/skills", () => {
  it("all parse, and together cover every facilitation phase", async () => {
    const skills = await readSkills();
    expect(skills.map((skill) => skill.name)).toEqual(
      expect.arrayContaining(["talespec-facilitator", "talespec-story-map-workshop"]),
    );
    for (const phase of FACILITATION_PHASES) {
      expect(() => buildInstructions(skills, phase.id)).not.toThrow();
    }
  });

  it("feed the story-map method only in the map phase", async () => {
    const skills = await readSkills();
    expect(buildInstructions(skills, "map")).toContain('<skill name="talespec-story-map-workshop">');
    expect(buildInstructions(skills, "happy")).not.toContain('<skill name="talespec-story-map-workshop">');
  });
});

describe("readSkills", () => {
  it("reads one skill per folder", async () => {
    const root = await tempSkills({ alpha: valid("alpha"), beta: valid("beta") });
    expect((await readSkills(root)).map((skill) => skill.name)).toEqual(["alpha", "beta"]);
  });

  it("rejects a name that does not match its folder", async () => {
    const root = await tempSkills({ alpha: valid("beta") });
    await expect(readSkills(root)).rejects.toThrow(/資料夾名稱 alpha/);
  });

  it("rejects a folder without SKILL.md", async () => {
    const root = await tempSkills({ alpha: valid("alpha") });
    await mkdir(path.join(root, "empty"));
    await expect(readSkills(root)).rejects.toThrow(SkillFormatError);
  });

  it("rejects a missing skills folder", async () => {
    await expect(readSkills(path.join(os.tmpdir(), "no-such-skills-dir"))).rejects.toThrow(SkillFormatError);
  });
});

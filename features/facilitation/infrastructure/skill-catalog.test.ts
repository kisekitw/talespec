import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FACILITATION_PHASES } from "@/features/facilitation/domain/phase";
import { readFile } from "node:fs/promises";
import { buildInstructions, lintSkill, readSkillFile, SkillFormatError } from "@/features/facilitation/domain/skill";
import { MAX_RESOURCE_BYTES, readSkills } from "@/features/facilitation/infrastructure/skill-catalog";

/** Writes a skills folder: keys are paths under the root, e.g. `alpha/SKILL.md`. */
async function tempTree(files: Record<string, string>) {
  const root = await mkdtemp(path.join(os.tmpdir(), "skills-"));
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), text);
  }
  return root;
}

const tempSkills = (files: Record<string, string>) =>
  tempTree(Object.fromEntries(Object.entries(files).map(([folder, text]) => [`${folder}/SKILL.md`, text])));

const FACILITATOR = "facilitating-domain-storytelling";
const STORY_MAP = "mapping-user-stories";

const valid = (name: string) => `---\nname: ${name}\ndescription: d\nmetadata:\n  phases: all\n---\n內文\n`;

describe("repo skills in .github/skills", () => {
  it("all parse, and together cover every facilitation phase", async () => {
    const skills = await readSkills();
    expect(skills.map((skill) => skill.name)).toEqual(expect.arrayContaining([FACILITATOR, STORY_MAP]));
    for (const phase of FACILITATION_PHASES) {
      expect(() => buildInstructions(skills, phase.id)).not.toThrow();
    }
  });

  it("feed the story-map method only in the map phase", async () => {
    const skills = await readSkills();
    expect(buildInstructions(skills, "map")).toContain(`<skill name="${STORY_MAP}">`);
    expect(buildInstructions(skills, "happy")).not.toContain(`<skill name="${STORY_MAP}">`);
  });

  it("follow the Agent Skills specification and Anthropic's authoring best practices", async () => {
    for (const skill of await readSkills()) {
      expect({ skill: skill.name, problems: lintSkill(skill) }).toEqual({ skill: skill.name, problems: [] });
    }
  });

  it("bundle references, templates and examples the facilitator can open", async () => {
    const skills = await readSkills();
    const facilitator = skills.find((skill) => skill.name === FACILITATOR)!;
    expect(facilitator.resources.map((resource) => resource.path)).toEqual(
      expect.arrayContaining([
        "assets/requirement-template.md",
        "assets/sentence-template.md",
        "assets/session-summary-template.md",
        "references/conversation-protocol.md",
        "references/examples.md",
        "references/moderation-moves.md",
        "references/pictographic-grammar.md",
        "references/workshop-recipe.md",
      ]),
    );
    expect(buildInstructions(skills, "happy")).toContain("- references/pictographic-grammar.md：圖形文法 G1–G12 與良好寫法");
    const read = readSkillFile(skills, "happy", FACILITATOR, "references/pictographic-grammar.md");
    expect(read.found && read.content).toContain("## G5 一句話要完整");
  });

  it("explain every grammar rule the code checks, with the same enforcement", async () => {
    const reference = (await readSkills())
      .find((skill) => skill.name === FACILITATOR)!
      .resources.find((resource) => resource.path === "references/pictographic-grammar.md")!.content;
    const code = await readFile(path.join(process.cwd(), "features/domain-story/domain/grammar.ts"), "utf8");
    const checked = new Set([...code.matchAll(/rule: "(G\d+)"/g)].map((match) => match[1]));
    const explained = [...reference.matchAll(/^## (G\d+) /gm)].map((match) => match[1]);
    expect(explained).toEqual(Array.from({ length: 12 }, (_, n) => `G${n + 1}`));
    for (const rule of checked) expect(explained).toContain(rule);
    // Rules the code reports as "attention" stop a sentence from being drawn; the reference must say so.
    const blocking = new Set(
      [...code.matchAll(/rule: "(G\d+)",\s*severity: "attention"/g)].map((match) => match[1]),
    );
    for (const rule of explained) {
      const section = reference.split(new RegExp(`^## ${rule} `, "m"))[1]!.split(/^## /m)[0]!;
      expect({ rule, blocks: /擋下/.test(section) }).toEqual({ rule, blocks: blocking.has(rule!) });
    }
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

  it("loads the files in references/ and assets/ with their titles", async () => {
    const root = await tempTree({
      "alpha/SKILL.md": valid("alpha"),
      "alpha/references/grammar.md": "# 文法\nG1",
      "alpha/assets/template.md": "# 範本\n…",
    });
    const [skill] = await readSkills(root);
    expect(skill!.resources).toEqual([
      { path: "assets/template.md", title: "範本", content: "# 範本\n…" },
      { path: "references/grammar.md", title: "文法", content: "# 文法\nG1" },
    ]);
  });

  it("rejects nested folders, odd file names and oversized files", async () => {
    await expect(
      readSkills(await tempTree({ "alpha/SKILL.md": valid("alpha"), "alpha/references/deep/x.md": "# x" })),
    ).rejects.toThrow(/不能再分資料夾/);
    await expect(
      readSkills(await tempTree({ "alpha/SKILL.md": valid("alpha"), "alpha/references/Grammar.txt": "# x" })),
    ).rejects.toThrow(/references\/ 或 assets\//);
    await expect(
      readSkills(
        await tempTree({ "alpha/SKILL.md": valid("alpha"), "alpha/references/big.md": `# 大\n${"字".repeat(MAX_RESOURCE_BYTES)}` }),
      ),
    ).rejects.toThrow(/KB/);
  });

  it("treats a missing references/ as no files, but reports one it cannot read", async () => {
    expect((await readSkills(await tempSkills({ alpha: valid("alpha") })))[0]!.resources).toEqual([]);
    await expect(
      readSkills(await tempTree({ "alpha/SKILL.md": valid("alpha"), "alpha/references": "not a folder" })),
    ).rejects.toThrow(/讀不到資料夾/);
  });
});

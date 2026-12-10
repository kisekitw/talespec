import { describe, expect, it } from "vitest";
import { FACILITATION_PHASES } from "@/features/facilitation/domain/phase";
import {
  assertUniqueNames,
  lintSkill,
  parseResource,
  readSkillFile,
  RESOURCE_TOC_FROM_LINES,
  SKILL_BODY_MAX_LINES,
  buildInstructions,
  NoSkillForPhaseError,
  parseSkill,
  selectSkills,
  SkillFormatError,
  TOOL_CONTRACT,
  type Skill,
} from "@/features/facilitation/domain/skill";

function file(frontmatter: string, body = "照這個方法帶。") {
  return `---\n${frontmatter}\n---\n${body}\n`;
}

const base = file("name: base\ndescription: 基本帶法\nmetadata:\n  phases: all", "基本原則");
const mapOnly = file("name: map-only\ndescription: 地圖\nmetadata:\n  phases: map", "地圖五題");

describe("parseSkill", () => {
  it("reads name, description, phases and body", () => {
    expect(parseSkill(mapOnly, "x")).toEqual({ name: "map-only", description: "地圖", phases: ["map"], body: "地圖五題", resources: [] });
  });

  it("expands all to every phase in workshop order", () => {
    expect(parseSkill(base, "x").phases).toEqual(FACILITATION_PHASES.map((phase) => phase.id));
  });

  it("accepts a comma list, CRLF line endings and a BOM", () => {
    const text = "﻿" + file("name: two\ndescription: d\nmetadata:\n  phases: happy, scope").replace(/\n/g, "\r\n");
    expect(parseSkill(text, "x").phases).toEqual(["scope", "happy"]);
  });

  it.each([
    ["no frontmatter", "只有內文"],
    ["bad yaml", file("name: [oops\ndescription: d\nmetadata:\n  phases: all")],
    ["missing description", file("name: a\nmetadata:\n  phases: all")],
    ["uppercase name", file("name: Bad_Name\ndescription: d\nmetadata:\n  phases: all")],
    ["missing phases", file("name: a\ndescription: d")],
    ["unknown phase", file("name: a\ndescription: d\nmetadata:\n  phases: scope, later")],
    ["empty phases", file("name: a\ndescription: d\nmetadata:\n  phases: ' , '")],
    ["empty body", file("name: a\ndescription: d\nmetadata:\n  phases: all", "   ")],
  ])("rejects %s with the file name in the message", (_label, text) => {
    expect(() => parseSkill(text, "broken/SKILL.md")).toThrow(SkillFormatError);
    expect(() => parseSkill(text, "broken/SKILL.md")).toThrow(/broken\/SKILL\.md/);
  });
});

describe("selecting and building", () => {
  const skills: Skill[] = [parseSkill(mapOnly, "m"), parseSkill(base, "b")];

  it("puts all-phase skills first, then phase-specific ones", () => {
    expect(selectSkills(skills, "map").map((skill) => skill.name)).toEqual(["base", "map-only"]);
    expect(selectSkills(skills, "happy").map((skill) => skill.name)).toEqual(["base"]);
  });

  it("builds instructions from skill bodies plus the tool contract", () => {
    const text = buildInstructions(skills, "map");
    expect(text).toContain("基本原則");
    expect(text).toContain("地圖五題");
    expect(text.indexOf("基本原則")).toBeLessThan(text.indexOf("地圖五題"));
    expect(text.endsWith(TOOL_CONTRACT)).toBe(true);
    expect(buildInstructions(skills, "scope")).not.toContain("地圖五題");
  });

  it("changes when the skill text changes, with no code change", () => {
    const edited = [parseSkill(base.replace("基本原則", "新的帶法"), "b")];
    expect(buildInstructions(edited, "scope")).toContain("新的帶法");
    expect(buildInstructions(edited, "scope")).not.toContain("基本原則");
  });

  it("refuses a phase no skill covers", () => {
    expect(() => buildInstructions([parseSkill(mapOnly, "m")], "scope")).toThrow(NoSkillForPhaseError);
  });

  it("rejects duplicate names", () => {
    expect(() => assertUniqueNames([skills[1], skills[1]])).toThrow(SkillFormatError);
  });
});

describe("bundled files", () => {
  const withFiles = (body: string, files: Record<string, string>, description = "做某事。用在某個時候。") =>
    parseSkill(
      file(`name: s\ndescription: ${description}\nmetadata:\n  phases: all`, body),
      "s",
      Object.entries(files).map(([path, content]) => parseResource(path, content, "s")),
    );

  it("lists each file with its title after the skill body", () => {
    const skill = withFiles("看 [文法](references/grammar.md)", { "references/grammar.md": "# 文法 G1–G12\n…" });
    expect(buildInstructions([skill], "happy")).toContain("可讀取的檔案（用 readSkillFile 讀）：\n- references/grammar.md：文法 G1–G12");
  });

  it("opens only an indexed file of a skill for the current phase", () => {
    const skill = withFiles("看 [文法](references/grammar.md)", { "references/grammar.md": "# 文法\nG1" });
    expect(readSkillFile([skill], "happy", "s", "references/grammar.md")).toEqual({ found: true, content: "# 文法\nG1" });
    for (const path of ["../SKILL.md", "references/../SKILL.md", "/etc/passwd", "references/other.md"]) {
      expect(readSkillFile([skill], "happy", "s", path)).toEqual({ found: false, available: ["s references/grammar.md"] });
    }
    expect(readSkillFile([skill], "happy", "nobody", "references/grammar.md").found).toBe(false);
  });

  it("rejects files outside references/ or assets/, nested, or without a title", () => {
    expect(() => parseResource("scripts/run.md", "# x", "s")).toThrow(SkillFormatError);
    expect(() => parseResource("references/a/b.md", "# x", "s")).toThrow(SkillFormatError);
    expect(() => parseResource("references/../x.md", "# x", "s")).toThrow(SkillFormatError);
    expect(() => parseResource("references/x.md", "沒有標題", "s")).toThrow(/# 標題/);
  });

  it("lints against the Agent Skills spec and authoring best practices", () => {
    const clean = withFiles("看 [文法](references/grammar.md)", { "references/grammar.md": "# 文法" });
    expect(lintSkill(clean)).toEqual([]);

    expect(lintSkill(withFiles("內文", {}, "只說做什麼"))).toEqual(["description 要說明什麼時候用（寫「用在…」）"]);
    expect(lintSkill(withFiles("x\n".repeat(SKILL_BODY_MAX_LINES + 1), {}))[0]).toMatch(/超過 500 行/);
    expect(lintSkill(withFiles("看 [不存在](references/missing.md)", {}))).toEqual([
      "SKILL.md 連到不存在或不在規則內的檔案：references/missing.md",
    ]);
    expect(lintSkill(withFiles("沒有連結", { "references/orphan.md": "# 孤兒" }))).toEqual([
      "references/orphan.md 沒有從 SKILL.md 連過去",
    ]);
    expect(
      lintSkill(
        withFiles("看 [a](references/a.md) 和 [b](references/b.md)", {
          "references/a.md": "# A\n再看 [b](b.md)",
          "references/b.md": "# B",
        }),
      ),
    ).toEqual(["references/a.md 又連到其他檔案；參考檔只能從 SKILL.md 往下一層"]);
    const long = "# 長\n" + "一行\n".repeat(RESOURCE_TOC_FROM_LINES + 1);
    expect(lintSkill(withFiles("看 [長](references/long.md)", { "references/long.md": long }))[0]).toMatch(/目錄/);
    expect(lintSkill(withFiles("看 [長](references/long.md)", { "references/long.md": `# 長\n## 目錄\n${long}` }))).toEqual([]);
  });

  it("flags a reference that names another file in prose, reserved words and XML in the description", () => {
    const nested = "references/a.md 又連到其他檔案；參考檔只能從 SKILL.md 往下一層";
    expect(lintSkill(withFiles("看 [a](references/a.md)", { "references/a.md": "# A\n格式見 `assets/template.md`。" }))).toEqual([nested]);
    const pair = { "references/a.md": "# A\n細節見 b.md。", "references/b.md": "# B" };
    expect(lintSkill(withFiles("看 [a](references/a.md) 和 [b](references/b.md)", pair))).toEqual([nested]);
    // A source file named in an example is not a bundled file.
    expect(lintSkill(withFiles("看 [a](references/a.md)", { "references/a.md": "# A\n來源：quote-flow.md › 報價" }))).toEqual([]);
    expect(lintSkill(withFiles("內文", {}, "用 <tag> 做事。用在某時"))).toEqual(["description 不能有 XML 標籤"]);
    const reserved = parseSkill(file("name: claude-helper\ndescription: 做事。用在某時\nmetadata:\n  phases: all", "內文"), "x");
    expect(lintSkill(reserved)).toEqual(["name 不能用保留字 anthropic 或 claude"]);
  });

  it("tells the model to answer in Traditional Chinese, whatever the skills say", () => {
    expect(TOOL_CONTRACT).toContain("繁體中文");
  });

  it("ignores web links and in-page anchors when checking links", () => {
    expect(lintSkill(withFiles("看 [書](https://example.com) 和 [上面](#目的)", {}))).toEqual([]);
  });
});


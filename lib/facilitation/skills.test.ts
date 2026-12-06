import { describe, expect, it } from "vitest";
import { FACILITATION_PHASES } from "./guide";
import {
  assertUniqueNames,
  buildInstructions,
  isFacilitationPhase,
  NoSkillForPhaseError,
  parseSkill,
  selectSkills,
  SkillFormatError,
  TOOL_CONTRACT,
  type Skill,
} from "./skills";

function file(frontmatter: string, body = "照這個方法帶。") {
  return `---\n${frontmatter}\n---\n${body}\n`;
}

const base = file("name: base\ndescription: 基本帶法\nmetadata:\n  phases: all", "基本原則");
const mapOnly = file("name: map-only\ndescription: 地圖\nmetadata:\n  phases: map", "地圖五題");

describe("parseSkill", () => {
  it("reads name, description, phases and body", () => {
    expect(parseSkill(mapOnly, "x")).toEqual({ name: "map-only", description: "地圖", phases: ["map"], body: "地圖五題" });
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

  it("recognises phase ids only", () => {
    expect(isFacilitationPhase("map")).toBe(true);
    expect(isFacilitationPhase("later")).toBe(false);
    expect(isFacilitationPhase(undefined)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { addSource, linkPassage } from "@/features/requirement-sources/domain/review";
import { workshops } from "@/features/workshop/domain/catalog";
import type { Workshop } from "@/features/workshop/domain/workshop";
import { buildPlanningDocument, placeOfSentence, planningDocument, renderPlanningMarkdown } from "./planning";

const now = new Date("2026-12-09T01:00:00Z");
const metropolis = workshops.find((workshop) => workshop.id === "metropolis")!;

function section(markdown: string, start: string, end?: string): string {
  const from = markdown.indexOf(start);
  expect(from, start).toBeGreaterThanOrEqual(0);
  const rest = markdown.slice(from + start.length);
  if (!end) return rest;
  const to = rest.indexOf(end);
  expect(to, `${start} before ${end}`).toBeGreaterThanOrEqual(0);
  return rest.slice(0, to);
}

function idsIn(workshop: Workshop): Set<string> {
  return new Set(workshop.stories.flatMap((story) => story.sentences.map((sentence) => sentence.id)));
}

describe.each([metropolis])("planning document for $id", (workshop) => {
  const known = idsIn(workshop);
  const planning = planningDocument(workshop);
  const markdown = renderPlanningMarkdown(planning, workshop, now);

  it("traces every item to a sentence that exists", () => {
    const items = [
      ...planning.useCases,
      ...planning.acceptanceCriteria,
      ...planning.testCases,
      ...planning.functionalRequirements,
      ...planning.willNotDo,
      ...planning.notThisRelease,
      ...planning.scopeNotes,
    ];
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.sentenceIds.length, item.heading).toBeGreaterThan(0);
      for (const id of item.sentenceIds) expect(known.has(id), `${item.heading} → ${id}`).toBe(true);
    }
  });

  it("keeps the meeting headings, and leaves non-functional requirements unrecorded", () => {
    for (const heading of ["## 用例（UC）", "## 驗收條件（AC）", "## 測試案例（TC）", "## 功能需求（FR）", "## 非功能需求（NFR）", "## 不在範圍內", "### 系統不做", "### 本版不做", "### 範圍註記"]) {
      expect(markdown).toContain(heading);
    }
    expect(planning.nonFunctionalRequirements).toEqual([]);
    expect(section(markdown, "## 非功能需求（NFR）", "## 不在範圍內")).toContain("尚未記錄");
    expect(section(markdown, "### 系統不做", "### 本版不做")).toContain("沒有。");
  });

  it("lists scope notes as 範圍註記 and later releases as 本版不做", () => {
    const notes = section(markdown, "### 範圍註記");
    for (const note of workshop.map.keptWithPeople) expect(notes).toContain(note.sentenceId);
    expect(notes).toContain("範圍註記");
    const later = section(markdown, "### 本版不做", "### 範圍註記");
    for (const item of planning.notThisRelease) {
      expect(later).toContain(item.heading);
      expect(item.release === "步行骨架", item.heading).toBe(false);
    }
  });
});

describe("metropolis planning file details", () => {
  const planning = planningDocument(metropolis);
  const markdown = buildPlanningDocument(metropolis, now).content;

  it("uses the focus story as the use-case example and keeps unplaced sentences", () => {
    expect(planning.useCases[0]?.id).toBe("M2");
    expect(placeOfSentence(metropolis, "M2-6")).toBe("system");
    const usecase = section(markdown, "## 用例（UC）", "## 驗收條件（AC）");
    expect(usecase.indexOf("M2-1")).toBeLessThan(usecase.indexOf("M1-1"));
    expect(usecase).toContain("M2-6");
    expect(usecase).toContain("（系統）");
    expect(placeOfSentence(metropolis, "M1-2")).toBe("unplaced");
    expect(usecase).toContain("M1-2");
    expect(usecase).toContain("（尚未放上故事地圖）");
  });

  it("traces the acceptance example to M2-6 and leaves it unagreed", () => {
    const rule = planning.acceptanceCriteria.find((item) => item.id === "R-count");
    const example = planning.acceptanceCriteria.find((item) => item.id === "EX-3of2");
    expect(rule?.sentenceIds).toEqual(["M2-6"]);
    expect(example?.status).toBe("結果未定");
    expect(example?.parentId).toBe("R-count");
    const acceptance = section(markdown, "## 驗收條件（AC）", "## 測試案例（TC）");
    expect(acceptance).toContain("想買的張數，等於被鎖住的座位數。");
    expect(acceptance).toContain("想買 3 張，只剩 2 席");
  });

  it("traces the test example to M2-6 and names the feature file", () => {
    const scenario = planning.testCases.find((item) => item.id === "SC-EX-3of2");
    expect(scenario?.sentenceIds).toEqual(["M2-6"]);
    expect(scenario?.status).toBe("結果未定");
    expect(planning.testCases[0]?.id).toBe("SC-EX-3of2");
    const tests = section(markdown, "## 測試案例（TC）", "## 功能需求（FR）");
    expect(tests).toContain("features/metropolis.feature");
    expect(tests).toContain("M2-6");
  });

  it("lists kite steps, including a step with no stories, and sea-level stories", () => {
    const plan = planning.functionalRequirements.find((item) => item.id === "MS-plan");
    const lock = planning.functionalRequirements.find((item) => item.id === "US-lock");
    expect(plan?.level).toBe("風箏");
    expect(plan?.sentenceIds).toEqual(["M2-2"]);
    expect(lock?.level).toBe("海平面");
    expect(lock?.parentId).toBe("MS-mark");
    expect(lock?.sentenceIds).toEqual(["M2-6"]);
    const later = section(markdown, "### 本版不做", "### 範圍註記");
    expect(later).toContain("自動鎖定可用座位");
    expect(later).not.toContain("標記已售");
    const functional = section(markdown, "## 功能需求（FR）", "## 非功能需求（NFR）");
    expect(functional).toContain("標記已售");
    expect(functional).toContain("自動鎖定可用座位");
  });
});

describe("metropolis planning file", () => {
  const planning = planningDocument(metropolis);
  const markdown = renderPlanningMarkdown(planning, metropolis, now);

  it("marks an open story 待確認 and a user story on a draft map 草案", () => {
    const open = planning.functionalRequirements.find((item) => item.id === "US-none");
    const agreed = planning.functionalRequirements.find((item) => item.id === "US-search");
    expect(open?.status).toBe("待確認");
    expect(agreed?.status).toBe("草案");
    expect(markdown).toContain("故事地圖還是草案");
    const notes = section(markdown, "### 範圍註記");
    expect(notes).toContain("M2-1");
    expect(notes).toContain("M3-4");
  });
});

describe("planning file safety", () => {
  it("does not copy the transcript or a passage body", () => {
    const token = "PASSAGE-BODY-SECRET-TOKEN";
    const transcript = "TRANSCRIPT-SECRET-TOKEN";
    const linked = linkPassage(
      addSource(
        { ...metropolis, transcript: [{ id: "secret", role: "expert", text: transcript }] },
        {
          id: "src",
          name: "售票需求.md",
          kind: "markdown",
          importedAt: "",
          passages: [{ id: "src-p1", sourceId: "src", locator: { kind: "markdown", headingPath: ["標成已售"], line: 12 }, text: token }],
        },
      ),
      "src-p1",
      "M2-6",
    );
    const markdown = buildPlanningDocument(linked, now).content;
    expect(markdown).not.toContain(token);
    expect(markdown).not.toContain(transcript);
    expect(markdown).toContain("售票需求.md › 標成已售 · 第 12 行");
  });

  it("flattens a sentence so a pipe or a new line cannot break the table", () => {
    const copy = structuredClone(metropolis);
    const sentence = copy.stories.flatMap((story) => story.sentences).find((item) => item.id === "M2-2")!;
    sentence.natural = "價格|期數\n=SUM(1)";
    const markdown = buildPlanningDocument(copy, now).content;
    expect(markdown).toContain("價格\\|期數 =SUM(1)");
    expect(markdown.match(/^## 用例（UC）$/gm)).toHaveLength(1);
  });

  it("marks a sentence that is both on a system step and a scope note as a conflict", () => {
    const copy = structuredClone(metropolis);
    copy.map.keptWithPeople.push({ sentenceId: "M2-6", reason: "測試用的衝突。" });
    expect(placeOfSentence(copy, "M2-6")).toBe("conflict");
    expect(buildPlanningDocument(copy, now).content).toContain("（互相矛盾）");
  });

  it("lists a step the map says the system does not support under 系統不做, not under 功能需求", () => {
    const copy = structuredClone(metropolis);
    const step = copy.map.backbones.flatMap((backbone) => backbone.steps).find((item) => item.id === "MS-plan")!;
    step.systemSupported = false;
    const planning = planningDocument(copy);
    expect(planning.willNotDo.some((item) => item.id === "MS-plan" && item.status === "已排除")).toBe(true);
    expect(planning.functionalRequirements.some((item) => item.id === "MS-plan")).toBe(false);
    const markdown = renderPlanningMarkdown(planning, copy, now);
    expect(section(markdown, "### 系統不做", "### 本版不做")).toContain("拿出這一場的座位表");
  });
});

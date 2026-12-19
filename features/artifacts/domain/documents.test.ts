import { describe, expect, it } from "vitest";
import { addSource, linkPassage } from "@/features/requirement-sources/domain/review";
import { featureFile } from "@/features/scenarios/domain/gherkin";
import { scenarioStatus } from "./status";
import { workshops } from "@/features/workshop/domain/catalog";
import type { Workshop } from "@/features/workshop/domain/workshop";
import { archiveName, buildArtifacts, buildBacklog, buildGlossary, buildSummary, buildTraceIndex, openItems } from "./documents";

const now = new Date("2026-12-09T01:00:00Z");

/** Minimal RFC 4180 reader for checking our own output. */
function readCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const body = text.replace(/^﻿/, "");
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index]!;
    if (quoted) {
      if (char === '"' && body[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\r" && body[index + 1] === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      index += 1;
    } else field += char;
  }
  return rows;
}

const sentenceIds = (workshop: Workshop) => new Set(workshop.stories.flatMap((story) => story.sentences.map((sentence) => sentence.id)));

describe.each(workshops.map((workshop) => [workshop.id, workshop] as const))("artifacts for %s", (_id, workshop) => {
  const known = sentenceIds(workshop);

  it("produce the summary, backlog, glossary, feature file, and trace index", () => {
    expect(buildArtifacts(workshop, now).map((file) => file.path)).toEqual([
      "summary.md",
      "planning.md",
      "backlog.md",
      "backlog.csv",
      "glossary.md",
      `features/${workshop.id}.feature`,
      "trace.csv",
    ]);
  });

  it("trace every backlog item to sentences that exist", () => {
    const [, csvFile] = buildBacklog(workshop);
    const [header, ...rows] = readCsv(csvFile!.content);
    expect(header).toEqual(["順序", "釋出", "活動", "項目", "類型", "狀態", "實例對照", "來源句子", "需求來源"]);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const ids = row[7]!.split("；").map((entry) => entry.split(" ")[0]!);
      expect(ids.length, row[3]).toBeGreaterThan(0);
      for (const id of ids) expect(known.has(id), `${row[3]} → ${id}`).toBe(true);
    }
  });

  it("trace every story, rule, example, and scenario to sentences that exist", () => {
    const [header, ...rows] = readCsv(buildTraceIndex(workshop).content);
    expect(header).toEqual(["類型", "代號", "名稱", "狀態", "來源句子", "需求來源"]);
    expect(new Set(rows.map((row) => row[0]))).toEqual(new Set(["使用者故事", "規則", "例子", "情境"]));
    for (const row of rows) {
      const ids = row[4]!.split(" ").filter(Boolean);
      expect(ids.length, `${row[0]} ${row[1]}`).toBeGreaterThan(0);
      for (const id of ids) expect(known.has(id), `${row[1]} → ${id}`).toBe(true);
    }
  });

  it("list every role, system, and work object the sentences use, including linked objects", () => {
    const glossary = buildGlossary(workshop).content;
    for (const story of workshop.stories) {
      for (const sentence of story.sentences) {
        const used = [
          story.actors.find((actor) => actor.id === sentence.actorId)?.name,
          story.objects.find((object) => object.id === sentence.objectId)?.name,
          story.actors.find((actor) => actor.id === sentence.receiverId)?.name,
          ...sentence.links.map((link) => story.objects.find((object) => object.id === link.objectId)?.name),
        ].filter((name): name is string => Boolean(name));
        for (const name of used) expect(glossary, `${sentence.id} uses ${name}`).toContain(`| ${name} |`);
      }
    }
  });

  it("mark every item that is not settled, and list it as undecided", () => {
    const [header, ...rows] = readCsv(buildTraceIndex(workshop).content);
    const statusColumn = header!.indexOf("狀態");
    const allowed = ["已確認", "已同意", "草案", "待確認", "主持人提議", "結果未定", "未標同意"];
    for (const row of rows) expect(allowed).toContain(row[statusColumn]);
  });

  it("list each term once, with the sentence where it first appears", () => {
    const glossary = buildGlossary(workshop).content;
    const rows = glossary.split("\n").filter((line) => line.startsWith("| ") && !line.startsWith("| 詞") && !line.startsWith("| ---"));
    const keys = rows.map((line) => line.split(" | ").slice(0, 3).join("|"));
    expect(new Set(keys).size).toBe(keys.length);
    for (const line of rows) expect(known.has(line.split(" | ")[4]!.split(" ")[0]!)).toBe(true);
  });

  it("mark each scenario's status in the feature file as a comment, and change nothing else", () => {
    const feature = buildArtifacts(workshop, now).find((file) => file.path.endsWith(".feature"))!.content;
    expect(feature.match(/^\s*# 狀態：/gm)).toHaveLength(workshop.scenarios.length);
    for (const scenario of workshop.scenarios) expect(feature).toContain(`# 狀態：${scenarioStatus(workshop, scenario)}`);
    // Same Gherkin otherwise (indentation of the first scenario aside).
    const lines = (text: string) => text.split("\n").map((line) => line.trimStart());
    const withoutStatus = lines(feature).filter((line) => !line.startsWith("# 狀態："));
    expect(withoutStatus).toEqual(lines(featureFile(workshop.title, workshop.scenarios)));
  });

  it("summarise counts that match the workshop", () => {
    const summary = buildSummary(workshop, now).content;
    const total = workshop.stories.reduce((sum, story) => sum + story.sentences.length, 0);
    expect(summary).toContain(`共 ${workshop.stories.length} 則故事、${total} 句。`);
    expect(summary).toContain("產出時間：2026-12-09 09:00（台北時間）");
    for (const scenario of workshop.scenarios) expect(summary).toContain(scenario.title);
  });
});

describe("a workshop whose story map is still a draft", () => {
  const draft = workshops.find((workshop) => workshop.map.status !== "confirmed")!;

  it("is the metropolis demo", () => {
    expect(draft.id).toBe("metropolis");
  });

  it("never presents its backlog as agreed", () => {
    const [markdown, csvFile] = buildBacklog(draft);
    expect(markdown!.content).toContain("**故事地圖還是草案**");
    expect(markdown!.content).not.toContain("由上到下是建議的實作順序");
    const [header, ...rows] = readCsv(csvFile!.content);
    const status = header!.indexOf("狀態");
    for (const row of rows) expect(["草案", "待確認", "主持人提議"]).toContain(row[status]);
  });

  it("lists the draft map, open stories, and examples without a result as undecided", () => {
    const open = openItems(draft);
    expect(open[0]).toMatch(/^故事地圖還是草案/);
    for (const story of draft.map.backbones.flatMap((backbone) => backbone.steps.flatMap((step) => step.stories))) {
      if (story.tag === "OPEN") expect(open).toContain(`使用者故事「${story.title}」：待確認`);
    }
    const pending = draft.exampleMaps.flatMap((map) => map.examples).filter((example) => !example.then.length);
    expect(pending.length).toBeGreaterThan(0);
    for (const example of pending) expect(open.some((item) => item.includes(`「${example.title}」：結果還沒決定`))).toBe(true);
    expect(buildSummary(draft, now).content).toContain("**故事地圖還是草案。**");
  });

  it("marks scenarios whose example has no result as 結果未定 in the trace index", () => {
    const [header, ...rows] = readCsv(buildTraceIndex(draft).content);
    const scenarios = rows.filter((row) => row[0] === "情境");
    const pending = draft.scenarios.filter((scenario) => !scenario.then.length).map((scenario) => scenario.id);
    for (const row of scenarios.filter((item) => pending.includes(item[1]!))) expect(row[header!.indexOf("狀態")]).toBe("結果未定");
  });
});

describe("free text that looks like Markdown", () => {
  it("cannot start a heading or list of its own in the summary", () => {
    const base = structuredClone(workshops.find((workshop) => workshop.id === "metropolis")!);
    base.exampleMaps[0]!.questions.push({ id: "q-evil", text: "@SUM(1)\n\n## 檔案\n- 這是注入的已同意項目", tag: "OPEN" });
    const summary = buildSummary(base, now).content;
    expect(summary.match(/^## 檔案$/gm)).toHaveLength(1);
    expect(summary).toContain("@SUM(1) ## 檔案 - 這是注入的已同意項目");
  });
});

describe("a large workshop", () => {
  it("builds every artifact quickly", () => {
    const base = structuredClone(workshops.find((workshop) => workshop.id === "metropolis")!);
    const story = base.stories[0]!;
    const template = story.sentences[0]!;
    story.sentences = Array.from({ length: 200 }, (_, index) => ({ ...template, id: `big-${index}`, number: index + 1, natural: `第 ${index} 句：業務員依價格算月付。` }));
    base.sources = [
      {
        id: "src",
        name: "大.md",
        kind: "markdown",
        importedAt: "",
        passages: Array.from({ length: 900 }, (_, index) => ({
          id: `src-p${index}`,
          sourceId: "src",
          locator: { kind: "markdown" as const, headingPath: [], line: index + 1 },
          text: `需求 ${index}：業務員依價格、期數和利率算出合約的月付。`,
        })),
      },
    ];
    const started = performance.now();
    buildArtifacts(base, now);
    openItems(base);
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("artifacts with requirement sources", () => {
  const base = structuredClone(workshops.find((workshop) => workshop.id === "metropolis")!);
  const linked = linkPassage(
    addSource(base, {
      id: "src",
      name: "售票需求.md",
      kind: "markdown",
      importedAt: "",
      passages: [
        { id: "src-p1", sourceId: "src", locator: { kind: "markdown", headingPath: ["標成已售"], line: 12 }, text: "收銀員把位子標成已售。" },
        { id: "src-p2", sourceId: "src", locator: { kind: "markdown", headingPath: [], line: 20 }, text: "還沒看過。" },
      ],
    }),
    "src-p1",
    "M2-6",
  );

  it("name the passage behind each item in the backlog, Gherkin, and trace index", () => {
    const files = buildArtifacts(linked, now);
    const label = "售票需求.md › 標成已售 · 第 12 行";
    expect(files.find((file) => file.path === "backlog.md")!.content).toContain(label);
    expect(files.find((file) => file.path.endsWith(".feature"))!.content).toContain("@source:src-p1");
    expect(files.find((file) => file.path === "trace.csv")!.content).toContain(label);
  });

  it("list unreviewed passages among the things not yet decided", () => {
    expect(openItems(linked)).toContain("需求資料：還有 1 段沒有對應到句子，也沒有標成無關");
    expect(buildSummary(linked, now).content).toContain("已對應到句子 1 段");
  });
});

describe("archive name", () => {
  it("uses the workshop id and the Taipei date", () => {
    expect(archiveName(workshops[0]!, new Date("2026-12-08T17:00:00Z"))).toBe(`talespec-${workshops[0]!.id}-20261209.zip`);
  });
});

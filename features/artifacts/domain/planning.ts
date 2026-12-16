import { oneLine, stamp, table } from "@/features/artifacts/domain/format";
import {
  exampleStatus,
  mapIsDraft,
  ruleStatus,
  scenarioStatus,
  stepStatus,
  userStoryStatus,
  type ItemStatus,
} from "@/features/artifacts/domain/status";
import type { DomainStory, Sentence } from "@/features/domain-story/domain/model";
import type { ExampleCard, EmRule } from "@/features/example-mapping/domain/model";
import { passagesBehind } from "@/features/requirement-sources/domain/review";
import type { Scenario } from "@/features/scenarios/domain/model";
import type { MapStep, UserStory } from "@/features/story-map/domain/model";
import { planWorkshop, type Slice, type SliceItem } from "@/features/story-map/domain/plan";
import type { Workshop } from "@/features/workshop/domain/workshop";

export type PlanningStatus = ItemStatus | "記在句子表" | "範圍註記" | "已排除" | "尚未決定";

export type StepPlace = "system" | "people" | "unplaced" | "conflict";

export type PlanningItem = {
  id: string;
  parentId?: string;
  heading: string;
  lines: string[];
  status: PlanningStatus;
  sentenceIds: string[];
  level?: "風箏" | "海平面";
  release?: string;
};

export type PlanningDocument = {
  useCases: PlanningItem[];
  acceptanceCriteria: PlanningItem[];
  testCases: PlanningItem[];
  functionalRequirements: PlanningItem[];
  nonFunctionalRequirements: PlanningItem[];
  willNotDo: PlanningItem[];
  notThisRelease: PlanningItem[];
  scopeNotes: PlanningItem[];
};

const PLACE_LABEL: Record<StepPlace, string> = {
  system: "系統",
  people: "人",
  unplaced: "尚未放上故事地圖",
  conflict: "互相矛盾",
};

type Indexed = { sentence: Sentence; story: DomainStory };

function indexSentences(workshop: Workshop): Map<string, Indexed> {
  return new Map(
    workshop.stories.flatMap((story) => story.sentences.map((sentence) => [sentence.id, { sentence, story }] as const)),
  );
}

function knownIds(workshop: Workshop): Set<string> {
  return new Set(workshop.stories.flatMap((story) => story.sentences.map((sentence) => sentence.id)));
}

/** Passage labels only. The passage body is never copied into the planning file. */
function sourceLabels(workshop: Workshop, sentenceIds: string[]): string {
  return passagesBehind(workshop, sentenceIds)
    .map((passage) => passage.label)
    .join("；");
}

function keptIds(existing: Set<string>, ids: string[]): string[] {
  return ids.filter((id) => existing.has(id));
}

function stepsOf(workshop: Workshop): MapStep[] {
  return workshop.map.backbones.flatMap((backbone) => backbone.steps);
}

function storiesOf(workshop: Workshop): UserStory[] {
  return stepsOf(workshop).flatMap((step) => step.stories);
}

export function placeOfSentence(workshop: Workshop, sentenceId: string): StepPlace {
  const system = new Set<string>();
  const people = new Set<string>();
  for (const step of stepsOf(workshop)) {
    const bucket = step.systemSupported ? system : people;
    for (const id of step.sourceSentenceIds) bucket.add(id);
  }
  for (const note of workshop.map.keptWithPeople) people.add(note.sentenceId);
  const inSystem = system.has(sentenceId);
  const inPeople = people.has(sentenceId);
  if (inSystem && inPeople) return "conflict";
  if (inSystem) return "system";
  if (inPeople) return "people";
  return "unplaced";
}

function focusIds(workshop: Workshop): Set<string> {
  const focus = workshop.stories.find((story) => story.id === workshop.focusStoryId) ?? workshop.stories[0];
  return new Set(focus?.sentences.map((sentence) => sentence.id) ?? []);
}

function focusFirst<T>(workshop: Workshop, items: T[], idsOf: (item: T) => string[]): T[] {
  const focus = focusIds(workshop);
  const hits: T[] = [];
  const rest: T[] = [];
  for (const item of items) {
    (idsOf(item).some((id) => focus.has(id)) ? hits : rest).push(item);
  }
  return [...hits, ...rest];
}

function relatedTitles(workshop: Workshop, story: DomainStory): string[] {
  const titles = new Set<string>();
  const byId = new Map(workshop.stories.map((item) => [item.id, item]));
  const named = (id: string | undefined) => {
    const other = id ? byId.get(id) : undefined;
    if (other && other.id !== story.id) titles.add(other.title);
  };
  named(story.referenceStoryId);
  for (const link of workshop.refinements) {
    if (link.childStoryId === story.id) named(link.parentStoryId);
    if (link.parentStoryId === story.id) named(link.childStoryId);
  }
  for (const other of workshop.stories) {
    if (other.referenceStoryId === story.id) titles.add(other.title);
  }
  return [...titles];
}

function releaseName(slices: Slice[], itemId: string): string {
  return slices.find((slice) => slice.items.some((item) => item.id === itemId))?.name ?? "";
}

function joinLines(lines: string[]): string {
  return lines.map(oneLine).filter(Boolean).join("；");
}

export function planningDocument(workshop: Workshop): PlanningDocument {
  const existing = knownIds(workshop);
  const index = indexSentences(workshop);
  const slices = planWorkshop(workshop).slices;
  const steps = stepsOf(workshop);
  const stepById = new Map(steps.map((step) => [step.id, step]));

  const useCases = focusFirst(workshop, workshop.stories, (story) => story.sentences.map((sentence) => sentence.id)).map((story) => {
    const sentenceIds = story.sentences.map((sentence) => sentence.id);
    const related = relatedTitles(workshop, story);
    const scope = `${story.scope.granularityLabel} · ${story.scope.pointInTime}`;
    const heading = related.length ? `${story.title}（${scope}；相關：${related.join("、")}）` : `${story.title}（${scope}）`;
    return {
      id: story.id,
      heading,
      status: "記在句子表" as const,
      sentenceIds,
      lines: story.sentences.map((sentence) => `${oneLine(sentence.natural)}（${PLACE_LABEL[placeOfSentence(workshop, sentence.id)]}）`),
    };
  });

  const acceptanceCriteria: PlanningItem[] = [];
  const maps = focusFirst(workshop, workshop.exampleMaps, (map) => map.sentenceIds);
  for (const map of maps) {
    const sentenceIds = keptIds(existing, map.sentenceIds);
    for (const rule of map.rules) {
      acceptanceCriteria.push({
        id: rule.id,
        heading: oneLine(rule.text),
        status: ruleStatus(rule),
        sentenceIds,
        lines: [],
      });
      for (const example of map.examples.filter((item) => item.ruleId === rule.id)) {
        acceptanceCriteria.push(exampleItem(example, rule, sentenceIds));
      }
    }
  }

  const testCases = focusFirst(workshop, workshop.scenarios, (scenario) => scenario.sentenceIds).map((scenario) => scenarioItem(workshop, scenario, existing));

  const functionalRequirements: PlanningItem[] = [];
  for (const step of steps) {
    if (!step.systemSupported) continue;
    const sentenceIds = keptIds(existing, step.sourceSentenceIds);
    const stepRelease = releaseName(slices, `step:${step.id}`) || "步行骨架";
    functionalRequirements.push({
      id: step.id,
      heading: step.title,
      status: stepStatus(workshop),
      sentenceIds,
      level: "風箏",
      release: stepRelease,
      lines: [],
    });
    const stories = [...step.stories].sort((a, b) => a.thinRank - b.thinRank || a.priority - b.priority || a.id.localeCompare(b.id));
    for (const story of stories) {
      functionalRequirements.push(storyItem(workshop, step, story, slices, existing));
    }
  }

  const willNotDo: PlanningItem[] = steps
    .filter((step) => !step.systemSupported)
    .map((step) => ({
      id: step.id,
      heading: step.title,
      status: "已排除" as const,
      sentenceIds: keptIds(existing, step.sourceSentenceIds),
      lines: ["故事地圖標成不由系統支援"],
    }))
    .filter((item) => item.sentenceIds.length > 0);

  const notThisRelease: PlanningItem[] = slices
    .filter((slice) => slice.index > 1)
    .flatMap((slice) => slice.items)
    .filter((item) => {
      const step = stepById.get(item.stepId);
      return step?.systemSupported !== false;
    })
    .map((item) => laterItem(workshop, item, slices, existing))
    .filter((item) => item.sentenceIds.length > 0);

  const scopeNotes: PlanningItem[] = workshop.map.keptWithPeople.flatMap((note) => {
    const found = index.get(note.sentenceId);
    if (!found) return [];
    return [
      {
        id: `scope:${note.sentenceId}`,
        heading: oneLine(found.sentence.natural),
        status: "範圍註記" as const,
        sentenceIds: [note.sentenceId],
        lines: [oneLine(note.reason)],
      },
    ];
  });

  return {
    useCases,
    acceptanceCriteria,
    testCases,
    functionalRequirements,
    nonFunctionalRequirements: [],
    willNotDo,
    notThisRelease,
    scopeNotes,
  };
}

function exampleItem(example: ExampleCard, rule: EmRule, sentenceIds: string[]): PlanningItem {
  return {
    id: example.id,
    parentId: rule.id,
    heading: oneLine(example.title),
    status: exampleStatus(example),
    sentenceIds,
    lines: [joinLines(example.given), oneLine(example.when), joinLines(example.then)],
  };
}

function scenarioItem(workshop: Workshop, scenario: Scenario, existing: Set<string>): PlanningItem {
  const lines = [joinLines(scenario.given), oneLine(scenario.when), joinLines(scenario.then)];
  if (scenario.exampleId) lines.push(`例子：${scenario.exampleId}`);
  return {
    id: scenario.id,
    heading: scenario.title,
    status: scenarioStatus(workshop, scenario),
    sentenceIds: keptIds(existing, scenario.sentenceIds),
    lines,
  };
}

function storyItem(workshop: Workshop, step: MapStep, story: UserStory, slices: Slice[], existing: Set<string>): PlanningItem {
  return {
    id: story.id,
    parentId: step.id,
    heading: story.title,
    status: userStoryStatus(workshop, story),
    sentenceIds: keptIds(existing, story.sourceSentenceIds),
    level: "海平面",
    release: releaseName(slices, story.id),
    lines: [oneLine(story.text)],
  };
}

function laterItem(workshop: Workshop, item: SliceItem, slices: Slice[], existing: Set<string>): PlanningItem {
  const story = storiesOf(workshop).find((candidate) => candidate.id === item.id);
  return {
    id: item.id,
    heading: item.title,
    status: story ? userStoryStatus(workshop, story) : stepStatus(workshop),
    sentenceIds: keptIds(existing, item.sourceSentenceIds),
    release: releaseName(slices, item.id),
    lines: story ? [oneLine(story.text)] : [],
  };
}

function roots(items: PlanningItem[]): PlanningItem[] {
  return items.filter((item) => !item.parentId);
}

function children(items: PlanningItem[], parentId: string): PlanningItem[] {
  return items.filter((item) => item.parentId === parentId);
}

function orEmpty(rows: string[][], headers: string[], empty: string): string[] {
  return rows.length ? ["", table(headers, rows), ""] : ["", empty, ""];
}

export function renderPlanningMarkdown(planning: PlanningDocument, workshop: Workshop, now: Date): string {
  const lines = [
    `# ${oneLine(workshop.title)}：規劃文件`,
    "",
    `產出時間：${stamp(now)}（台北時間）。句子表是依據。只有「已確認」和「已同意」代表領域專家同意了。`,
    "",
    "## 用例（UC）",
    "",
    "第一則是例子。每一句都標著它在故事地圖上的位置。",
    ...renderUseCases(planning.useCases, workshop),
    "## 驗收條件（AC）",
    "",
    "第一則是例子。規則底下是例子。",
    ...renderAcceptance(planning.acceptanceCriteria, workshop),
    "## 測試案例（TC）",
    "",
    `第一則是例子。Gherkin 檔案是 features/${workshop.id}.feature。`,
    ...renderTests(planning.testCases, workshop),
    "## 功能需求（FR）",
    "",
    "風箏是系統要做的活動，海平面是活動下面的使用者故事。這是它們在故事地圖上的位置。",
    ...(mapIsDraft(workshop) ? ["", `故事地圖還是草案。${oneLine(workshop.map.statusNote)}`] : []),
    ...renderFunctional(planning.functionalRequirements, workshop),
    "## 非功能需求（NFR）",
    "",
    planning.nonFunctionalRequirements.length ? renderQualities(planning.nonFunctionalRequirements, workshop) : "尚未記錄",
    "",
    "## 不在範圍內",
    "",
    "分成兩種，再加上還沒決定的範圍註記。系統不做是系統不會做的事。本版不做是不在步行骨架這一版、以後也許會做的事，功能需求裡仍看得到。範圍註記不是已排除。",
    "",
    "### 系統不做",
    ...orEmpty(
      planning.willNotDo.map((item) => [item.heading, item.status, item.sentenceIds.join("、"), joinLines(item.lines)]),
      ["項目", "狀態", "來源句子", "說明"],
      "沒有。",
    ),
    "### 本版不做",
    ...orEmpty(
      planning.notThisRelease.map((item) => [item.heading, item.status, item.release ?? "", item.sentenceIds.join("、"), joinLines(item.lines)]),
      ["項目", "狀態", "釋出", "來源句子", "內容"],
      "沒有。",
    ),
    "### 範圍註記",
    ...orEmpty(
      planning.scopeNotes.map((item) => [item.sentenceIds.join("、"), item.heading, joinLines(item.lines), item.status]),
      ["來源句子", "內容", "原因", "狀態"],
      "沒有。",
    ),
  ];
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n")}\n`;
}

function renderUseCases(items: PlanningItem[], workshop: Workshop): string[] {
  const rows = items.flatMap((item) =>
    item.sentenceIds.map((id, index) => [
      item.heading,
      item.status,
      id,
      item.lines[index] ?? "",
      sourceLabels(workshop, [id]),
    ]),
  );
  return orEmpty(rows, ["用例", "狀態", "句子", "內容", "需求來源"], "沒有。");
}

function renderAcceptance(items: PlanningItem[], workshop: Workshop): string[] {
  const rows = roots(items).flatMap((rule) => {
    const examples = children(items, rule.id);
    const source = sourceLabels(workshop, rule.sentenceIds);
    const sentences = rule.sentenceIds.join("、");
    if (!examples.length) return [[rule.heading, rule.status, "", "", "", "", "", sentences, source]];
    return examples.map((example) => [
      rule.heading,
      rule.status,
      example.heading,
      example.status,
      example.lines[0] ?? "",
      example.lines[1] ?? "",
      example.lines[2] ?? "",
      sentences,
      source,
    ]);
  });
  return orEmpty(rows, ["規則", "規則狀態", "例子", "例子狀態", "Given", "When", "Then", "來源句子", "需求來源"], "沒有。");
}

function renderTests(items: PlanningItem[], workshop: Workshop): string[] {
  const rows = items.map((item) => [
    item.heading,
    item.status,
    item.lines[0] ?? "",
    item.lines[1] ?? "",
    item.lines[2] ?? "",
    item.lines[3] ?? "",
    item.sentenceIds.join("、"),
    sourceLabels(workshop, item.sentenceIds),
  ]);
  return orEmpty(rows, ["案例", "狀態", "Given", "When", "Then", "連結", "來源句子", "需求來源"], "沒有。");
}

function renderFunctional(items: PlanningItem[], workshop: Workshop): string[] {
  const rows = roots(items).flatMap((step) => {
    const stepRow = [
      step.level ?? "",
      step.heading,
      step.status,
      step.release ?? "",
      step.heading,
      step.sentenceIds.join("、"),
      sourceLabels(workshop, step.sentenceIds),
    ];
    const storyRows = children(items, step.id).map((story) => [
      story.level ?? "",
      story.heading,
      story.status,
      story.release ?? "",
      joinLines(story.lines),
      story.sentenceIds.join("、"),
      sourceLabels(workshop, story.sentenceIds),
    ]);
    return [stepRow, ...storyRows];
  });
  return orEmpty(rows, ["層級", "項目", "狀態", "釋出", "內容", "來源句子", "需求來源"], "沒有。");
}

function renderQualities(items: PlanningItem[], workshop: Workshop): string {
  return table(
    ["項目", "狀態", "內容", "來源句子", "需求來源"],
    items.map((item) => [item.heading, item.status, joinLines(item.lines), item.sentenceIds.join("、"), sourceLabels(workshop, item.sentenceIds)]),
  );
}

export function buildPlanningDocument(workshop: Workshop, now: Date): { path: string; title: string; content: string } {
  const planning = planningDocument(workshop);
  return { path: "planning.md", title: "規劃文件", content: renderPlanningMarkdown(planning, workshop, now) };
}

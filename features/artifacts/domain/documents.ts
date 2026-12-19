import { csv, oneLine, stamp, table } from "@/features/artifacts/domain/format";
import { buildPlanningDocument } from "@/features/artifacts/domain/planning";
import {
  exampleStatus,
  isSettled,
  mapIsDraft,
  ruleStatus,
  scenarioStatus,
  stepStatus,
  userStoryStatus,
  type ItemStatus,
} from "@/features/artifacts/domain/status";
import type { DomainStory, Sentence } from "@/features/domain-story/domain/model";
import { passagesBehind, passageStatusCounts, sourcesOf } from "@/features/requirement-sources/domain/review";
import { featureFile, type SourceRef } from "@/features/scenarios/domain/gherkin";
import type { Scenario } from "@/features/scenarios/domain/model";
import { planWorkshop } from "@/features/story-map/domain/plan";
import { buildTrace, type TraceKind } from "@/features/traceability/domain/trace";
import type { Workshop } from "@/features/workshop/domain/workshop";

/**
 * The artifacts a workshop hands over: everything is derived from the
 * workshop, and every item names the sentences (and, where linked, the
 * requirement passages) it comes from.
 */
export type ArtifactFile = {
  path: string;
  /** What the person sees in the list. */
  title: string;
  content: string;
};

function sentences(workshop: Workshop): { story: DomainStory; sentence: Sentence }[] {
  return workshop.stories.flatMap((story) => story.sentences.map((sentence) => ({ story, sentence })));
}

const indexes = new WeakMap<Workshop, Map<string, { story: DomainStory; sentence: Sentence }>>();

/** Built once per workshop snapshot; workshops are immutable values, so the cache never goes stale. */
function sentenceIndex(workshop: Workshop) {
  let index = indexes.get(workshop);
  if (!index) {
    index = new Map(sentences(workshop).map((entry) => [entry.sentence.id, entry]));
    indexes.set(workshop, index);
  }
  return index;
}

/** "A6-2 業務員依價格…" for each id, so a reader does not need the tool open. */
function describeSentences(workshop: Workshop, ids: string[]): string {
  const index = sentenceIndex(workshop);
  return ids.map((id) => `${id} ${index.get(id)?.sentence.natural ?? "（找不到這一句）"}`).join("；");
}

/** Labels of the requirement passages behind the given sentences. */
export function sourcesFor(workshop: Workshop, sentenceIds: string[]): SourceRef[] {
  return passagesBehind(workshop, sentenceIds).map(({ id, label }) => ({ id, label }));
}

/** Items the expert has not settled yet; the summary and the screen list them so nothing is mistaken for agreed. */
export function openItems(workshop: Workshop): string[] {
  const items: string[] = [];
  if (mapIsDraft(workshop)) items.push(`故事地圖還是草案，釋出順序要等領域專家確認：${workshop.map.statusNote}`);
  for (const question of workshop.map.openQuestions) items.push(`故事地圖：${question.text}`);
  for (const backbone of workshop.map.backbones) {
    for (const step of backbone.steps) {
      for (const story of step.stories) {
        const status = userStoryStatus(workshop, story);
        if (status === "待確認" || status === "主持人提議") items.push(`使用者故事「${story.title}」：${status}`);
      }
    }
  }
  for (const map of workshop.exampleMaps) {
    for (const question of map.questions) {
      if (question.tag === "OPEN" || question.proposed) items.push(`實例對照「${map.story}」：${question.text}`);
    }
    for (const rule of map.rules.filter((item) => item.proposed)) items.push(`實例對照「${map.story}」主持人提議的規則：${rule.text}`);
    let notAgreed = 0;
    for (const example of map.examples) {
      const status = exampleStatus(example);
      if (status === "主持人提議") items.push(`實例對照「${map.story}」主持人提議的例子：${example.title}`);
      if (status === "結果未定") items.push(`實例對照「${map.story}」的例子「${example.title}」：結果還沒決定`);
      if (status === "未標同意") notAgreed += 1;
    }
    if (notAgreed) items.push(`實例對照「${map.story}」：${notAgreed} 個例子還沒標成已同意`);
  }
  const unreviewed = passageStatusCounts(workshop).open;
  if (unreviewed) items.push(`需求資料：還有 ${unreviewed} 段沒有對應到句子，也沒有標成無關`);
  return items.map(oneLine);
}

export function buildSummary(workshop: Workshop, now: Date): ArtifactFile {
  const plan = planWorkshop(workshop);
  const allSentences = sentences(workshop);
  const open = openItems(workshop);
  const sources = sourcesOf(workshop);
  const linkedPassages = passageStatusCounts(workshop).linked;
  const lines = [
    `# ${oneLine(workshop.title)}：工作坊成果摘要`,
    "",
    `產出時間：${stamp(now)}（台北時間）。所有內容都從句子表推出；代號（例如 A6-2）指回那一句。`,
    "",
    "## 目標",
    "",
    oneLine(`${workshop.map.persona}想要的是：${workshop.map.goal}。`),
    "",
    `${mapIsDraft(workshop) ? "**故事地圖還是草案。** " : ""}${oneLine(workshop.map.statusNote)}`,
    "",
    "## 領域故事",
    "",
    table(
      ["故事", "句子數", "範圍"],
      workshop.stories.map((story) => [story.title, String(story.sentences.length), `${story.scope.granularityLabel} · ${story.scope.pointInTime}`]),
    ),
    "",
    `共 ${workshop.stories.length} 則故事、${allSentences.length} 句。`,
    "",
    "## 故事地圖與釋出",
    "",
    oneLine(`骨幹：${workshop.map.backbones.map((backbone) => backbone.title).join(" → ")}`),
    "",
    table(
      ["釋出", "目標", "項目數"],
      plan.slices.map((slice) => [slice.name, slice.goal, String(slice.items.length)]),
    ),
    "",
    "## 實例對照",
    "",
    table(
      ["故事", "規則", "例子（已同意／全部）", "結果未定", "未解問題"],
      workshop.exampleMaps.map((map) => {
        const kept = map.examples.filter((example) => !example.proposed);
        return [
          map.story,
          String(map.rules.filter((rule) => !rule.proposed).length),
          `${kept.filter((example) => exampleStatus(example) === "已同意").length}／${kept.length}`,
          String(kept.filter((example) => exampleStatus(example) === "結果未定").length),
          String(map.questions.filter((question) => question.tag === "OPEN").length),
        ];
      }),
    ),
    "",
    "## 情境",
    "",
    ...workshop.scenarios.map((scenario) =>
      oneLine(`- ${scenario.title}（${scenarioStatus(workshop, scenario)}；來源句子：${scenario.sentenceIds.join("、") || "無"}）`),
    ),
    "",
    "## 需求資料",
    "",
    sources.length
      ? oneLine(`${sources.map((source) => source.name).join("、")}；共 ${sources.reduce((sum, source) => sum + source.passages.length, 0)} 段，已對應到句子 ${linkedPassages} 段。`)
      : "這場沒有上傳需求資料。",
    "",
    "## 還沒決定的事",
    "",
    "成果裡每一項都有「狀態」。只有「已確認」和「已同意」代表領域專家同意了。",
    "",
    ...(open.length ? open.map((item) => `- ${item}`) : ["沒有。"]),
    "",
    "## 檔案",
    "",
    "- planning.md：規劃文件。用例、驗收條件、測試案例、功能需求、非功能需求，以及不在範圍內的項目，每一項標著來源句子。",
    "- backlog.md、backlog.csv：依釋出排序的待辦，每一項標著狀態、來源句子與需求來源。",
    "- glossary.md：通用語言，角色、系統與工作物件，以及第一次出現的句子。",
    `- features/${workshop.id}.feature：Gherkin 情境，標籤指回句子與需求來源。`,
    "- trace.csv：每一個故事、規則、例子、情境的狀態，以及對應到哪些句子與需求來源。",
    "",
  ];
  return { path: "summary.md", title: "一頁摘要", content: lines.join("\n") };
}

type BacklogRow = { slice: string; activity: string; title: string; kind: string; status: ItemStatus; sentenceIds: string[]; exampleMapping: boolean };

function backlogRows(workshop: Workshop): BacklogRow[] {
  const backbones = new Map(workshop.map.backbones.map((backbone) => [backbone.id, backbone.title]));
  const steps = new Map(workshop.map.backbones.flatMap((backbone) => backbone.steps.map((step) => [step.id, step])));
  const stories = new Map([...steps.values()].flatMap((step) => step.stories.map((story) => [story.id, story])));
  return planWorkshop(workshop).slices.flatMap((slice) =>
    slice.items.map((item) => {
      const story = item.kind === "story" ? stories.get(item.id) : undefined;
      return {
        slice: slice.name,
        activity: backbones.get(item.backboneId) ?? "",
        title: item.title,
        kind: item.kind === "story" ? "使用者故事" : "活動",
        status: story ? userStoryStatus(workshop, story) : stepStatus(workshop),
        sentenceIds: item.sourceSentenceIds,
        exampleMapping: Boolean(item.emCandidate),
      };
    }),
  );
}

export function buildBacklog(workshop: Workshop): ArtifactFile[] {
  const rows = backlogRows(workshop);
  const headers = ["順序", "釋出", "活動", "項目", "類型", "狀態", "實例對照", "來源句子", "需求來源"];
  const values = rows.map((row, index) => [
    String(index + 1),
    row.slice,
    row.activity,
    row.title,
    row.kind,
    row.status,
    row.exampleMapping ? "要" : "",
    describeSentences(workshop, row.sentenceIds),
    sourcesFor(workshop, row.sentenceIds).map((source) => source.label).join("；"),
  ]);
  const unsettled = rows.filter((row) => !isSettled(row.status)).length;
  const intro = mapIsDraft(workshop)
    ? `**故事地圖還是草案**，下面的順序要等領域專家確認後才算數。${oneLine(workshop.map.statusNote)}`
    : unsettled
      ? `由上到下是建議的實作順序。有 ${unsettled} 項還沒確認，看「狀態」欄。`
      : "由上到下是建議的實作順序。";
  const markdown = [
    `# ${oneLine(workshop.title)}：待辦（依釋出排序）`,
    "",
    intro,
    "",
    "每一項都指回它的來源句子；有連到需求資料的，也列出原文位置。只有「已確認」代表領域專家同意了。",
    "",
    table(headers, values),
    "",
  ].join("\n");
  return [
    { path: "backlog.md", title: "待辦（Markdown）", content: markdown },
    { path: "backlog.csv", title: "待辦（CSV，可匯入試算表或議題追蹤工具）", content: csv(headers, values) },
  ];
}

type Term = { name: string; nameEn: string; kind: string; stories: Set<string>; firstSentenceId: string | null };

/** The ubiquitous language: every role, system, and work object, in order of first appearance. */
export function buildGlossary(workshop: Workshop): ArtifactFile {
  const terms = new Map<string, Term>();
  const note = (name: string, nameEn: string, kind: string, story: DomainStory, sentenceId: string | null) => {
    const key = `${kind}:${name}`;
    const term = terms.get(key) ?? { name, nameEn, kind, stories: new Set<string>(), firstSentenceId: null };
    term.stories.add(story.title);
    term.firstSentenceId ??= sentenceId;
    terms.set(key, term);
  };
  for (const story of workshop.stories) {
    for (const sentence of [...story.sentences].sort((a, b) => a.number - b.number)) {
      const actor = story.actors.find((item) => item.id === sentence.actorId);
      if (actor) note(actor.name, actor.nameEn, actor.kind === "system" ? "系統" : "角色", story, sentence.id);
      const object = story.objects.find((item) => item.id === sentence.objectId);
      if (object) note(object.name, object.nameEn, "工作物件", story, sentence.id);
      for (const link of sentence.links) {
        const linked = story.objects.find((item) => item.id === link.objectId);
        if (linked) note(linked.name, linked.nameEn, "工作物件", story, sentence.id);
      }
      const receiver = story.actors.find((item) => item.id === sentence.receiverId);
      if (receiver) note(receiver.name, receiver.nameEn, receiver.kind === "system" ? "系統" : "角色", story, sentence.id);
    }
  }
  const content = [
    `# ${oneLine(workshop.title)}：通用語言`,
    "",
    "領域專家用的詞。開發、測試、文件都用同一個詞。",
    "",
    table(
      ["詞", "英文", "類型", "出現在", "第一次出現"],
      [...terms.values()].map((term) => [
        term.name,
        term.nameEn,
        term.kind,
        [...term.stories].join("、"),
        term.firstSentenceId ? describeSentences(workshop, [term.firstSentenceId]) : "",
      ]),
    ),
    "",
  ].join("\n");
  return { path: "glossary.md", title: "通用語言", content };
}

export function buildFeatureFile(workshop: Workshop): ArtifactFile {
  return {
    path: `features/${workshop.id}.feature`,
    title: "Gherkin 情境",
    content: featureFile(
      workshop.title,
      workshop.scenarios,
      (scenario: Scenario) => sourcesFor(workshop, scenario.sentenceIds),
      (scenario: Scenario) => scenarioStatus(workshop, scenario),
    ),
  };
}

const KIND_LABEL: Record<TraceKind, string> = {
  source: "需求來源",
  sentence: "句子",
  story: "使用者故事",
  rule: "規則",
  example: "例子",
  scenario: "情境",
};

function traceStatus(workshop: Workshop, kind: TraceKind, id: string): ItemStatus {
  const plainId = id.replace(/^[a-z]+:/, "");
  if (kind === "story") {
    const story = workshop.map.backbones.flatMap((backbone) => backbone.steps.flatMap((step) => step.stories)).find((item) => item.id === plainId);
    return story ? userStoryStatus(workshop, story) : mapIsDraft(workshop) ? "草案" : "已確認";
  }
  if (kind === "rule") {
    const rule = workshop.exampleMaps.flatMap((map) => map.rules).find((item) => item.id === plainId);
    return rule ? ruleStatus(rule) : "已確認";
  }
  if (kind === "example") {
    const example = workshop.exampleMaps.flatMap((map) => map.examples).find((item) => item.id === plainId);
    return example ? exampleStatus(example) : "已確認";
  }
  if (kind === "scenario") {
    const scenario = workshop.scenarios.find((item) => item.id === plainId);
    return scenario ? scenarioStatus(workshop, scenario) : "已確認";
  }
  return "已確認";
}

/** One row per story, rule, example, and scenario, with its status and the sentences and passages it comes from. */
export function buildTraceIndex(workshop: Workshop): ArtifactFile {
  const nodes = buildTrace(workshop).nodes.filter((node) => node.kind !== "sentence" && node.kind !== "source");
  return {
    path: "trace.csv",
    title: "追溯對照表（CSV）",
    content: csv(
      ["類型", "代號", "名稱", "狀態", "來源句子", "需求來源"],
      nodes.map((node) => [
        KIND_LABEL[node.kind],
        node.id.replace(/^[a-z]+:/, ""),
        node.title,
        traceStatus(workshop, node.kind, node.id),
        node.sentenceIds.join(" "),
        sourcesFor(workshop, node.sentenceIds).map((source) => source.label).join("；"),
      ]),
    ),
  };
}

/** Everything a finished workshop hands over, in reading order. */
export function buildArtifacts(workshop: Workshop, now: Date): ArtifactFile[] {
  return [buildSummary(workshop, now), buildPlanningDocument(workshop, now), ...buildBacklog(workshop), buildGlossary(workshop), buildFeatureFile(workshop), buildTraceIndex(workshop)];
}

/** talespec-metropolis-20261209.zip */
export function archiveName(workshop: Workshop, now: Date): string {
  return `talespec-${workshop.id}-${stamp(now).slice(0, 10).replace(/-/g, "")}.zip`;
}

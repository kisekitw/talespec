import type { MapStep, StoryMap, UserStory } from "@/features/story-map/domain/model";
import type { Workshop } from "@/features/workshop/domain/workshop";

export type SliceItem = {
  id: string;
  stepId: string;
  backboneId: string;
  title: string;
  sourceSentenceIds: string[];
  kind: "story" | "step";
  emCandidate?: boolean;
};

export type Slice = {
  index: number;
  name: string;
  goal: string;
  items: SliceItem[];
};

export type TraceRow = {
  sentenceId: string;
  activity: string;
  backbone: string;
  step: string;
  stories: string[];
  coverage: number;
  slices: number[];
  supported: boolean;
};

export type PlanCheck = {
  id: string;
  pass: boolean;
  message: string;
};

export type SlicePlan = {
  slices: Slice[];
  rows: TraceRow[];
  checks: PlanCheck[];
};

function allSteps(map: StoryMap): { backboneId: string; backbone: string; step: MapStep }[] {
  return map.backbones.flatMap((backbone) =>
    backbone.steps.map((step) => ({
      backboneId: backbone.id,
      backbone: backbone.title,
      step,
    })),
  );
}

function pickThinnest(stories: UserStory[]): UserStory | undefined {
  return [...stories].sort(
    (a, b) => a.thinRank - b.thinRank || a.priority - b.priority || a.id.localeCompare(b.id),
  )[0];
}

function itemFromStory(
  story: UserStory,
  step: MapStep,
  backboneId: string,
): SliceItem {
  return {
    id: story.id,
    stepId: step.id,
    backboneId,
    title: story.title,
    sourceSentenceIds: story.sourceSentenceIds,
    kind: "story",
    emCandidate: story.emCandidate,
  };
}

function itemFromStep(step: MapStep, backboneId: string): SliceItem {
  return {
    id: `step:${step.id}`,
    stepId: step.id,
    backboneId,
    title: step.title,
    sourceSentenceIds: step.sourceSentenceIds,
    kind: "step",
  };
}

/** SL1 walking skeleton first, then about two backbone steps per later slice (SL2). */
export function planWorkshop(workshop: Workshop): SlicePlan {
  const steps = allSteps(workshop.map);
  const skeleton: SliceItem[] = [];
  const laterByStep: { stepId: string; backboneId: string; items: SliceItem[] }[] = [];

  for (const entry of steps) {
    const thinnest = pickThinnest(entry.step.stories);
    if (!thinnest) {
      skeleton.push(itemFromStep(entry.step, entry.backboneId));
      continue;
    }
    skeleton.push(itemFromStory(thinnest, entry.step, entry.backboneId));
    const rest = entry.step.stories
      .filter((story) => story.id !== thinnest.id)
      .sort((a, b) => a.priority - b.priority || a.thinRank - b.thinRank || a.id.localeCompare(b.id));
    if (rest.length) {
      laterByStep.push({
        stepId: entry.step.id,
        backboneId: entry.backboneId,
        items: rest.map((story) => itemFromStory(story, entry.step, entry.backboneId)),
      });
    }
  }

  const release2: SliceItem[] = [];
  const release3: SliceItem[] = [];
  for (const group of laterByStep) {
    const [next, ...after] = group.items;
    if (next) release2.push(next);
    release3.push(...after);
  }
  const fallbackGoals = [
    "走完一筆最薄的交易。",
    "補上下一層真正會碰到的做法。",
    "其餘的留到第三次釋出，不擋第一筆交易。",
  ];
  const slices: Slice[] = [
    { index: 1, name: "步行骨架", goal: workshop.map.sliceGoals[0]?.trim() || fallbackGoals[0]!, items: skeleton },
    { index: 2, name: "第二次釋出", goal: workshop.map.sliceGoals[1]?.trim() || fallbackGoals[1]!, items: release2 },
    { index: 3, name: "第三次釋出", goal: workshop.map.sliceGoals[2]?.trim() || fallbackGoals[2]!, items: release3 },
  ];

  const storySlice = new Map<string, number[]>();
  for (const slice of slices) {
    for (const item of slice.items) {
      const list = storySlice.get(item.id) ?? [];
      list.push(slice.index);
      storySlice.set(item.id, list);
    }
  }

  const rows: TraceRow[] = [];
  const seen = new Set<string>();
  for (const entry of steps) {
    for (const sentenceId of entry.step.sourceSentenceIds) {
      if (seen.has(sentenceId)) continue;
      seen.add(sentenceId);
      const stories = entry.step.stories.filter((story) =>
        story.sourceSentenceIds.includes(sentenceId),
      );
      const covering = stories.length ? stories : [{ id: `step:${entry.step.id}`, title: entry.step.title }];
      const sliceNumbers = [
        ...new Set(covering.flatMap((story) => storySlice.get(story.id) ?? [])),
      ].sort((a, b) => a - b);
      const domainSentence = workshop.stories
        .flatMap((story) => story.sentences)
        .find((sentence) => sentence.id === sentenceId);
      rows.push({
        sentenceId,
        activity: domainSentence ? `${domainSentence.verb}` : sentenceId,
        backbone: entry.backbone,
        step: entry.step.title,
        stories: covering.map((story) => story.title),
        coverage: covering.length,
        slices: sliceNumbers,
        supported: entry.step.systemSupported,
      });
    }
  }

  const checks = evaluatePlan(workshop, slices, steps, rows);
  return { slices, rows, checks };
}

function evaluatePlan(
  workshop: Workshop,
  slices: Slice[],
  steps: { backboneId: string; step: MapStep }[],
  rows: TraceRow[],
): PlanCheck[] {
  const slice1 = slices[0];
  const stepIds = steps.map((entry) => entry.step.id);
  const skeletonSteps = new Set(slice1?.items.map((item) => item.stepId));
  const everyStep = stepIds.every((id) => skeletonSteps.has(id));
  const oneEach =
    slice1?.items.length === stepIds.length &&
    new Set(slice1.items.map((item) => item.stepId)).size === stepIds.length;

  const assigned = new Map<string, number>();
  for (const slice of slices) {
    for (const item of slice.items) {
      if (item.kind === "story") assigned.set(item.id, (assigned.get(item.id) ?? 0) + 1);
    }
  }
  const allStories = steps.flatMap((entry) => entry.step.stories);
  const unassigned = allStories.filter((story) => (assigned.get(story.id) ?? 0) === 0);
  const duplicated = allStories.filter((story) => (assigned.get(story.id) ?? 0) > 1);
  const sourceless = allStories.filter((story) => story.sourceSentenceIds.length === 0);
  const blankGoals = slices.filter((slice) => !slice.goal.trim());
  const supportedGaps = rows.filter((row) => row.supported && row.coverage === 0);

  const reachesEnd = Boolean(slice1 && slice1.items.length === stepIds.length && everyStep);
  const lateOnly = slices.slice(1).some((slice) => {
    const ids = new Set(slice.items.map((item) => item.stepId));
    return ids.size === stepIds.length && stepIds.every((id) => ids.has(id)) && slice.index > 1;
  });

  return [
    {
      id: "SL1",
      pass: everyStep && oneEach,
      message: everyStep && oneEach
        ? "第 1 片蓋過每一個步驟，每步正好一則最薄的故事。"
        : "步行骨架還沒有走完整條路。",
    },
    {
      id: "SL3",
      pass: reachesEnd && !lateOnly,
      message: "頭到尾的一筆交易放在第 1 片，不是留到很後面才串起來。",
    },
    {
      id: "SL7",
      pass: sourceless.length === 0 && supportedGaps.length === 0,
      message:
        sourceless.length || supportedGaps.length
          ? "有故事沒有來源句子，或系統要做的活動沒有被任何故事蓋到。"
          : "每個故事都指回句子，系統要做的活動都有覆蓋。",
    },
    {
      id: "SL8",
      pass: unassigned.length === 0 && duplicated.length === 0,
      message:
        unassigned.length || duplicated.length
          ? "有故事沒被放進切片，或被放了兩次。"
          : "每個故事正好在一片裡。",
    },
    {
      id: "GOAL",
      pass: blankGoals.length === 0,
      message: blankGoals.length ? "有切片沒有寫目標。" : "每一片都有一句說得清楚的目標。",
    },
    {
      id: "R6",
      pass: workshop.map.status === "confirmed",
      message:
        workshop.map.status === "confirmed"
          ? "這張地圖已經確認，可以切片。"
          : "地圖上還有開放問題。正式切片前要先停下來問人。",
    },
  ];
}

export function emCandidateStories(workshop: Workshop): UserStory[] {
  return workshop.map.backbones
    .flatMap((backbone) => backbone.steps)
    .flatMap((step) => step.stories)
    .filter((story) => story.emCandidate);
}

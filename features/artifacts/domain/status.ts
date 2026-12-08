import type { EmRule, ExampleCard } from "@/features/example-mapping/domain/model";
import type { Scenario } from "@/features/scenarios/domain/model";
import type { UserStory } from "@/features/story-map/domain/model";
import type { Workshop } from "@/features/workshop/domain/workshop";

/**
 * How settled an exported item is. Only 已確認 and 已同意 mean the expert
 * agreed; everything else is exported, but marked, so nothing undecided is
 * mistaken for agreed.
 */
export type ItemStatus = "已確認" | "已同意" | "草案" | "待確認" | "主持人提議" | "結果未定" | "未標同意";

export const SETTLED: ReadonlySet<ItemStatus> = new Set(["已確認", "已同意"]);

export function isSettled(status: ItemStatus): boolean {
  return SETTLED.has(status);
}

export function mapIsDraft(workshop: Workshop): boolean {
  return workshop.map.status !== "confirmed";
}

export function userStoryStatus(workshop: Workshop, story: UserStory): ItemStatus {
  if (story.tag === "OPEN") return "待確認";
  if (story.tag === "AGENT") return "主持人提議";
  return mapIsDraft(workshop) ? "草案" : "已確認";
}

/** A backbone activity is as settled as the map it sits on. */
export function stepStatus(workshop: Workshop): ItemStatus {
  return mapIsDraft(workshop) ? "草案" : "已確認";
}

export function ruleStatus(rule: EmRule): ItemStatus {
  return rule.proposed ? "主持人提議" : "已確認";
}

export function exampleStatus(example: ExampleCard): ItemStatus {
  if (example.proposed) return "主持人提議";
  if (!example.then.length) return "結果未定";
  return example.agreed ? "已同意" : "未標同意";
}

/** A scenario is as settled as the example it comes from; one straight from sentences needs a result. */
export function scenarioStatus(workshop: Workshop, scenario: Scenario): ItemStatus {
  if (!scenario.then.length) return "結果未定";
  if (!scenario.exampleId) return "已確認";
  const example = workshop.exampleMaps.flatMap((map) => map.examples).find((item) => item.id === scenario.exampleId);
  return example ? exampleStatus(example) : "已確認";
}

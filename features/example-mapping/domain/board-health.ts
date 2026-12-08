import type { ExampleMap } from "@/features/example-mapping/domain/model";

/**
 * Example Mapping reads the board's shape: many blue rules mean the story is
 * too big to build or discuss at once. Past this count the facilitator
 * proposes a split.
 */
export const RULES_BEFORE_SPLIT = 5;
const RULES_PER_SPLIT = 3;

export type SplitProposal = {
  /** Rule ids per proposed smaller story, in board order. */
  groups: { ruleIds: string[]; label: string }[];
  /** One sentence the facilitator says, and that can be kept as a red question. */
  question: string;
};

/** Rules the expert has kept; host proposals not yet accepted do not count. */
export function keptRules(map: ExampleMap) {
  return map.rules.filter((rule) => !rule.proposed);
}

/**
 * The number each kept rule shows on its card ("規則 3"), counting only kept
 * rules in board order. The split proposal uses the same numbers, so "規則 1–3"
 * always names the cards the expert sees. Proposed rules have no number yet.
 */
export function ruleNumbers(map: ExampleMap): Map<string, number> {
  return new Map(keptRules(map).map((rule, index) => [rule.id, index + 1]));
}

/**
 * When the story has more than RULES_BEFORE_SPLIT rules, proposes splitting it
 * into consecutive groups of at most three rules, as even as possible.
 * Returns null for a story small enough to keep, or when the expert already
 * answered the proposal and no rule has been kept since.
 */
export function proposeSplit(map: ExampleMap): SplitProposal | null {
  const rules = keptRules(map);
  if (rules.length <= RULES_BEFORE_SPLIT) return null;
  // Once the expert has answered, ask again only if the board has grown since.
  if (map.splitDecision && rules.length <= map.splitDecision.atRules) return null;
  const count = Math.ceil(rules.length / RULES_PER_SPLIT);
  const base = Math.floor(rules.length / count);
  const extra = rules.length % count;
  const groups: SplitProposal["groups"] = [];
  let start = 0;
  for (let index = 0; index < count; index += 1) {
    const size = base + (index < extra ? 1 : 0);
    const first = start + 1;
    const last = start + size;
    groups.push({
      ruleIds: rules.slice(start, start + size).map((rule) => rule.id),
      label: first === last ? `規則 ${first}` : `規則 ${first}–${last}`,
    });
    start += size;
  }
  return {
    groups,
    question: `「${map.story}」有 ${rules.length} 條規則，要不要拆成 ${count} 則：${groups.map((group) => group.label).join("、")}？`,
  };
}

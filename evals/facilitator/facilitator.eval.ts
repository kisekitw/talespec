import { describe, expect, it } from "vitest";
import { runFacilitatorTurn, type SkillSource } from "@/features/facilitation/application/facilitator-turn";
import { parseSkill } from "@/features/facilitation/domain/skill";
import { createModelFacilitator } from "@/features/facilitation/infrastructure/model-facilitator";
import { repoSkillSource } from "@/features/facilitation/infrastructure/skill-catalog";
import { describeAi, resolveModel } from "@/shared/infrastructure/ai-provider";
import { gradeTurn, type Grade } from "./grade";
import { SCENARIOS } from "./scenarios";

/**
 * Live evaluation: every scenario runs once with the repo skills and once
 * with a baseline that has only the tool contract, so the skills' effect is
 * measured, not assumed. Needs the same AI_* variables as live mode.
 * Run with `npm run eval:facilitator`; repeat with each model you plan to use.
 */
const baseline: SkillSource = {
  load: async () => [
    parseSkill("---\nname: baseline\ndescription: 基準。用在評估。\nmetadata:\n  phases: all\n---\n你是需求工作坊的主持人。\n", "baseline"),
  ],
};

const model = resolveModel();
const results: { id: string; skills: Grade; baseline: Grade }[] = [];

describe(`facilitator evaluation (${describeAi().provider} ${process.env.AI_MODEL ?? ""})`, () => {
  it("has a live model to evaluate", () => {
    expect(model, "設定 AI_PROVIDER、AI_MODEL 與金鑰後再跑評估").not.toBeNull();
  });

  for (const scenario of SCENARIOS) {
    it.skipIf(!model)(scenario.id, async () => {
      if (!model) return;
      const facilitator = createModelFacilitator(model);
      const withSkills = gradeTurn(await runFacilitatorTurn({ skills: repoSkillSource, model: facilitator }, scenario.input), scenario.expect);
      const without = gradeTurn(await runFacilitatorTurn({ skills: baseline, model: facilitator }, scenario.input), scenario.expect);
      results.push({ id: scenario.id, skills: withSkills, baseline: without });
      expect(withSkills.failures, scenario.basis).toEqual([]);
    }, 120_000);
  }

  it.skipIf(!model)("reports skills against the baseline", () => {
    const passed = (key: "skills" | "baseline") => results.filter((result) => result[key].passed).length;
    console.table(
      results.map((result) => ({
        scenario: result.id,
        skills: result.skills.passed ? "通過" : result.skills.failures.join("；"),
        baseline: result.baseline.passed ? "通過" : result.baseline.failures.join("；"),
      })),
    );
    console.log(`有技能 ${passed("skills")}/${results.length}，基準 ${passed("baseline")}/${results.length}`);
  });
});

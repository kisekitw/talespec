import { describe, expect, it } from "vitest";
import { featureFile, junitSketch, scenarioToGherkin } from "@/features/scenarios/domain/gherkin";
import { hardGrammarNotes, integrityIssues, reviewGrammar } from "@/features/domain-story/domain/grammar";
import { guideReply } from "@/features/facilitation/application/demo-host";
import { emCandidateStories, planWorkshop } from "@/features/story-map/domain/plan";
import { buildTrace, connectedIds } from "@/features/traceability/domain/trace";
import { workshops } from "@/features/workshop/domain/catalog";

describe("seeded domain stories", () => {
  it("keeps one node per actor and a fresh work-object node per use", () => {
    for (const workshop of workshops) {
      for (const story of workshop.stories) {
        expect(integrityIssues(story), story.id).toEqual([]);
        expect(hardGrammarNotes(reviewGrammar(story)), story.id).toEqual([]);
        const actorNames = story.actors.map((actor) => actor.name);
        expect(new Set(actorNames).size).toBe(actorNames.length);
      }
    }
  });

  it("lets the Metropolis ticket repeat while the two people stay singular", () => {
    const story = workshops[0]!.stories.find((item) => item.id === "M2")!;
    expect(story.actors).toHaveLength(2);
    expect(story.objects.filter((object) => object.name === "票").length).toBeGreaterThan(1);
    expect(story.sentences.find((sentence) => sentence.id === "M2-4")?.annotation).toContain("放映語言");
    expect(story.sentences.find((sentence) => sentence.id === "M2-6")?.emCandidate).toBe(true);
  });

  it("flags only decision-point stories for Example Mapping", () => {
    const alphorn = workshops.find((workshop) => workshop.id === "alphorn")!;
    const candidates = emCandidateStories(alphorn);
    const allStories = alphorn.map.backbones.flatMap((backbone) => backbone.steps.flatMap((step) => step.stories));
    expect(candidates.map((story) => story.id).sort()).toEqual(["US-calc", "US-recalc"]);
    expect(allStories.length).toBeGreaterThan(candidates.length);
    expect(alphorn.exampleMaps.every((map) => candidates.some((story) => story.id === map.userStoryId))).toBe(true);
  });

  it("slices a walking skeleton across every offering step", () => {
    const alphorn = workshops.find((workshop) => workshop.id === "alphorn")!;
    const plan = planWorkshop(alphorn);
    const stepIds = alphorn.map.backbones.flatMap((backbone) => backbone.steps.map((step) => step.id));
    expect(plan.slices[0]?.items.map((item) => item.stepId)).toEqual(stepIds);
    expect(new Set(plan.slices[0]?.items.map((item) => item.stepId)).size).toBe(stepIds.length);
    expect(plan.slices.every((slice) => slice.goal.trim().length > 0)).toBe(true);
    expect(plan.checks.filter((check) => check.id !== "R6").every((check) => check.pass)).toBe(true);
    expect(plan.slices[0]?.items.some((item) => item.id === "US-calc")).toBe(true);
    expect(plan.slices[0]?.items.some((item) => item.id === "US-recalc")).toBe(false);
  });

  it("traces Alphorn 6 sentence 2 through to the midsize installment", () => {
    const alphorn = workshops.find((workshop) => workshop.id === "alphorn")!;
    const graph = buildTrace(alphorn);
    const seen = connectedIds(graph, "sentence:A6-2");
    expect(seen.has("story:US-calc")).toBe(true);
    expect(seen.has("rule:R-inputs")).toBe(true);
    expect(seen.has("example:EX-midsize")).toBe(true);
    expect(seen.has("scenario:SC-midsize")).toBe(true);
    const scenario = alphorn.scenarios.find((item) => item.id === "SC-midsize")!;
    const gherkin = scenarioToGherkin(alphorn.title, scenario, "zh");
    expect(gherkin).toContain("A6-2");
    expect(gherkin).toContain("897.80 EUR");
    expect(featureFile(alphorn.title, [scenario])).toContain("Feature:");
    expect(junitSketch(scenario)).toContain("897.80");
    expect(junitSketch(scenario)).toContain("Volkswagen ID.3");
  });

  it("does not draw a conditional into the happy path", () => {
    const metropolis = workshops[0]!;
    const full = metropolis.stories.find((story) => story.id === "M2")!;
    const reply = guideReply(metropolis, 3, "如果沒位子就換一場", full);
    expect(reply.held).toBe(true);
    expect(reply.story.sentences.some((sentence) => sentence.verb.includes("如果"))).toBe(false);
    expect(reply.say).toContain("如果");
  });
});

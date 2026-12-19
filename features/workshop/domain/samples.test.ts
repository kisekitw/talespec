import { describe, expect, it } from "vitest";
import { featureFile, scenarioToGherkin } from "@/features/scenarios/domain/gherkin";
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
    const cinema = workshops.find((workshop) => workshop.id === "metropolis")!;
    const candidates = emCandidateStories(cinema);
    const allStories = cinema.map.backbones.flatMap((backbone) => backbone.steps.flatMap((step) => step.stories));
    expect(candidates.map((story) => story.id).sort()).toEqual(["US-lock"]);
    expect(allStories.length).toBeGreaterThan(candidates.length);
    expect(cinema.exampleMaps.every((map) => candidates.some((story) => story.id === map.userStoryId))).toBe(true);
  });

  it("slices a walking skeleton across every offering step", () => {
    const cinema = workshops.find((workshop) => workshop.id === "metropolis")!;
    const plan = planWorkshop(cinema);
    const stepIds = cinema.map.backbones.flatMap((backbone) => backbone.steps.map((step) => step.id));
    expect(plan.slices[0]?.items.map((item) => item.stepId)).toEqual(stepIds);
    expect(new Set(plan.slices[0]?.items.map((item) => item.stepId)).size).toBe(stepIds.length);
    expect(plan.slices.every((slice) => slice.goal.trim().length > 0)).toBe(true);
    expect(plan.slices[0]?.items.some((item) => item.id === "US-mark")).toBe(true);
    expect(plan.slices[0]?.items.some((item) => item.id === "US-lock")).toBe(false);
  });

  it("traces Metropolis 2 sentence 6 through to the locked-seat example", () => {
    const cinema = workshops.find((workshop) => workshop.id === "metropolis")!;
    const graph = buildTrace(cinema);
    const seen = connectedIds(graph, "sentence:M2-6");
    expect(seen.has("story:US-lock")).toBe(true);
    expect(seen.has("rule:R-count")).toBe(true);
    expect(seen.has("example:EX-3of2")).toBe(true);
    expect(seen.has("scenario:SC-EX-3of2")).toBe(true);
    const scenario = cinema.scenarios.find((item) => item.id === "SC-EX-3of2")!;
    const gherkin = scenarioToGherkin(cinema.title, scenario, "zh");
    expect(gherkin).toContain("M2-6");
    expect(gherkin).toContain("只剩 2 個位子");
    expect(featureFile(cinema.title, [scenario])).toContain("Feature:");
    expect(scenario.prose).toContain("只剩 2 個位子");
    expect(scenario.rows?.[0]).toEqual(["3 張", "只剩 2 席"]);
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

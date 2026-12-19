import { describe, expect, it } from "vitest";
import { applyBoard, applyBoardToWorkshop, proposeNote, undoBoard } from "@/features/example-mapping/domain/board";
import { scenarioToGherkin, traceTags } from "@/features/scenarios/domain/gherkin";
import { workshops } from "@/features/workshop/domain/catalog";

describe("example mapping board", () => {
  const cinema = workshops.find((workshop) => workshop.id === "metropolis")!;
  const map = cinema.exampleMaps.find((item) => item.id === "EM-lock")!;

  it("moves an example under another rule and updates the scenario", () => {
    const moved = applyBoard(map, { type: "move-example", id: "EX-3of2", ruleId: "R-block" });
    expect(moved.examples.find((example) => example.id === "EX-3of2")?.ruleId).toBe("R-block");
    const next = applyBoardToWorkshop(cinema, "EM-lock", { type: "edit-example", id: "EX-3of2", patch: { prose: "改過的具體例子" } });
    expect(next.scenarios.find((scenario) => scenario.id === "SC-EX-3of2")?.prose).toBe("改過的具體例子");
  });

  it("turns a red question into a rule, marks agreement, and undoes", () => {
    const turned = applyBoard(map, { type: "question-to-rule", id: "Q-short", ruleId: "R-from-q" });
    expect(turned.questions.some((question) => question.id === "Q-short")).toBe(false);
    expect(turned.rules.some((rule) => rule.id === "R-from-q")).toBe(true);
    const agreed = applyBoard(turned, { type: "agree-example", id: "EX-3of2", agreed: true });
    expect(agreed.examples.find((example) => example.id === "EX-3of2")?.agreed).toBe(true);
    const undone = undoBoard({ past: [map], present: turned });
    expect(undone.present.questions.some((question) => question.id === "Q-short")).toBe(true);
  });

  it("undo skips snapshots of the present board, so one undo undoes one change", () => {
    const added = applyBoard(map, { type: "add-rule", rule: { id: "r-new", text: "新規則" } });
    // Adding pushed the old board; focusing the new note pushed the present one again.
    const undone = undoBoard({ past: [map, added], present: added });
    expect(undone.present).toBe(map);
    expect(undone.past).toEqual([]);
  });

  it("undo with nothing to step back to leaves the board alone", () => {
    expect(undoBoard({ past: [map], present: map }).present).toBe(map);
    expect(undoBoard({ past: [], present: map }).present).toBe(map);
  });

  it("keeps an agent proposal distinct until it is accepted or rejected", () => {
    const proposed = applyBoard(map, proposeNote(map, "agent-1"));
    expect(proposed.questions.find((question) => question.id === "agent-1")?.proposed).toBe(true);
    const accepted = applyBoard(proposed, { type: "accept", id: "agent-1" });
    expect(accepted.questions.find((question) => question.id === "agent-1")?.proposed).toBe(false);
    const rejected = applyBoard(proposed, { type: "reject", id: "agent-1" });
    expect(rejected.questions.some((question) => question.id === "agent-1")).toBe(false);
  });

  it("writes a read-only sentence id tag into Gherkin", () => {
    const scenario = cinema.scenarios.find((item) => item.id === "SC-EX-3of2")!;
    const gherkin = scenarioToGherkin(cinema.title, scenario, "zh");
    expect(traceTags(scenario.sentenceIds)).toBe("@M2-6");
    expect(gherkin).toContain("@M2-6");
    expect(gherkin).toContain("只剩 2 個位子");
  });
});

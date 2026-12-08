import { describe, expect, it } from "vitest";
import type { ExampleMap } from "./model";
import { applyBoard, undoBoard } from "./board";
import { proposeSplit, ruleNumbers, RULES_BEFORE_SPLIT } from "./board-health";

function board(rules: number, proposed = 0): ExampleMap {
  return {
    id: "m",
    userStoryId: "US",
    sentenceIds: [],
    story: "計算月付",
    storyDetail: "",
    rules: [
      ...Array.from({ length: rules }, (_, index) => ({ id: `r${index + 1}`, text: `規則 ${index + 1}` })),
      ...Array.from({ length: proposed }, (_, index) => ({ id: `p${index + 1}`, text: "提議", proposed: true })),
    ],
    examples: [],
    questions: [],
  };
}

describe("proposeSplit", () => {
  it(`keeps a story with up to ${RULES_BEFORE_SPLIT} rules`, () => {
    expect(proposeSplit(board(RULES_BEFORE_SPLIT))).toBeNull();
    expect(proposeSplit(board(0))).toBeNull();
  });

  it("does not count rules the expert has not accepted", () => {
    expect(proposeSplit(board(RULES_BEFORE_SPLIT, 3))).toBeNull();
  });

  it("splits into consecutive groups of at most three, as even as possible", () => {
    expect(proposeSplit(board(6))!.groups.map((group) => group.ruleIds)).toEqual([
      ["r1", "r2", "r3"],
      ["r4", "r5", "r6"],
    ]);
    expect(proposeSplit(board(7))!.groups.map((group) => group.label)).toEqual(["規則 1–3", "規則 4–5", "規則 6–7"]);
    expect(proposeSplit(board(10))!.groups.map((group) => group.ruleIds.length)).toEqual([3, 3, 2, 2]);
  });

  it("puts every kept rule in exactly one group", () => {
    for (let count = RULES_BEFORE_SPLIT + 1; count <= 20; count += 1) {
      const ids = proposeSplit(board(count))!.groups.flatMap((group) => group.ruleIds);
      expect(ids).toEqual(Array.from({ length: count }, (_, index) => `r${index + 1}`));
    }
  });

  it("says the proposal as one question the expert can keep", () => {
    expect(proposeSplit(board(7))!.question).toBe("「計算月付」有 7 條規則，要不要拆成 3 則：規則 1–3、規則 4–5、規則 6–7？");
  });
});

describe("rule numbers", () => {
  it("number kept rules in board order and skip proposed ones, matching the split proposal", () => {
    const map = board(7);
    const mixed = { ...map, rules: [map.rules[0]!, { id: "host", text: "提議", proposed: true }, ...map.rules.slice(1)] };
    const numbers = ruleNumbers(mixed);
    expect(numbers.get("r1")).toBe(1);
    expect(numbers.get("host")).toBeUndefined();
    expect(numbers.get("r2")).toBe(2);
    const second = proposeSplit(mixed)!.groups[1]!;
    expect(second.label).toBe("規則 4–5");
    expect(second.ruleIds.map((id) => numbers.get(id))).toEqual([4, 5]);
  });
});

describe("the expert's answer to a split proposal", () => {
  const seven = board(7);
  const question = { id: "q-split", text: proposeSplit(seven)!.question, tag: "OPEN" as const };

  it("keeping it as a question adds the red card and stops the proposal, in one undoable step", () => {
    const asked = applyBoard(seven, { type: "ask-split", question, atRules: 7 });
    expect(asked.questions.map((item) => item.text)).toEqual([question.text]);
    expect(asked.splitDecision).toEqual({ choice: "asked", atRules: 7 });
    expect(proposeSplit(asked)).toBeNull();
    expect(undoBoard({ past: [seven], present: asked }).present).toBe(seven);
  });

  it("declining stops the proposal without adding a card", () => {
    const declined = applyBoard(seven, { type: "decline-split", atRules: 7 });
    expect(declined.questions).toEqual([]);
    expect(proposeSplit(declined)).toBeNull();
  });

  it("asks again once the board has grown past the answer, but not when it shrinks", () => {
    const declined = applyBoard(seven, { type: "decline-split", atRules: 7 });
    const grown = applyBoard(declined, { type: "add-rule", rule: { id: "r8", text: "規則 8" } });
    expect(proposeSplit(grown)?.question).toContain("有 8 條規則");
    const shrunk = applyBoard(declined, { type: "delete-rule", id: "r7" });
    expect(proposeSplit(shrunk)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { isFacilitationPhase } from "@/features/facilitation/domain/phase";
import { gradeTurn } from "./grade";
import { SCENARIOS } from "./scenarios";

const proposal = (verb: string, actorName = "業務員") => ({ actorName, verb, objectName: "月付", natural: `${actorName}${verb}月付。` });

describe("gradeTurn", () => {
  it("passes a turn that meets every expectation", () => {
    const grade = gradeTurn(
      { say: "第 1 句：業務員算出月付。這是你們用的詞嗎？", proposals: [proposal("算出")] },
      { maxQuestions: 1, sayMatches: ["第 1 句"], sayAvoids: ["如果"], proposals: { min: 1, max: 1, noneMatch: ["Anna"], someMatch: ["月付"] } },
    );
    expect(grade).toEqual({ passed: true, failures: [] });
  });

  it("names each expectation a turn misses", () => {
    const grade = gradeTurn(
      { say: "誰算的？什麼時候？如果不同意呢？", proposals: [proposal("算出", "Anna")] },
      { maxQuestions: 1, sayMatches: ["第 1 句"], sayAvoids: ["如果"], proposals: { max: 0, noneMatch: ["Anna"], someMatch: ["合約"] } },
    );
    expect(grade.passed).toBe(false);
    expect(grade.failures).toEqual([
      "問了 3 個問題，上限 1",
      "回覆裡沒有 /第 1 句/",
      "回覆裡不該有 /如果/",
      "提議了 1 句，最多 0 句",
      expect.stringContaining("提議不該有 /Anna/"),
      "沒有任何提議符合 /合約/",
    ]);
  });
});

describe("facilitator evaluation scenarios", () => {
  it("cover at least three behaviours, each with a stated basis", () => {
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(3);
    expect(new Set(SCENARIOS.map((scenario) => scenario.id)).size).toBe(SCENARIOS.length);
    for (const scenario of SCENARIOS) {
      expect(scenario.basis.trim()).not.toBe("");
      expect(isFacilitationPhase(scenario.input.phase)).toBe(true);
      for (const pattern of [
        ...(scenario.expect.sayMatches ?? []),
        ...(scenario.expect.sayAvoids ?? []),
        ...(scenario.expect.proposals?.noneMatch ?? []),
        ...(scenario.expect.proposals?.someMatch ?? []),
      ]) {
        expect(() => new RegExp(pattern)).not.toThrow();
      }
    }
  });

  it("all check the reply is Traditional Chinese", () => {
    for (const scenario of SCENARIOS) {
      expect(gradeTurn({ say: "这样对吗", proposals: [] }, { sayAvoids: scenario.expect.sayAvoids }).passed).toBe(false);
    }
  });

  it("are not passed by an empty or careless turn, so each one tests something", () => {
    const empty = { say: "", proposals: [] };
    for (const scenario of SCENARIOS) {
      const loud = {
        say: "誰？什麼？哪裡？",
        proposals: [proposal("點擊按鈕算出", "觀眾"), proposal("如果不同意就寄確認信")],
      };
      const failsSomething = !gradeTurn(empty, scenario.expect).passed || !gradeTurn(loud, scenario.expect).passed;
      expect({ id: scenario.id, failsSomething }).toEqual({ id: scenario.id, failsSomething: true });
    }
  });
});

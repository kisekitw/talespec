import { describe, expect, it } from "vitest";
import { workshops } from "@/features/workshop/domain/catalog";
import { exampleStatus, isSettled, ruleStatus, scenarioStatus, userStoryStatus } from "./status";

const example = { id: "e", ruleId: "r", title: "t", prose: "", given: ["g"], when: "w", then: ["結果"] };
const confirmed = structuredClone(workshops.find((workshop) => workshop.map.status === "confirmed")!);
const draft = structuredClone(workshops.find((workshop) => workshop.map.status !== "confirmed")!);
const story = { id: "s", title: "故事", text: "", sourceSentenceIds: [], thinRank: 1, priority: 1 };

describe("item status", () => {
  it("settles only what the expert agreed to", () => {
    expect(exampleStatus({ ...example, agreed: true })).toBe("已同意");
    expect(exampleStatus(example)).toBe("未標同意");
    expect(exampleStatus({ ...example, then: [] })).toBe("結果未定");
    expect(exampleStatus({ ...example, proposed: true, agreed: true })).toBe("主持人提議");
    expect(ruleStatus({ id: "r", text: "x", proposed: true })).toBe("主持人提議");
    expect(ruleStatus({ id: "r", text: "x" })).toBe("已確認");
  });

  it("follows the story map's state and the story's own tag", () => {
    expect(userStoryStatus(confirmed, story)).toBe("已確認");
    expect(userStoryStatus(draft, story)).toBe("草案");
    expect(userStoryStatus(confirmed, { ...story, tag: "OPEN" })).toBe("待確認");
    expect(userStoryStatus(confirmed, { ...story, tag: "AGENT" })).toBe("主持人提議");
    expect(userStoryStatus(confirmed, { ...story, tag: "USER" })).toBe("已確認");
  });

  it("gives a scenario the status of its example", () => {
    const scenario = confirmed.scenarios.find((item) => item.exampleId)!;
    const status = scenarioStatus(confirmed, scenario);
    const source = confirmed.exampleMaps.flatMap((map) => map.examples).find((item) => item.id === scenario.exampleId)!;
    expect(status).toBe(exampleStatus(source));
    expect(scenarioStatus(confirmed, { ...scenario, then: [] })).toBe("結果未定");
  });

  it("treats only 已確認 and 已同意 as settled", () => {
    expect(isSettled("已確認")).toBe(true);
    expect(isSettled("已同意")).toBe(true);
    for (const status of ["草案", "待確認", "主持人提議", "結果未定", "未標同意"] as const) expect(isSettled(status)).toBe(false);
  });
});

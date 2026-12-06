import { describe, expect, it } from "vitest";
import { getWorkshop } from "@/features/workshop/domain/catalog";
import { featureFile, scenarioToGherkin, traceTags } from "./gherkin";

const workshop = getWorkshop("alphorn")!;
const scenario = workshop.scenarios.find((item) => item.id === "SC-midsize")!;
const source = { id: "src-1-p2", label: "租車需求.md › 算月付 · 第 12 行" };

describe("Gherkin with requirement sources", () => {
  it("tags the scenario with its sources and names them in a comment", () => {
    const text = scenarioToGherkin("租車", scenario, "zh", [source]);
    expect(text).toContain("# 需求來源：租車需求.md › 算月付 · 第 12 行");
    expect(text).toContain(`  ${traceTags(scenario.sentenceIds, [source])}`);
    expect(text).toContain("@source:src-1-p2");
  });

  it("adds nothing when there are no sources", () => {
    const text = scenarioToGherkin("租車", scenario, "zh");
    expect(text).not.toContain("需求來源");
    expect(text).not.toContain("@source:");
  });

  it("collects each source once at the top of a feature file", () => {
    const text = featureFile("租車", workshop.scenarios, () => [source]);
    expect(text.split("\n").slice(0, 3).join("\n")).toContain("# 需求來源：租車需求.md › 算月付 · 第 12 行");
    expect(text.match(/# 需求來源/g)).toHaveLength(1);
    expect(text.match(/^Feature:/gm)).toHaveLength(1);
  });
});

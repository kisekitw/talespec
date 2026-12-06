import { describe, expect, it } from "vitest";
import { addSource, linkPassage } from "@/features/requirement-sources/domain/review";
import { getWorkshop } from "@/features/workshop/domain/catalog";
import { buildTrace, connectedIds } from "./trace";

const base = structuredClone(getWorkshop("alphorn")!);
const workshop = linkPassage(
  addSource(base, {
    id: "src",
    name: "租車需求.md",
    kind: "markdown",
    importedAt: "2026-12-06T00:00:00.000Z",
    passages: [
      { id: "src-p1", sourceId: "src", locator: { kind: "markdown", headingPath: ["算月付"], line: 12 }, text: "月付依價格、期數和利率算出。" },
      { id: "src-p2", sourceId: "src", locator: { kind: "markdown", headingPath: [], line: 20 }, text: "沒有連到任何句子。" },
    ],
  }),
  "src-p1",
  "A6-2",
);

describe("trace with requirement sources", () => {
  it("adds a source node for each linked passage, upstream of its sentence", () => {
    const graph = buildTrace(workshop);
    const node = graph.nodes.find((item) => item.id === "source:src-p1");
    expect(node).toMatchObject({ kind: "source", title: "租車需求.md › 算月付 · 第 12 行", sentenceIds: ["A6-2"] });
    expect(graph.edges).toContainEqual({ from: "source:src-p1", to: "sentence:A6-2" });
  });

  it("leaves unlinked passages out", () => {
    expect(buildTrace(workshop).nodes.some((item) => item.id === "source:src-p2")).toBe(false);
  });

  it("reaches the scenario from the source and back", () => {
    const graph = buildTrace(workshop);
    expect(connectedIds(graph, "source:src-p1").has("scenario:SC-midsize")).toBe(true);
    expect(connectedIds(graph, "scenario:SC-midsize").has("source:src-p1")).toBe(true);
  });

  it("is unchanged for a workshop without sources", () => {
    expect(buildTrace(base).nodes.some((item) => item.kind === "source")).toBe(false);
  });
});

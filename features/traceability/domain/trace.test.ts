import { describe, expect, it } from "vitest";
import { addSource, linkPassage } from "@/features/requirement-sources/domain/review";
import { getWorkshop } from "@/features/workshop/domain/catalog";
import { buildTrace, connectedIds } from "./trace";

const base = structuredClone(getWorkshop("metropolis")!);
const workshop = linkPassage(
  addSource(base, {
    id: "src",
    name: "售票需求.md",
    kind: "markdown",
    importedAt: "2026-12-06T00:00:00.000Z",
    passages: [
      { id: "src-p1", sourceId: "src", locator: { kind: "markdown", headingPath: ["標成已售"], line: 12 }, text: "收銀員把位子標成已售。" },
      { id: "src-p2", sourceId: "src", locator: { kind: "markdown", headingPath: [], line: 20 }, text: "沒有連到任何句子。" },
    ],
  }),
  "src-p1",
  "M2-6",
);

describe("trace with requirement sources", () => {
  it("adds a source node for each linked passage, upstream of its sentence", () => {
    const graph = buildTrace(workshop);
    const node = graph.nodes.find((item) => item.id === "source:src-p1");
    expect(node).toMatchObject({ kind: "source", title: "售票需求.md › 標成已售 · 第 12 行", sentenceIds: ["M2-6"] });
    expect(graph.edges).toContainEqual({ from: "source:src-p1", to: "sentence:M2-6" });
  });

  it("leaves unlinked passages out", () => {
    expect(buildTrace(workshop).nodes.some((item) => item.id === "source:src-p2")).toBe(false);
  });

  it("reaches the scenario from the source and back", () => {
    const graph = buildTrace(workshop);
    expect(connectedIds(graph, "source:src-p1").has("scenario:SC-EX-3of2")).toBe(true);
    expect(connectedIds(graph, "scenario:SC-EX-3of2").has("source:src-p1")).toBe(true);
  });

  it("is unchanged for a workshop without sources", () => {
    expect(buildTrace(base).nodes.some((item) => item.kind === "source")).toBe(false);
  });
});

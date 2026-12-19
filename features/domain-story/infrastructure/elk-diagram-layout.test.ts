import { describe, expect, it } from "vitest";
import {
  boxDistanceToPolyline,
  boxesOverlap,
  nodeBox,
  polylineHitsBox,
  type DiagramModel,
} from "@/features/domain-story/application/diagram-layout";
import { PICTOGRAM } from "@/features/domain-story/domain/pictogram";
import { createElkDiagramLayout } from "@/features/domain-story/infrastructure/elk-diagram-layout";
import type { DomainStory, Sentence } from "@/features/domain-story/domain/model";
import { metropolis } from "@/features/workshop/domain/samples/metropolis";

const layout = createElkDiagramLayout();

function labelBox(edge: DiagramModel["edges"][number]) {
  return { x: edge.labelX, y: edge.labelY, w: edge.labelW, h: edge.labelH };
}

function numberBox(edge: DiagramModel["edges"][number]) {
  return { x: edge.numberX, y: edge.numberY, w: PICTOGRAM.number, h: PICTOGRAM.number };
}

function drillBox(node: DiagramModel["nodes"][number]) {
  return {
    x: node.x + (node.width - PICTOGRAM.drillW) / 2,
    y: node.y + node.height - PICTOGRAM.highlight - PICTOGRAM.drillH,
    w: PICTOGRAM.drillW,
    h: PICTOGRAM.drillH,
  };
}

function assertClean(diagram: DiagramModel, story: DomainStory) {
  const nodes = diagram.nodes;
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      expect(boxesOverlap(nodeBox(nodes[i]!), nodeBox(nodes[j]!), 2), `${story.id} ${nodes[i]!.id} overlaps ${nodes[j]!.id}`).toBe(false);
    }
  }

  const occupied = [
    ...nodes.map((node) => ({ id: node.id, box: nodeBox(node) })),
    ...diagram.edges.filter((edge) => edge.label).map((edge) => ({ id: `label:${edge.id}`, box: labelBox(edge) })),
    ...diagram.edges.filter((edge) => edge.number != null).map((edge) => ({ id: `number:${edge.id}`, box: numberBox(edge) })),
    ...nodes.filter((node) => node.drill).map((node) => ({ id: `drill:${node.id}`, box: drillBox(node) })),
  ];
  for (let i = 0; i < occupied.length; i += 1) {
    for (let j = i + 1; j < occupied.length; j += 1) {
      const a = occupied[i]!;
      const b = occupied[j]!;
      if (a.id.startsWith("drill:") && b.id === a.id.slice(6)) continue;
      if (b.id.startsWith("drill:") && a.id === b.id.slice(6)) continue;
      if (a.id.replace("label:", "").replace("number:", "") === b.id.replace("label:", "").replace("number:", "") && (a.id.startsWith("label:") || a.id.startsWith("number:")) && (b.id.startsWith("label:") || b.id.startsWith("number:"))) {
        continue;
      }
      expect(boxesOverlap(a.box, b.box, 1), `${story.id} ${a.id} overlaps ${b.id}`).toBe(false);
    }
  }

  for (const edge of diagram.edges) {
    const ends = new Set(
      diagram.nodes
        .filter((node) => {
          const start = edge.points[0];
          const end = edge.points.at(-1);
          if (!start || !end) return false;
          const box = nodeBox(node);
          const near = (point: { x: number; y: number }) =>
            point.x >= box.x - 8 && point.x <= box.x + box.w + 8 && point.y >= box.y - 8 && point.y <= box.y + box.h + 8;
          return near(start) || near(end);
        })
        .map((node) => node.id),
    );
    for (const node of diagram.nodes) {
      if (ends.has(node.id)) continue;
      expect(polylineHitsBox(edge.points, nodeBox(node), 3), `${story.id} ${edge.id} crosses ${node.id}`).toBe(false);
    }
    if (edge.label) {
      expect(boxDistanceToPolyline(labelBox(edge), edge.points), `${story.id} ${edge.label} drifted`).toBeLessThanOrEqual(36);
      for (const other of diagram.edges) {
        if (other.id === edge.id) continue;
        expect(boxDistanceToPolyline(labelBox(edge), edge.points)).toBeLessThanOrEqual(boxDistanceToPolyline(labelBox(edge), other.points) + 8);
      }
    }
    if (edge.number != null) {
      expect(boxDistanceToPolyline(numberBox(edge), edge.points), `${story.id} number ${edge.number} drifted`).toBeLessThanOrEqual(36);
    }
    expect(edge.points.length, edge.id).toBeGreaterThan(1);
  }

  for (const group of diagram.groups) {
    const members = new Set(
      pictogramMembers(story, group.id),
    );
    for (const node of diagram.nodes) {
      const inside =
        node.x >= group.x - 1 &&
        node.y >= group.y - 1 &&
        node.x + node.width <= group.x + group.w + 1 &&
        node.y + node.height <= group.y + group.h + 1;
      if (members.has(node.id)) expect(inside, `${story.id} ${node.id} left group ${group.id}`).toBe(true);
      else expect(inside, `${story.id} ${node.id} swallowed by ${group.id}`).toBe(false);
    }
    expect(group.y + 18, `${story.id} ${group.label} title`).toBeLessThan(group.y + group.h);
  }

  for (const node of diagram.nodes) {
    expect(node.x).toBeGreaterThanOrEqual(0);
    expect(node.y).toBeGreaterThanOrEqual(0);
    expect(node.x + node.width).toBeLessThanOrEqual(diagram.width);
    expect(node.y + node.height).toBeLessThanOrEqual(diagram.height);
    if (node.kind !== "note") {
      expect(node.name.length).toBeGreaterThan(0);
      expect(node.nameEn.length).toBeGreaterThan(0);
    }
  }
}

function pictogramMembers(story: DomainStory, groupId: string) {
  const group = story.groups?.find((item) => item.id === groupId);
  const ids = new Set<string>();
  for (const sentenceId of group?.sentenceIds ?? []) {
    const sentence = story.sentences.find((item) => item.id === sentenceId);
    if (!sentence) continue;
    ids.add(sentence.objectId);
    for (const link of sentence.links) ids.add(link.objectId);
    if (sentence.annotation) ids.add(`note:${sentence.id}`);
  }
  return ids;
}

describe("ELK layout adapter", () => {
  it("places 去看電影 and 售票，順利的一條路 with no overlaps and labels beside their arrows", async () => {
    for (const id of ["M1", "M2"] as const) {
      const story = metropolis.stories.find((item) => item.id === id)!;
      const drillSentenceIds = id === "M1" ? ["M1-1"] : [];
      const diagram = await layout.layout({ story, drillSentenceIds });
      assertClean(diagram, story);
      if (id === "M1") {
        expect(diagram.nodes.some((node) => node.drill && node.id === "m1-ticket-1")).toBe(true);
        expect(diagram.edges.find((edge) => edge.id === "M1-1-verb")?.label).toBe("買");
        expect(diagram.edges.find((edge) => edge.id === "M1-6-verb")?.number).toBe(6);
      }
    }
  });

  it("keeps a newly added sentence on the picture without overlaps", async () => {
    const base = metropolis.stories.find((item) => item.id === "M1")!;
    const added: Sentence = {
      id: "M1-7",
      storyId: "M1",
      number: 7,
      actorId: "m1-goer",
      verb: "離開",
      verbEn: "leaves",
      objectId: "m1-hall-7",
      links: [],
      natural: "觀眾離開影廳。",
      annotation: "散場後走側門。",
    };
    const story: DomainStory = {
      ...base,
      objects: [...base.objects, { id: "m1-hall-7", name: "影廳", nameEn: "auditorium", icon: "film" }],
      sentences: [...base.sentences, added],
    };
    const diagram = await layout.layout({ story, drillSentenceIds: ["M1-1"] });
    expect(diagram.nodes.some((node) => node.id === "m1-hall-7")).toBe(true);
    expect(diagram.nodes.some((node) => node.id === "note:M1-7")).toBe(true);
    expect(diagram.edges.find((edge) => edge.id === "M1-7-verb")?.label).toBe("離開");
    assertClean(diagram, story);
  });
});

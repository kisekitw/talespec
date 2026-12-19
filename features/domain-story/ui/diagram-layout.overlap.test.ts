import { describe, expect, it } from "vitest";
import type { DomainStory } from "@/features/domain-story/domain/model";
import {
  layoutDiagram,
  PICTOGRAM_METRICS,
  type DiagramEdge,
  type DiagramGroup,
  type DiagramModel,
  type DiagramNode,
} from "@/features/domain-story/ui/diagram-layout";
import { workshops } from "@/features/workshop/domain/catalog";

type Box = { id: string; x: number; y: number; w: number; h: number };

function overlaps(a: Box, b: Box, gap = 0) {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

function nodeBox(node: DiagramNode): Box {
  return { id: node.id, x: node.x, y: node.y, w: node.width, h: node.height };
}

function labelBox(edge: DiagramEdge): Box | null {
  if (!edge.label) return null;
  return { id: `${edge.id}-label`, x: edge.labelX, y: edge.labelY, w: edge.labelW, h: edge.labelH };
}

function badgeBox(edge: DiagramEdge): Box | null {
  if (!edge.number) return null;
  const at =
    edge.numberX != null && edge.numberY != null
      ? { x: edge.numberX, y: edge.numberY }
      : pointAlong(edge.points, 28);
  return { id: `${edge.id}-badge`, x: at.x - 13, y: at.y - 13, w: 26, h: 26 };
}

function groupBox(group: DiagramGroup): Box {
  return { id: group.id, x: group.x, y: group.y, w: group.w, h: group.h };
}

function pointAlong(points: { x: number; y: number }[], distance: number) {
  let left = distance;
  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]!;
    const b = points[index + 1]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length >= left) {
      const t = length === 0 ? 0 : left / length;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    left -= length;
  }
  return points[0] ?? { x: 0, y: 0 };
}

function segmentHitsBox(a: { x: number; y: number }, b: { x: number; y: number }, box: Box, pad = 1) {
  for (let step = 0; step <= 24; step += 1) {
    const t = step / 24;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    if (x >= box.x - pad && x <= box.x + box.w + pad && y >= box.y - pad && y <= box.y + box.h + pad) return true;
  }
  return false;
}

function estimateLabelWidth(name: string, nameEn: string) {
  const widthOf = (text: string, size: number) =>
    [...text].reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? size : size * 0.62), 0);
  return Math.max(widthOf(name, 15), widthOf(nameEn, 11));
}

function edgeEnds(story: DomainStory, edge: DiagramEdge): Set<string> {
  const sentence = story.sentences.find((item) => item.id === edge.sentenceId);
  const ends = new Set<string>();
  if (!sentence) return ends;
  if (edge.id.endsWith("-verb")) {
    ends.add(sentence.actorId);
    ends.add(sentence.objectId);
  } else if (edge.id.endsWith("-to") && sentence.receiverId) {
    const last = sentence.links.at(-1)?.objectId ?? sentence.objectId;
    ends.add(last);
    ends.add(sentence.receiverId);
  } else if (edge.id.endsWith("-note")) {
    ends.add(sentence.objectId);
    ends.add(`note:${sentence.id}`);
  } else {
    const link = sentence.links.find((item) => edge.id.endsWith(`-${item.objectId}`));
    if (link) {
      const index = sentence.links.indexOf(link);
      ends.add(index === 0 ? sentence.objectId : sentence.links[index - 1]!.objectId);
      ends.add(link.objectId);
    }
  }
  return ends;
}

function drillBox(diagram: DiagramModel, edge: DiagramEdge): Box | null {
  if (!edge.number) return null;
  if (edge.drillX != null && edge.drillY != null) {
    return { id: `${edge.id}-drill`, x: edge.drillX, y: edge.drillY, w: PICTOGRAM_METRICS.drillW, h: PICTOGRAM_METRICS.drillH };
  }
  const at = edge.points.at(-1);
  if (!at) return null;
  return { id: `${edge.id}-drill`, x: at.x + 8, y: at.y - 28, w: 64, h: 20 };
}

function assertClean(diagram: DiagramModel, story: DomainStory) {
  const storyId = story.id;
  const nodes = diagram.nodes.map(nodeBox);
  const notes = diagram.nodes.filter((node) => node.kind === "note");
  const labels = diagram.edges.map(labelBox).filter((box): box is Box => Boolean(box));
  const badges = diagram.edges.map(badgeBox).filter((box): box is Box => Boolean(box));
  const groups = diagram.groups.map(groupBox);

  for (const node of diagram.nodes) {
    if (node.kind === "note") continue;
    expect(node.width, `${storyId} ${node.id} width fits bilingual labels`).toBeGreaterThanOrEqual(estimateLabelWidth(node.name, node.nameEn) + 8);
    expect(node.height, `${storyId} ${node.id} height fits icon and bilingual labels`).toBeGreaterThanOrEqual(96);
  }

  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      expect(overlaps(nodes[i]!, nodes[j]!, 8), `${storyId} ${nodes[i]!.id} overlaps ${nodes[j]!.id}`).toBe(false);
    }
  }

  for (const label of labels) {
    for (const node of nodes) {
      expect(overlaps(label, node, 2), `${storyId} label ${label.id} overlaps ${node.id}`).toBe(false);
    }
    for (const other of labels) {
      if (other.id <= label.id) continue;
      expect(overlaps(label, other, 2), `${storyId} ${label.id} overlaps ${other.id}`).toBe(false);
    }
  }

  for (const badge of badges) {
    for (const node of nodes) {
      expect(overlaps(badge, node, 1), `${storyId} ${badge.id} overlaps ${node.id}`).toBe(false);
    }
    for (const label of labels) {
      expect(overlaps(badge, label, 1), `${storyId} ${badge.id} overlaps ${label.id}`).toBe(false);
    }
    for (const other of badges) {
      if (other.id <= badge.id) continue;
      expect(overlaps(badge, other, 1), `${storyId} ${badge.id} overlaps ${other.id}`).toBe(false);
    }
  }

  for (const edge of diagram.edges) {
    if (edge.id.endsWith("-note")) continue;
    const ends = edgeEnds(story, edge);
    for (const node of diagram.nodes) {
      if (ends.has(node.id)) continue;
      for (let index = 0; index < edge.points.length - 1; index += 1) {
        expect(
          segmentHitsBox(edge.points[index]!, edge.points[index + 1]!, nodeBox(node), 1),
          `${storyId} ${edge.id} passes through ${node.id}`,
        ).toBe(false);
      }
    }
    if (edge.points.length > 2) {
      const start = edge.points[0]!;
      const end = edge.points.at(-1)!;
      const straight = Math.hypot(end.x - start.x, end.y - start.y) || 1;
      let length = 0;
      for (let index = 0; index < edge.points.length - 1; index += 1) {
        length += Math.hypot(edge.points[index + 1]!.x - edge.points[index]!.x, edge.points[index + 1]!.y - edge.points[index]!.y);
      }
      expect(length / straight, `${storyId} ${edge.id} dogleg`).toBeLessThan(1.85);
    }
  }

  for (const edge of diagram.edges) {
    const drill = drillBox(diagram, edge);
    if (!drill) continue;
    for (const node of diagram.nodes) {
      if (node.kind === "note") continue;
      const icon = {
        id: `${node.id}-icon`,
        x: node.x + node.width / 2 - 18,
        y: node.y + PICTOGRAM_METRICS.iconCy - 18,
        w: 36,
        h: 36,
      };
      expect(overlaps(drill, icon, 2), `${storyId} drill ${drill.id} overlaps ${node.id} icon`).toBe(false);
      expect(overlaps(drill, nodeBox(node), 2), `${storyId} drill ${drill.id} overlaps ${node.id}`).toBe(false);
    }
  }

  for (const note of notes) {
    const box = nodeBox(note);
    for (const edge of diagram.edges) {
      if (edge.id === `${note.sentenceIds[0]}-note`) continue;
      for (let index = 0; index < edge.points.length - 1; index += 1) {
        expect(
          segmentHitsBox(edge.points[index]!, edge.points[index + 1]!, box, 2),
          `${storyId} note ${note.id} sits on ${edge.id}`,
        ).toBe(false);
      }
    }
    for (const label of labels) {
      expect(overlaps(box, label, 2), `${storyId} note ${note.id} overlaps ${label.id}`).toBe(false);
    }
  }

  for (let i = 0; i < groups.length; i += 1) {
    for (let j = i + 1; j < groups.length; j += 1) {
      expect(overlaps(groups[i]!, groups[j]!, 4), `${storyId} group ${groups[i]!.id} overlaps ${groups[j]!.id}`).toBe(false);
    }
  }

  const inside = (box: Box, kind: string) => {
    expect(box.x, `${storyId} ${kind} ${box.id} left`).toBeGreaterThanOrEqual(0);
    expect(box.y, `${storyId} ${kind} ${box.id} top`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.w, `${storyId} ${kind} ${box.id} right`).toBeLessThanOrEqual(diagram.width);
    expect(box.y + box.h, `${storyId} ${kind} ${box.id} bottom`).toBeLessThanOrEqual(diagram.height);
  };
  for (const node of nodes) inside(node, "node");
  for (const label of labels) inside(label, "label");
  for (const badge of badges) inside(badge, "badge");
  for (const group of groups) {
    inside(group, "group");
    const source = diagram.groups.find((item) => item.id === group.id)!;
    const labelW = Math.max(12, source.label.length * 11);
    inside({ id: `${group.id}-label`, x: source.x + 8, y: source.y + 2, w: labelW, h: 14 }, "group-label");
  }
}

function extraSentenceStory(): DomainStory {
  const base = workshops[0]!.stories.find((story) => story.id === "M1")!;
  return {
    ...base,
    id: "M1-plus",
    objects: [...base.objects, { id: "m1-poster", name: "海報", nameEn: "poster", icon: "film" }],
    sentences: [
      ...base.sentences,
      {
        id: "M1-7",
        storyId: "M1-plus",
        number: 7,
        actorId: "m1-goer",
        verb: "看",
        verbEn: "looks at",
        objectId: "m1-poster",
        links: [],
        natural: "觀眾看海報。",
        annotation: "這是後來補上的一句。",
      },
    ],
  };
}

describe("laid-out pictogram geometry", () => {
  it("keeps nodes, labels, badges, notes, and groups apart on every demo story", async () => {
    for (const workshop of workshops) {
      for (const story of workshop.stories) {
        assertClean(await layoutDiagram(story), story);
      }
    }
  });

  it("keeps a newly added sentence from colliding with the rest of the picture", async () => {
    const story = extraSentenceStory();
    const diagram = await layoutDiagram(story);
    expect(diagram.nodes.some((node) => node.id === "m1-poster")).toBe(true);
    expect(diagram.nodes.some((node) => node.id === "note:M1-7")).toBe(true);
    assertClean(diagram, story);
  });
});

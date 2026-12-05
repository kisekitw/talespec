import ELK, { type ElkNode, type ElkExtendedEdge } from "elkjs/lib/elk.bundled.js";
import type { DomainStory } from "@/lib/domain/types";

const NODE_W = 128;
const NODE_H = 92;
const elk = new ELK();

export type DiagramNode = {
  id: string;
  kind: "actor" | "object" | "note";
  x: number;
  y: number;
  width: number;
  height: number;
  name: string;
  nameEn: string;
  icon?: DomainStory["actors"][number]["icon"];
  sentenceIds: string[];
  emphasis: boolean;
  lines?: string[];
};

export type DiagramEdge = {
  id: string;
  points: { x: number; y: number }[];
  label: string;
  labelX: number;
  labelY: number;
  labelW: number;
  labelH: number;
  number?: number;
  dashed: boolean;
  sentenceId: string;
  emphasis: boolean;
};

export type DiagramGroup = { id: string; label: string; x: number; y: number; w: number; h: number };

export type DiagramModel = {
  width: number;
  height: number;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  groups: DiagramGroup[];
};

type PortBag = { id: string; side: "EAST" | "WEST" | "SOUTH"; index: number };

function wrap(text: string, size = 16): string[] {
  const lines: string[] = [];
  let rest = text;
  while (rest.length > size) {
    lines.push(rest.slice(0, size));
    rest = rest.slice(size);
  }
  if (rest) lines.push(rest);
  return lines.length ? lines : [""];
}

function labelBox(text: string) {
  return { width: Math.max(28, text.length * 13 + 12), height: 20 };
}

/** ELK layered layout. Actors stay single nodes; edges leave through separate ports. */
export async function layoutDiagram(story: DomainStory): Promise<DiagramModel> {
  const sentences = [...story.sentences].sort((a, b) => a.number - b.number);
  const ports = new Map<string, PortBag[]>();
  const addPort = (nodeId: string, side: PortBag["side"]) => {
    const list = ports.get(nodeId) ?? [];
    const port = { id: `${nodeId}:${side}:${list.length}`, side, index: list.length };
    list.push(port);
    ports.set(nodeId, list);
    return port.id;
  };

  type RawEdge = {
    id: string;
    sourcePort: string;
    targetPort: string;
    label: string;
    number?: number;
    dashed: boolean;
    sentenceId: string;
    emphasis: boolean;
  };
  const rawEdges: RawEdge[] = [];

  const noteIds = new Set<string>();
  for (const sentence of sentences) {
    let previous = sentence.objectId;
    const verbPort = addPort(sentence.actorId, "EAST");
    const inPort = addPort(sentence.objectId, "WEST");
    rawEdges.push({
      id: `${sentence.id}-verb`,
      sourcePort: verbPort,
      targetPort: inPort,
      label: sentence.verb,
      number: sentence.number,
      dashed: false,
      sentenceId: sentence.id,
      emphasis: Boolean(sentence.differs),
    });
    for (const link of sentence.links) {
      const from = addPort(previous, "EAST");
      const to = addPort(link.objectId, "WEST");
      rawEdges.push({
        id: `${sentence.id}-${link.objectId}`,
        sourcePort: from,
        targetPort: to,
        label: link.preposition,
        dashed: false,
        sentenceId: sentence.id,
        emphasis: Boolean(sentence.differs),
      });
      previous = link.objectId;
    }
    if (sentence.receiverId) {
      const from = addPort(previous, "EAST");
      const to = addPort(sentence.receiverId, "WEST");
      rawEdges.push({
        id: `${sentence.id}-to`,
        sourcePort: from,
        targetPort: to,
        label: sentence.receiverPrep ?? "給",
        dashed: false,
        sentenceId: sentence.id,
        emphasis: Boolean(sentence.differs),
      });
    }
    if (sentence.annotation) {
      const noteId = `note:${sentence.id}`;
      noteIds.add(noteId);
      const from = addPort(sentence.objectId, "EAST");
      const to = addPort(noteId, "WEST");
      rawEdges.push({
        id: `${sentence.id}-note`,
        sourcePort: from,
        targetPort: to,
        label: "",
        dashed: true,
        sentenceId: sentence.id,
        emphasis: Boolean(sentence.differs),
      });
    }
  }

  const children: ElkNode[] = [];
  const pushNode = (id: string, width: number, height: number) => {
    const nodePorts = (ports.get(id) ?? []).map((port) => ({
      id: port.id,
      width: 1,
      height: 1,
      layoutOptions: {
        "elk.port.side": port.side,
        "elk.port.index": String(port.index),
      },
    }));
    children.push({
      id,
      width,
      height,
      ports: nodePorts,
      layoutOptions: { "elk.portConstraints": "FIXED_ORDER" },
    });
  };

  for (const actor of story.actors) pushNode(actor.id, NODE_W, NODE_H);
  for (const object of story.objects) pushNode(object.id, NODE_W, NODE_H);
  for (const sentence of sentences) {
    if (!sentence.annotation) continue;
    const lines = wrap(sentence.annotation, 18);
    pushNode(`note:${sentence.id}`, 210, Math.max(48, lines.length * 18 + 16));
  }

  const graph: ElkNode = {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "RIGHT",
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.spacing.nodeNode": "36",
      "elk.layered.spacing.nodeNodeBetweenLayers": "72",
      "elk.spacing.edgeNode": "22",
      "elk.spacing.edgeEdge": "14",
      "elk.spacing.edgeLabel": "6",
      "elk.layered.spacing.edgeNodeBetweenLayers": "28",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
      "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF",
      "elk.padding": "[top=28,left=28,bottom=28,right=28]",
    },
    children,
    edges: rawEdges.map((edge) => {
      const box = edge.label ? labelBox(edge.label) : { width: 1, height: 1 };
      return {
        id: edge.id,
        sources: [edge.sourcePort],
        targets: [edge.targetPort],
        labels: edge.label ? [{ text: edge.label, width: box.width, height: box.height }] : [],
      };
    }),
  };

  const laid = children.length ? await elk.layout(graph) : { id: "root", width: 480, height: 240, children: [], edges: [] };
  const nodeById = new Map((laid.children ?? []).map((node) => [node.id, node]));

  const sentenceOfObject = new Map<string, string[]>();
  for (const sentence of sentences) {
    const ids = [sentence.objectId, ...sentence.links.map((link) => link.objectId)];
    for (const id of ids) {
      const list = sentenceOfObject.get(id) ?? [];
      list.push(sentence.id);
      sentenceOfObject.set(id, list);
    }
  }

  const nodes: DiagramNode[] = [];
  for (const actor of story.actors) {
    const box = nodeById.get(actor.id);
    if (!box) continue;
    const related = sentences.filter((sentence) => sentence.actorId === actor.id || sentence.receiverId === actor.id).map((sentence) => sentence.id);
    nodes.push({
      id: actor.id,
      kind: "actor",
      x: box.x ?? 0,
      y: box.y ?? 0,
      width: box.width ?? NODE_W,
      height: box.height ?? NODE_H,
      name: actor.name,
      nameEn: actor.nameEn,
      icon: actor.icon,
      sentenceIds: related,
      emphasis: false,
    });
  }
  for (const object of story.objects) {
    const box = nodeById.get(object.id);
    if (!box) continue;
    const related = sentenceOfObject.get(object.id) ?? [];
    const emphasis = sentences.some((sentence) => sentence.differs && related.includes(sentence.id));
    nodes.push({
      id: object.id,
      kind: "object",
      x: box.x ?? 0,
      y: box.y ?? 0,
      width: box.width ?? NODE_W,
      height: box.height ?? NODE_H,
      name: object.name,
      nameEn: object.nameEn,
      icon: object.icon,
      sentenceIds: related,
      emphasis,
    });
  }
  for (const sentence of sentences) {
    if (!sentence.annotation) continue;
    const box = nodeById.get(`note:${sentence.id}`);
    if (!box) continue;
    nodes.push({
      id: `note:${sentence.id}`,
      kind: "note",
      x: box.x ?? 0,
      y: box.y ?? 0,
      width: box.width ?? 200,
      height: box.height ?? 48,
      name: sentence.annotation,
      nameEn: "",
      sentenceIds: [sentence.id],
      emphasis: Boolean(sentence.differs),
      lines: wrap(sentence.annotation, 18),
    });
  }

  const edges: DiagramEdge[] = rawEdges.flatMap((edge) => {
    const laidEdge = ((laid.edges ?? []) as ElkExtendedEdge[]).find((item) => item.id === edge.id);
    const section = laidEdge?.sections?.[0];
    if (!section) return [];
    const points = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint].filter(
      (point): point is { x: number; y: number } => Boolean(point),
    );
    const label = laidEdge?.labels?.[0];
    const box = labelBox(edge.label || " ");
    return [
      {
        id: edge.id,
        points,
        label: edge.label,
        labelX: label?.x ?? points[0]?.x ?? 0,
        labelY: label?.y ?? points[0]?.y ?? 0,
        labelW: label?.width ?? box.width,
        labelH: label?.height ?? box.height,
        number: edge.number,
        dashed: edge.dashed,
        sentenceId: edge.sentenceId,
        emphasis: edge.emphasis,
      },
    ];
  });

  const groups: DiagramGroup[] = (story.groups ?? [])
    .map((group) => {
      const ids = new Set<string>();
      for (const sentenceId of group.sentenceIds) {
        const sentence = sentences.find((item) => item.id === sentenceId);
        if (!sentence) continue;
        ids.add(sentence.objectId);
        for (const link of sentence.links) ids.add(link.objectId);
      }
      const members = nodes.filter((node) => ids.has(node.id));
      if (!members.length) return null;
      const x = Math.min(...members.map((node) => node.x)) - 16;
      const y = Math.min(...members.map((node) => node.y)) - 22;
      const right = Math.max(...members.map((node) => node.x + node.width)) + 16;
      const bottom = Math.max(...members.map((node) => node.y + node.height)) + 16;
      return { id: group.id, label: group.label, x, y, w: right - x, h: bottom - y };
    })
    .filter((group): group is DiagramGroup => Boolean(group));

  return {
    width: laid.width ?? 640,
    height: laid.height ?? 360,
    nodes,
    edges,
    groups,
  };
}

export function boxesOverlap(a: DiagramNode, b: DiagramNode, gap = 2) {
  return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
}

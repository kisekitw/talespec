import type { DomainStory, IconName, Sentence } from "@/features/domain-story/domain/model";

const NODE_W = 120;
const NODE_H = 100;

export type DiagramNode = {
  id: string;
  kind: "actor" | "object" | "note";
  x: number;
  y: number;
  width: number;
  height: number;
  name: string;
  nameEn: string;
  icon?: IconName;
  sentenceIds: string[];
  emphasis: boolean;
  lines?: string[];
  pinned?: boolean;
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

type Point = { x: number; y: number };

function wrap(text: string, size = 14): string[] {
  const lines: string[] = [];
  let rest = text.trim();
  while (rest.length > size) {
    lines.push(rest.slice(0, size));
    rest = rest.slice(size);
  }
  if (rest) lines.push(rest);
  return lines.length ? lines : [""];
}

function center(node: DiagramNode): Point {
  return { x: node.x + node.width / 2, y: node.y + 30 };
}

function edgePoint(from: Point, to: Point, halfW: number, halfH: number): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return { ...from };
  const sx = dx === 0 ? Number.POSITIVE_INFINITY : halfW / Math.abs(dx);
  const sy = dy === 0 ? Number.POSITIVE_INFINITY : halfH / Math.abs(dy);
  const t = Math.min(sx, sy, 1);
  return { x: from.x + dx * t, y: from.y + dy * t };
}

function labelMetrics(text: string) {
  return { width: Math.max(28, text.length * 14 + 12), height: 20 };
}

function overlaps(a: DiagramNode, b: DiagramNode, gap = 8) {
  return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
}

function separate(nodes: DiagramNode[]) {
  for (let iteration = 0; iteration < 90; iteration += 1) {
    let moved = false;
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i]!;
        const b = nodes[j]!;
        if (!overlaps(a, b, 10)) continue;
        const ac = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
        const bc = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
        let dx = bc.x - ac.x;
        let dy = bc.y - ac.y;
        if (dx === 0 && dy === 0) {
          dx = (i % 2 === 0 ? 1 : -1) * 8;
          dy = 6;
        }
        const len = Math.hypot(dx, dy) || 1;
        const push = 7;
        const ux = (dx / len) * push;
        const uy = (dy / len) * push;
        if (!a.pinned) {
          a.x -= ux;
          a.y -= uy;
          moved = true;
        }
        if (!b.pinned) {
          b.x += ux;
          b.y += uy;
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
}

function placeActorCenters(count: number): Point[] {
  if (count <= 1) return [{ x: 360, y: 250 }];
  if (count === 2) return [{ x: 420, y: 150 }, { x: 420, y: 470 }];
  if (count === 3) return [{ x: 430, y: 130 }, { x: 700, y: 430 }, { x: 180, y: 450 }];
  const radius = 210;
  return Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    return { x: 460 + Math.cos(angle) * radius, y: 340 + Math.sin(angle) * radius };
  });
}

function fanAngle(origin: Point, target: Point | undefined, index: number, total: number, away: number) {
  const base = target ? Math.atan2(target.y - origin.y, target.x - origin.x) : away;
  if (total <= 1) return base;
  const spread = target ? Math.min(1.15, 0.42 * total) : Math.min(2.2, 0.55 * total);
  return base + (index - (total - 1) / 2) * (spread / Math.max(1, total - 1));
}

/** Compact pictogram: each sentence is a short chain beside its actor, not a lineage column. */
export function layoutDiagramSync(story: DomainStory): DiagramModel {
  const sentences = [...story.sentences].sort((a, b) => a.number - b.number);
  const centers = placeActorCenters(story.actors.length);
  const actorAt = new Map<string, Point>();
  story.actors.forEach((actor, index) => actorAt.set(actor.id, centers[index] ?? { x: 360, y: 250 }));

  const nodes: DiagramNode[] = story.actors.map((actor) => {
    const at = actorAt.get(actor.id)!;
    const related = sentences.filter((sentence) => sentence.actorId === actor.id || sentence.receiverId === actor.id).map((sentence) => sentence.id);
    return {
      id: actor.id,
      kind: "actor",
      x: at.x - NODE_W / 2,
      y: at.y - 36,
      width: NODE_W,
      height: NODE_H,
      name: actor.name,
      nameEn: actor.nameEn,
      icon: actor.icon,
      sentenceIds: related,
      emphasis: false,
      pinned: true,
    };
  });

  const objectMeta = new Map(story.objects.map((object) => [object.id, object]));
  const sentenceOf = new Map<string, string[]>();
  const remember = (id: string, sentenceId: string) => {
    const list = sentenceOf.get(id) ?? [];
    list.push(sentenceId);
    sentenceOf.set(id, list);
  };

  for (const actor of story.actors) {
    const mine = sentences.filter((sentence) => sentence.actorId === actor.id);
    const origin = actorAt.get(actor.id)!;
    const others = [...actorAt.entries()].filter(([id]) => id !== actor.id).map(([, point]) => point);
    const centroid = others.length
      ? { x: others.reduce((sum, point) => sum + point.x, 0) / others.length, y: others.reduce((sum, point) => sum + point.y, 0) / others.length }
      : { x: origin.x, y: origin.y + 200 };
    const away = Math.atan2(origin.y - centroid.y, origin.x - centroid.x);

    const byReceiver = new Map<string, Sentence[]>();
    const free: Sentence[] = [];
    for (const sentence of mine) {
      if (!sentence.receiverId) {
        free.push(sentence);
        continue;
      }
      const list = byReceiver.get(sentence.receiverId) ?? [];
      list.push(sentence);
      byReceiver.set(sentence.receiverId, list);
    }

    const placeChain = (sentence: Sentence, angle: number) => {
      const chain = [sentence.objectId, ...sentence.links.map((link) => link.objectId)];
      chain.forEach((objectId, index) => {
        const object = objectMeta.get(objectId);
        if (!object) return;
        const radius = 132 + index * 102;
        const at = { x: origin.x + Math.cos(angle) * radius, y: origin.y + Math.sin(angle) * radius };
        remember(objectId, sentence.id);
        nodes.push({
          id: objectId,
          kind: "object",
          x: at.x - NODE_W / 2,
          y: at.y - 30,
          width: NODE_W,
          height: NODE_H,
          name: object.name,
          nameEn: object.nameEn,
          icon: object.icon,
          sentenceIds: [sentence.id],
          emphasis: Boolean(sentence.differs),
        });
      });
      if (sentence.annotation) {
        const lines = wrap(sentence.annotation);
        const primary = nodes.find((node) => node.id === sentence.objectId);
        const width = 196;
        const height = Math.max(44, lines.length * 16 + 14);
        nodes.push({
          id: `note:${sentence.id}`,
          kind: "note",
          x: (primary?.x ?? origin.x) + 8,
          y: (primary?.y ?? origin.y) + NODE_H + 6,
          width,
          height,
          name: sentence.annotation,
          nameEn: "",
          sentenceIds: [sentence.id],
          emphasis: Boolean(sentence.differs),
          lines,
        });
      }
    };

    for (const [receiverId, group] of byReceiver) {
      group.forEach((sentence, index) => {
        placeChain(sentence, fanAngle(origin, actorAt.get(receiverId), index, group.length, away));
      });
    }
    free.forEach((sentence, index) => placeChain(sentence, fanAngle(origin, undefined, index, free.length, away)));
  }

  separate(nodes);

  const minX = Math.min(...nodes.map((node) => node.x));
  const minY = Math.min(...nodes.map((node) => node.y));
  const pad = 36;
  for (const node of nodes) {
    node.x += pad - minX;
    node.y += pad - minY;
  }
  const edges: DiagramEdge[] = [];
  const pushEdge = (id: string, from: DiagramNode, to: DiagramNode, label: string, sentence: Sentence, numbered: boolean, dashed = false) => {
    const a = center(from);
    const b = center(to);
    const start = edgePoint(a, b, from.kind === "note" ? from.width / 2 : 34, from.kind === "note" ? from.height / 2 : 30);
    const end = edgePoint(b, a, to.kind === "note" ? to.width / 2 : 34, to.kind === "note" ? to.height / 2 : 30);
    const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy) || 1;
    const metrics = label ? labelMetrics(label) : { width: 0, height: 0 };
    const ox = (-dy / len) * 16;
    const oy = (dx / len) * 16;
    edges.push({
      id,
      points: [start, end],
      label,
      labelX: mid.x + ox - metrics.width / 2,
      labelY: mid.y + oy - metrics.height / 2,
      labelW: metrics.width,
      labelH: metrics.height,
      number: numbered ? sentence.number : undefined,
      dashed,
      sentenceId: sentence.id,
      emphasis: Boolean(sentence.differs),
    });
  };

  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const sentence of sentences) {
    const actor = byId.get(sentence.actorId);
    const primary = byId.get(sentence.objectId);
    if (actor && primary) pushEdge(`${sentence.id}-verb`, actor, primary, sentence.verb, sentence, true);
    let previous = primary;
    for (const link of sentence.links) {
      const next = byId.get(link.objectId);
      if (previous && next) pushEdge(`${sentence.id}-${link.objectId}`, previous, next, link.preposition, sentence, false);
      previous = next;
    }
    if (sentence.receiverId && previous) {
      const receiver = byId.get(sentence.receiverId);
      if (receiver) pushEdge(`${sentence.id}-to`, previous, receiver, sentence.receiverPrep ?? "給", sentence, false);
    }
    if (sentence.annotation && primary) {
      const note = byId.get(`note:${sentence.id}`);
      if (note) pushEdge(`${sentence.id}-note`, primary, note, "", sentence, false, true);
    }
  }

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
      const x = Math.min(...members.map((node) => node.x)) - 14;
      const y = Math.min(...members.map((node) => node.y)) - 18;
      const right = Math.max(...members.map((node) => node.x + node.width)) + 14;
      const bottom = Math.max(...members.map((node) => node.y + node.height)) + 12;
      return { id: group.id, label: group.label, x, y, w: right - x, h: bottom - y };
    })
    .filter((group): group is DiagramGroup => Boolean(group));

  clearEdgeLabels(edges, nodes);
  const fitted = fitContent(nodes, edges, groups);

  return { width: fitted.width, height: fitted.height, nodes, edges, groups };
}

function band(node: DiagramNode) {
  return { x: node.x - 2, y: node.y + 54, w: node.width + 4, h: 40 };
}

function hit(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function labelClearsNames(edge: DiagramEdge, node: DiagramNode): boolean {
  if (!edge.label) return true;
  return !hit({ x: edge.labelX, y: edge.labelY, w: edge.labelW, h: edge.labelH }, band(node));
}

function clearEdgeLabels(edges: DiagramEdge[], nodes: DiagramNode[]) {
  edges.forEach((edge, index) => {
    if (!edge.label) return;
    const start = edge.points[0]!;
    const end = edge.points[1]!;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    const earlier = edges.slice(0, index).filter((other) => other.label);
    const slots: { x: number; y: number }[] = [];
    for (const t of [0.5, 0.38, 0.62, 0.28, 0.72, 0.18, 0.82]) {
      for (const side of [1, -1]) {
        for (const distance of [18, 32, 48]) {
          const x = start.x + dx * t + px * side * distance;
          const y = start.y + dy * t + py * side * distance;
          slots.push({ x: x - edge.labelW / 2, y: y - edge.labelH / 2 });
        }
      }
    }
    const free = slots.find((slot) => {
      const box = { x: slot.x, y: slot.y, w: edge.labelW, h: edge.labelH };
      return (
        !nodes.some((node) => hit(box, band(node))) &&
        !earlier.some((other) => hit(box, { x: other.labelX, y: other.labelY, w: other.labelW, h: other.labelH }))
      );
    });
    if (free) {
      edge.labelX = free.x;
      edge.labelY = free.y;
      return;
    }
    const right = Math.max(...nodes.map((node) => node.x + node.width));
    edge.labelX = right + 16;
    edge.labelY = 8 + index * (edge.labelH + 6);
  });
}

function fitContent(nodes: DiagramNode[], edges: DiagramEdge[], groups: DiagramGroup[]) {
  const xs = [
    ...nodes.map((node) => node.x),
    ...edges.filter((edge) => edge.label).map((edge) => edge.labelX),
    ...groups.map((group) => group.x),
  ];
  const ys = [
    ...nodes.map((node) => node.y),
    ...edges.filter((edge) => edge.label).map((edge) => edge.labelY),
    ...groups.map((group) => group.y),
  ];
  const pad = 28;
  const dx = pad - Math.min(...xs);
  const dy = pad - Math.min(...ys);
  for (const node of nodes) {
    node.x += dx;
    node.y += dy;
  }
  for (const edge of edges) {
    edge.points = edge.points.map((point) => ({ x: point.x + dx, y: point.y + dy }));
    edge.labelX += dx;
    edge.labelY += dy;
  }
  for (const group of groups) {
    group.x += dx;
    group.y += dy;
  }
  const width = Math.max(
    ...nodes.map((node) => node.x + node.width),
    ...edges.filter((edge) => edge.label).map((edge) => edge.labelX + edge.labelW),
    ...groups.map((group) => group.x + group.w),
  );
  const height = Math.max(
    ...nodes.map((node) => node.y + node.height),
    ...edges.filter((edge) => edge.label).map((edge) => edge.labelY + edge.labelH),
    ...groups.map((group) => group.y + group.h),
  );
  return { width: width + pad, height: height + pad };
}

export async function layoutDiagram(story: DomainStory): Promise<DiagramModel> {
  return layoutDiagramSync(story);
}

export function boxesOverlap(a: DiagramNode, b: DiagramNode, gap = 2) {
  return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
}

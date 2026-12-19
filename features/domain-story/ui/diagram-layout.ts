import type { DomainStory, IconName, Sentence } from "@/features/domain-story/domain/model";

/** Shared with Pictogram so layout boxes match what the canvas draws. */
export const PICTOGRAM_METRICS = {
  iconCy: 30,
  actorR: 24,
  iconSize: 36,
  highlightX: 4,
  highlightY: 2,
  highlightH: 54,
  nameY: 76,
  nameEnY: 92,
  nameSize: 15,
  nameEnSize: 11,
  nodeH: 108,
  minNodeW: 136,
  badgeR: 13,
  groupPadX: 16,
  groupPadTop: 22,
  groupPadBottom: 14,
  canvasPad: 40,
  drillW: 64,
  drillH: 20,
} as const;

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
  numberX?: number;
  numberY?: number;
  drillX?: number;
  drillY?: number;
  fromId: string;
  toId: string;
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
type Box = { x: number; y: number; w: number; h: number };

function textWidth(text: string, size: number) {
  let width = 0;
  for (const char of text) width += char.charCodeAt(0) > 255 ? size : size * 0.62;
  return width;
}

function wrap(text: string, size = 16): string[] {
  const lines: string[] = [];
  let rest = text.trim();
  while (rest.length > size) {
    lines.push(rest.slice(0, size));
    rest = rest.slice(size);
  }
  if (rest) lines.push(rest);
  return lines.length ? lines : [""];
}

function nodeSize(name: string, nameEn: string) {
  const width = Math.max(
    PICTOGRAM_METRICS.minNodeW,
    Math.ceil(textWidth(name, PICTOGRAM_METRICS.nameSize) + 24),
    Math.ceil(textWidth(nameEn, PICTOGRAM_METRICS.nameEnSize) + 24),
  );
  return { width, height: PICTOGRAM_METRICS.nodeH };
}

function noteSize(lines: string[]) {
  const width = Math.max(168, ...lines.map((line) => Math.ceil(textWidth(line, 13) + 24)));
  const height = Math.max(44, lines.length * 16 + 16);
  return { width, height };
}

function center(node: DiagramNode): Point {
  return { x: node.x + node.width / 2, y: node.y + PICTOGRAM_METRICS.iconCy };
}

function boxOf(node: DiagramNode, pad = 0): Box {
  return { x: node.x - pad, y: node.y - pad, w: node.width + pad * 2, h: node.height + pad * 2 };
}

function hit(a: Box, b: Box, gap = 0) {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

function inflate(box: Box, pad: number): Box {
  return { x: box.x - pad, y: box.y - pad, w: box.w + pad * 2, h: box.h + pad * 2 };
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

function attach(node: DiagramNode, toward: Point): Point {
  const origin = { x: node.x + node.width / 2, y: node.y + node.height / 2 };
  return edgePoint(origin, toward, node.width / 2 + 4, node.height / 2 + 4);
}

function labelMetrics(text: string) {
  return { width: Math.max(28, Math.ceil(textWidth(text, 14) + 14)), height: 22 };
}

function overlaps(a: DiagramNode, b: DiagramNode, gap = 8) {
  return hit(boxOf(a), boxOf(b), gap);
}

function separate(nodes: DiagramNode[], gap = 22) {
  for (let iteration = 0; iteration < 140; iteration += 1) {
    let moved = false;
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i]!;
        const b = nodes[j]!;
        if (!overlaps(a, b, gap)) continue;
        const ac = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
        const bc = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
        let dx = bc.x - ac.x;
        let dy = bc.y - ac.y;
        if (dx === 0 && dy === 0) {
          dx = (i % 2 === 0 ? 1 : -1) * 8;
          dy = 6;
        }
        const overlapX = (a.width + b.width) / 2 + gap - Math.abs(dx);
        const overlapY = (a.height + b.height) / 2 + gap - Math.abs(dy);
        const pushX = overlapX < overlapY;
        const amount = Math.max(6, (pushX ? overlapX : overlapY) / 2 + 1);
        const ux = pushX ? Math.sign(dx || 1) * amount : 0;
        const uy = pushX ? 0 : Math.sign(dy || 1) * amount;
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
        if (a.pinned && b.pinned) {
          b.x += ux || 8;
          b.y += uy || 8;
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
}

function placeActorCenters(count: number): Point[] {
  if (count <= 1) return [{ x: 420, y: 280 }];
  if (count === 2) return [{ x: 400, y: 190 }, { x: 400, y: 560 }];
  const radius = Math.max(200, 54 * count);
  return Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    return { x: 480 + Math.cos(angle) * radius, y: 360 + Math.sin(angle) * radius };
  });
}

function fanAngle(origin: Point, target: Point | undefined, index: number, total: number, away: number) {
  const base = target ? Math.atan2(target.y - origin.y, target.x - origin.x) : away;
  if (total <= 1) return base;
  const spread = target ? Math.min(1.05, 0.38 * total) : Math.min(2.1, 0.5 * total);
  return base + (index - (total - 1) / 2) * (spread / Math.max(1, total - 1));
}

function segmentHitsBox(a: Point, b: Point, box: Box, pad = 2) {
  const steps = 28;
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    if (x >= box.x - pad && x <= box.x + box.w + pad && y >= box.y - pad && y <= box.y + box.h + pad) return true;
  }
  return false;
}

function pathHitsNodes(points: Point[], nodes: DiagramNode[], skip: Set<string>) {
  for (let index = 0; index < points.length - 1; index += 1) {
    for (const node of nodes) {
      if (skip.has(node.id)) continue;
      if (segmentHitsBox(points[index]!, points[index + 1]!, boxOf(node), 4)) return true;
    }
  }
  return false;
}

function routeLength(points: Point[]) {
  return pathLength(points);
}

function routeEdge(from: DiagramNode, to: DiagramNode, nodes: DiagramNode[]): Point[] {
  const start = attach(from, center(to));
  const end = attach(to, center(from));
  const skip = new Set([from.id, to.id]);
  const candidates: Point[][] = [[start, end]];
  candidates.push([start, { x: end.x, y: start.y }, end]);
  candidates.push([start, { x: start.x, y: end.y }, end]);
  const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  for (const distance of [36, 56, 80, 112, 148, 188, 236]) {
    for (const side of [1, -1]) {
      candidates.push([start, { x: mid.x + px * side * distance, y: mid.y + py * side * distance }, end]);
    }
  }
  for (const node of nodes) {
    if (skip.has(node.id)) continue;
    const cx = node.x + node.width / 2;
    const cy = node.y + node.height / 2;
    for (const pad of [28, 52, 80, 120]) {
      const right = node.x + node.width + pad;
      const left = node.x - pad;
      const bottom = node.y + node.height + pad;
      const top = node.y - pad;
      candidates.push([start, { x: right, y: cy }, end]);
      candidates.push([start, { x: left, y: cy }, end]);
      candidates.push([start, { x: cx, y: bottom }, end]);
      candidates.push([start, { x: cx, y: top }, end]);
      candidates.push([start, { x: left, y: start.y }, { x: left, y: end.y }, end]);
      candidates.push([start, { x: right, y: start.y }, { x: right, y: end.y }, end]);
      candidates.push([start, { x: start.x, y: top }, { x: end.x, y: top }, end]);
      candidates.push([start, { x: start.x, y: bottom }, { x: end.x, y: bottom }, end]);
    }
  }
  const straightLen = Math.hypot(end.x - start.x, end.y - start.y) || 1;
  const clear = candidates
    .filter((points) => !pathHitsNodes(points, nodes, skip))
    .sort((a, b) => routeLength(a) / straightLen - routeLength(b) / straightLen || a.length - b.length);
  return clear[0] ?? [start, end];
}

function pointAlong(points: Point[], distance: number): Point {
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
  return points[points.length - 1] ?? points[0] ?? { x: 0, y: 0 };
}

function pathLength(points: Point[]) {
  let length = 0;
  for (let index = 0; index < points.length - 1; index += 1) {
    length += Math.hypot(points[index + 1]!.x - points[index]!.x, points[index + 1]!.y - points[index]!.y);
  }
  return length;
}

function circleHits(box: Box, cx: number, cy: number, r: number) {
  const nearestX = Math.max(box.x, Math.min(cx, box.x + box.w));
  const nearestY = Math.max(box.y, Math.min(cy, box.y + box.h));
  return Math.hypot(cx - nearestX, cy - nearestY) < r;
}

/** Compact pictogram: each sentence is a short chain beside its actor, not a lineage column. */
export function layoutDiagramSync(story: DomainStory): DiagramModel {
  const sentences = [...story.sentences].sort((a, b) => a.number - b.number);
  const centers = placeActorCenters(story.actors.length);
  const actorAt = new Map<string, Point>();
  story.actors.forEach((actor, index) => actorAt.set(actor.id, centers[index] ?? { x: 420, y: 280 }));

  const nodes: DiagramNode[] = story.actors.map((actor) => {
    const at = actorAt.get(actor.id)!;
    const size = nodeSize(actor.name, actor.nameEn);
    const related = sentences.filter((sentence) => sentence.actorId === actor.id || sentence.receiverId === actor.id).map((sentence) => sentence.id);
    return {
      id: actor.id,
      kind: "actor",
      x: at.x - size.width / 2,
      y: at.y - PICTOGRAM_METRICS.iconCy,
      width: size.width,
      height: size.height,
      name: actor.name,
      nameEn: actor.nameEn,
      icon: actor.icon,
      sentenceIds: related,
      emphasis: false,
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
        const size = nodeSize(object.name, object.nameEn);
        const radius = 158 + index * 138;
        const at = { x: origin.x + Math.cos(angle) * radius, y: origin.y + Math.sin(angle) * radius };
        remember(objectId, sentence.id);
        nodes.push({
          id: objectId,
          kind: "object",
          x: at.x - size.width / 2,
          y: at.y - PICTOGRAM_METRICS.iconCy,
          width: size.width,
          height: size.height,
          name: object.name,
          nameEn: object.nameEn,
          icon: object.icon,
          sentenceIds: [sentence.id],
          emphasis: Boolean(sentence.differs),
        });
      });
    };

    for (const [receiverId, group] of byReceiver) {
      group.forEach((sentence, index) => {
        placeChain(sentence, fanAngle(origin, actorAt.get(receiverId), index, group.length, away));
      });
    }
    free.forEach((sentence, index) => placeChain(sentence, fanAngle(origin, undefined, index, free.length, away)));
  }

  separate(nodes, 42);
  compactChains(nodes, sentences);
  staggerSharedCorridors(nodes, sentences);
  separate(nodes, 40);
  placeNotes(nodes, sentences);
  separate(nodes, 36);

  const edges = buildEdges(nodes, sentences);
  placeBadgesAndLabels(edges, nodes);
  let groups = buildGroups(story, sentences, nodes);
  resolveGroupOverlaps(nodes, groups);
  compactChains(nodes, sentences);
  staggerSharedCorridors(nodes, sentences);
  separate(nodes, 36);
  placeNotes(nodes, sentences);
  const rerouted = buildEdges(nodes, sentences);
  placeBadgesAndLabels(rerouted, nodes);
  let settled = buildEdges(nodes, sentences);
  clearNotesFromEdges(nodes, settled);
  settled = buildEdges(nodes, sentences);
  clearNotesFromEdges(nodes, settled);
  settled = buildEdges(nodes, sentences);
  placeBadgesAndLabels(settled, nodes, false);
  groups = buildGroups(story, sentences, nodes);
  resolveGroupOverlaps(nodes, groups);
  separate(nodes, 34);
  settled = buildEdges(nodes, sentences);
  clearNotesFromEdges(nodes, settled);
  for (let pass = 0; pass < 4; pass += 1) {
    settled = buildEdges(nodes, sentences);
    if (!clearEdgesThroughNodes(nodes, settled, sentences)) break;
    separate(nodes, 32);
  }
  settled = buildEdges(nodes, sentences);
  separate(nodes, 34);
  compactChains(nodes, sentences);
  staggerSharedCorridors(nodes, sentences);
  separate(nodes, 36);
  groups = buildGroups(story, sentences, nodes);
  resolveGroupOverlaps(nodes, groups);
  separate(nodes, 34);
  settled = buildEdges(nodes, sentences);
  clearNotesFromCorridors(nodes, settled);
  clearNotesFromEdges(nodes, settled);
  separate(nodes, 28);
  settled = buildEdges(nodes, sentences);
  placeBadgesAndLabels(settled, nodes, false);
  placeDrills(settled, nodes);
  groups = buildGroups(story, sentences, nodes);
  resolveGroupOverlaps(nodes, groups);
  separate(nodes, 30);
  settled = buildEdges(nodes, sentences);
  placeBadgesAndLabels(settled, nodes, false);
  placeDrills(settled, nodes);
  groups = buildGroups(story, sentences, nodes);
  const fitted = fitContent(nodes, settled, groups);

  return { width: fitted.width, height: fitted.height, nodes, edges: settled, groups };
}

function clearNotesFromCorridors(nodes: DiagramNode[], edges: DiagramEdge[]) {
  for (const note of nodes.filter((node) => node.kind === "note")) {
    for (const edge of edges) {
      if (edge.id === `${note.sentenceIds[0]}-note`) continue;
      const start = edge.points[0]!;
      const end = edge.points[edge.points.length - 1]!;
      if (!segmentHitsBox(start, end, boxOf(note), 6)) continue;
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const len = Math.hypot(dx, dy) || 1;
      note.x += (-dy / len) * (note.width / 2 + 36);
      note.y += (dx / len) * (note.height / 2 + 36);
    }
  }
}

function clearNotesFromEdges(nodes: DiagramNode[], edges: DiagramEdge[]) {
  for (const note of nodes.filter((node) => node.kind === "note")) {
    const own = `${note.sentenceIds[0]}-note`;
    const blocked = () =>
      edges.some((edge) => {
        if (edge.id === own) return false;
        return edge.points.some(
          (_, index) => index < edge.points.length - 1 && segmentHitsBox(edge.points[index]!, edge.points[index + 1]!, boxOf(note), 4),
        );
      }) || nodes.some((node) => node.id !== note.id && overlaps(note, node, 12));
    if (!blocked()) continue;
    const origin = { x: note.x, y: note.y };
    let found = false;
    for (const radius of [28, 52, 80, 112, 150, 196, 250]) {
      for (let step = 0; step < 16; step += 1) {
        const angle = (step * Math.PI) / 8;
        note.x = origin.x + Math.cos(angle) * radius;
        note.y = origin.y + Math.sin(angle) * radius;
        if (!blocked()) {
          found = true;
          break;
        }
      }
      if (found) break;
    }
    if (!found) {
      note.x = origin.x;
      note.y = origin.y;
    }
  }
}

function compactChains(nodes: DiagramNode[], sentences: Sentence[]) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (let iteration = 0; iteration < 8; iteration += 1) {
    for (const sentence of sentences) {
      const actor = byId.get(sentence.actorId);
      const primary = byId.get(sentence.objectId);
      if (actor && primary) pullToward(primary, actor, 188);
      let previous = primary;
      for (const link of sentence.links) {
        const next = byId.get(link.objectId);
        if (previous && next) pullToward(next, previous, 172);
        previous = next;
      }
    }
  }
}

function staggerSharedCorridors(nodes: DiagramNode[], sentences: Sentence[]) {
  const groups = new Map<string, Sentence[]>();
  for (const sentence of sentences) {
    if (!sentence.receiverId) continue;
    const key = [sentence.actorId, sentence.receiverId].sort().join("|");
    const list = groups.get(key) ?? [];
    list.push(sentence);
    groups.set(key, list);
  }
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const first = group[0]!;
    const actor = byId.get(first.actorId);
    const receiver = byId.get(first.receiverId!);
    if (!actor || !receiver) continue;
    const ax = actor.x + actor.width / 2;
    const ay = actor.y + actor.height / 2;
    const bx = receiver.x + receiver.width / 2;
    const by = receiver.y + receiver.height / 2;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    group.forEach((sentence, index) => {
      const object = byId.get(sentence.objectId);
      if (!object || object.kind !== "object") return;
      const t = 0.36 + (index % 2) * 0.22;
      const side = index % 2 === 0 ? 1 : -1;
      object.x = ax + dx * t + px * side * 86 - object.width / 2;
      object.y = ay + dy * t + py * side * 86 - object.height / 2;
    });
  }
}

function clearEdgesThroughNodes(nodes: DiagramNode[], edges: DiagramEdge[], sentences: Sentence[]) {
  let moved = false;
  for (const edge of edges) {
    if (edge.id.endsWith("-note")) continue;
    for (const node of nodes) {
      if (node.id === edge.fromId || node.id === edge.toId || node.kind === "actor") continue;
      const hitNode = edge.points.some(
        (_, index) => index < edge.points.length - 1 && segmentHitsBox(edge.points[index]!, edge.points[index + 1]!, boxOf(node), 2),
      );
      if (!hitNode) continue;
      const start = edge.points[0]!;
      const end = edge.points[edge.points.length - 1]!;
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const len = Math.hypot(dx, dy) || 1;
      node.x += (-dy / len) * 48;
      node.y += (dx / len) * 48;
      moved = true;
    }
  }
  void sentences;
  return moved;
}

function pullToward(node: DiagramNode, anchor: DiagramNode, target: number) {
  const from = { x: node.x + node.width / 2, y: node.y + node.height / 2 };
  const to = { x: anchor.x + anchor.width / 2, y: anchor.y + anchor.height / 2 };
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  const dist = Math.hypot(dx, dy) || 1;
  if (dist <= target) return;
  const step = Math.min(18, dist - target);
  node.x -= (dx / dist) * step;
  node.y -= (dy / dist) * step;
}

function placeNotes(nodes: DiagramNode[], sentences: Sentence[]) {
  const kept = nodes.filter((node) => node.kind !== "note");
  nodes.length = 0;
  nodes.push(...kept);
  for (const sentence of sentences) {
    if (!sentence.annotation) continue;
    const lines = wrap(sentence.annotation);
    const size = noteSize(lines);
    const primary = nodes.find((node) => node.id === sentence.objectId);
    const origin = primary ?? nodes[0];
    if (!origin) continue;
    const candidates: Point[] = [];
    const ox = origin.x + origin.width / 2;
    const oy = origin.y + origin.height / 2;
    const anchor = nodes.find((node) => node.id === (sentence.receiverId ?? sentence.actorId));
    const dir = anchor
      ? { x: anchor.x + anchor.width / 2 - ox, y: anchor.y + anchor.height / 2 - oy }
      : { x: 0, y: 1 };
    const len = Math.hypot(dir.x, dir.y) || 1;
    const px = -dir.y / len;
    const py = dir.x / len;
    for (const side of [1, -1]) {
      for (const distance of [origin.width / 2 + size.width / 2 + 20, origin.width / 2 + size.width / 2 + 56, 220]) {
        candidates.push({
          x: ox + px * side * distance - size.width / 2,
          y: oy + py * side * distance - size.height / 2,
        });
      }
    }
    for (const radius of [origin.height / 2 + size.height / 2 + 18, origin.height / 2 + size.height / 2 + 56, 160, 210]) {
      for (const angle of [Math.PI / 2, Math.PI / 2 + 0.6, Math.PI / 2 - 0.6, 0, Math.PI, -Math.PI / 2, 0.8, 2.3]) {
        candidates.push({ x: ox + Math.cos(angle) * radius - size.width / 2, y: oy + Math.sin(angle) * radius - size.height / 2 });
      }
    }
    const occupied = nodes.map((node) => boxOf(node, 8));
    const chosen =
      candidates.find((point) => {
        const box = { x: point.x, y: point.y, w: size.width, h: size.height };
        return !occupied.some((other) => hit(box, other, 6));
      }) ?? candidates[0]!;
    nodes.push({
      id: `note:${sentence.id}`,
      kind: "note",
      x: chosen.x,
      y: chosen.y,
      width: size.width,
      height: size.height,
      name: sentence.annotation,
      nameEn: "",
      sentenceIds: [sentence.id],
      emphasis: Boolean(sentence.differs),
      lines,
    });
  }
}

function buildEdges(nodes: DiagramNode[], sentences: Sentence[]): DiagramEdge[] {
  const edges: DiagramEdge[] = [];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const pushEdge = (id: string, from: DiagramNode, to: DiagramNode, label: string, sentence: Sentence, numbered: boolean, dashed = false) => {
    const points = routeEdge(from, to, nodes);
    const metrics = label ? labelMetrics(label) : { width: 0, height: 0 };
    const mid = pointAlong(points, pathLength(points) / 2);
    edges.push({
      id,
      points,
      label,
      labelX: mid.x - metrics.width / 2,
      labelY: mid.y - metrics.height / 2,
      labelW: metrics.width,
      labelH: metrics.height,
      number: numbered ? sentence.number : undefined,
      fromId: from.id,
      toId: to.id,
      dashed,
      sentenceId: sentence.id,
      emphasis: Boolean(sentence.differs),
    });
  };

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
  return edges;
}

function placeDrills(edges: DiagramEdge[], nodes: DiagramNode[]) {
  const placed: Box[] = [];
  for (const edge of edges) {
    if (!edge.number) continue;
    const target = nodes.find((node) => node.id === edge.toId);
    if (!target) continue;
    const candidates = [
      { x: target.x + target.width / 2 - PICTOGRAM_METRICS.drillW / 2, y: target.y - PICTOGRAM_METRICS.drillH - 8 },
      { x: target.x + target.width + 8, y: target.y + 8 },
      { x: target.x - PICTOGRAM_METRICS.drillW - 8, y: target.y + 8 },
      { x: target.x + target.width / 2 - PICTOGRAM_METRICS.drillW / 2, y: target.y + target.height + 8 },
    ];
    const chosen =
      candidates.find((slot) => {
        const box = { x: slot.x, y: slot.y, w: PICTOGRAM_METRICS.drillW, h: PICTOGRAM_METRICS.drillH };
        return !nodes.some((node) => hit(box, boxOf(node), 4)) && !placed.some((other) => hit(box, other, 4));
      }) ?? candidates[0]!;
    edge.drillX = chosen.x;
    edge.drillY = chosen.y;
    placed.push({ x: chosen.x, y: chosen.y, w: PICTOGRAM_METRICS.drillW, h: PICTOGRAM_METRICS.drillH });
  }
}

function placeBadgesAndLabels(edges: DiagramEdge[], nodes: DiagramNode[], nudgeNotes = true) {
  const blockers = () => nodes.map((node) => boxOf(node, 4));
  const placedBadges: Box[] = [];
  const placedLabels: Box[] = [];

  for (const edge of edges) {
    if (!edge.number) continue;
    const length = pathLength(edge.points);
    let chosen: Point | null = null;
    const samples = [0.22, 0.3, 0.38, 0.46, 0.5, 0.18, 0.58, 0.66].map((t) => Math.max(20, Math.min(length - 20, length * t)));
    for (const distance of samples) {
      const at = pointAlong(edge.points, distance);
      const box = { x: at.x - PICTOGRAM_METRICS.badgeR, y: at.y - PICTOGRAM_METRICS.badgeR, w: 26, h: 26 };
      const clear =
        !nodes.some((node) => circleHits(boxOf(node), at.x, at.y, PICTOGRAM_METRICS.badgeR + 4)) &&
        !placedBadges.some((other) => hit(box, other, 4));
      if (clear) {
        chosen = at;
        placedBadges.push(box);
        break;
      }
    }
    if (!chosen) {
      const mid = pointAlong(edge.points, length / 2);
      const a = edge.points[0]!;
      const b = edge.points[edge.points.length - 1]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      for (const side of [1, -1]) {
        for (const distance of [22, 34, 48]) {
          const at = { x: mid.x + (-dy / len) * side * distance, y: mid.y + (dx / len) * side * distance };
          const box = { x: at.x - 13, y: at.y - 13, w: 26, h: 26 };
          const clear =
            !nodes.some((node) => circleHits(boxOf(node), at.x, at.y, PICTOGRAM_METRICS.badgeR + 4)) &&
            !placedBadges.some((other) => hit(box, other, 4));
          if (clear) {
            chosen = at;
            placedBadges.push(box);
            break;
          }
        }
        if (chosen) break;
      }
    }
    const at = chosen ?? pointAlong(edge.points, length / 2);
    edge.numberX = at.x;
    edge.numberY = at.y;
    if (!chosen) placedBadges.push({ x: at.x - 13, y: at.y - 13, w: 26, h: 26 });
  }

  edges.forEach((edge, index) => {
    if (!edge.label) return;
    const length = pathLength(edge.points);
    const slots: Box[] = [];
    for (const t of [0.5, 0.38, 0.62, 0.28, 0.72, 0.2, 0.8]) {
      const at = pointAlong(edge.points, length * t);
      const a = edge.points[0]!;
      const b = edge.points[edge.points.length - 1]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const px = -dy / len;
      const py = dx / len;
      for (const side of [1, -1]) {
        for (const distance of [20, 32, 46, 62]) {
          slots.push({
            x: at.x + px * side * distance - edge.labelW / 2,
            y: at.y + py * side * distance - edge.labelH / 2,
            w: edge.labelW,
            h: edge.labelH,
          });
        }
      }
    }
    const free = slots.find((slot) => {
      const box = inflate(slot, 2);
      return (
        !blockers().some((node) => hit(box, node)) &&
        !placedBadges.some((badge) => hit(box, badge, 2)) &&
        !placedLabels.some((other) => hit(box, other, 3))
      );
    });
    if (free) {
      edge.labelX = free.x;
      edge.labelY = free.y;
      placedLabels.push(free);
      return;
    }
    const right = Math.max(...nodes.map((node) => node.x + node.width));
    edge.labelX = right + 20;
    edge.labelY = 12 + index * (edge.labelH + 8);
    placedLabels.push({ x: edge.labelX, y: edge.labelY, w: edge.labelW, h: edge.labelH });
  });

  if (!nudgeNotes) return;

  // Nudge notes off edges and labels now that routes exist.
  for (const note of nodes.filter((node) => node.kind === "note")) {
    const own = `${note.sentenceIds[0]}-note`;
    const blocked = () =>
      edges.some((edge) => {
        if (edge.id === own) return false;
        return edge.points.some((_, index) => index < edge.points.length - 1 && segmentHitsBox(edge.points[index]!, edge.points[index + 1]!, boxOf(note), 3));
      }) ||
      placedLabels.some((label) => hit(boxOf(note), label, 3)) ||
      placedBadges.some((badge) => hit(boxOf(note), badge, 3)) ||
      nodes.some((node) => node.id !== note.id && overlaps(note, node, 10));
    if (!blocked()) continue;
    const origin = { x: note.x, y: note.y };
    let found = false;
    for (const radius of [24, 48, 76, 110, 150, 200]) {
      for (let step = 0; step < 12; step += 1) {
        const angle = (step * Math.PI) / 6;
        note.x = origin.x + Math.cos(angle) * radius;
        note.y = origin.y + Math.sin(angle) * radius;
        if (!blocked()) {
          found = true;
          break;
        }
      }
      if (found) break;
    }
    if (!found) {
      note.x = origin.x;
      note.y = origin.y;
    }
  }
}

function clusterMembers(members: DiagramNode[]): DiagramNode[][] {
  const unused = new Set(members.map((node) => node.id));
  const clusters: DiagramNode[][] = [];
  while (unused.size) {
    const startId = unused.values().next().value as string;
    unused.delete(startId);
    const cluster = [members.find((node) => node.id === startId)!];
    let grew = true;
    while (grew) {
      grew = false;
      for (const node of members) {
        if (!unused.has(node.id)) continue;
        if (cluster.some((other) => hit(boxOf(other), boxOf(node), 64))) {
          unused.delete(node.id);
          cluster.push(node);
          grew = true;
        }
      }
    }
    clusters.push(cluster);
  }
  return clusters;
}

function groupFromCluster(id: string, label: string, members: DiagramNode[]): DiagramGroup {
  const x = Math.min(...members.map((node) => node.x)) - PICTOGRAM_METRICS.groupPadX;
  const y = Math.min(...members.map((node) => node.y)) - PICTOGRAM_METRICS.groupPadTop;
  const right = Math.max(...members.map((node) => node.x + node.width)) + PICTOGRAM_METRICS.groupPadX;
  const bottom = Math.max(...members.map((node) => node.y + node.height)) + PICTOGRAM_METRICS.groupPadBottom;
  return { id, label, x, y, w: right - x, h: bottom - y };
}

function buildGroups(story: DomainStory, sentences: Sentence[], nodes: DiagramNode[]): DiagramGroup[] {
  const groups: DiagramGroup[] = [];
  for (const group of story.groups ?? []) {
    const ids = new Set<string>();
    for (const sentenceId of group.sentenceIds) {
      const sentence = sentences.find((item) => item.id === sentenceId);
      if (!sentence) continue;
      ids.add(sentence.objectId);
      for (const link of sentence.links) ids.add(link.objectId);
      if (sentence.annotation) ids.add(`note:${sentence.id}`);
    }
    const members = nodes.filter((node) => ids.has(node.id));
    if (!members.length) continue;
    const clusters = clusterMembers(members);
    clusters.forEach((cluster, index) => {
      groups.push(groupFromCluster(clusters.length === 1 ? group.id : `${group.id}:${index}`, group.label, cluster));
    });
  }
  return groups;
}

function resolveGroupOverlaps(nodes: DiagramNode[], groups: DiagramGroup[]) {
  for (let iteration = 0; iteration < 40; iteration += 1) {
    let moved = false;
    for (let i = 0; i < groups.length; i += 1) {
      for (let j = i + 1; j < groups.length; j += 1) {
        const a = groups[i]!;
        const b = groups[j]!;
        if (!hit({ x: a.x, y: a.y, w: a.w, h: a.h }, { x: b.x, y: b.y, w: b.w, h: b.h }, 8)) continue;
        const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
        const bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
        const dx = bc.x - ac.x || 1;
        const dy = bc.y - ac.y || 1;
        const pushX = Math.abs(dx) >= Math.abs(dy);
        const shift = 14;
        const move = (group: DiagramGroup, sx: number, sy: number) => {
          for (const node of nodes) {
            const cx = node.x + node.width / 2;
            const cy = node.y + node.height / 2;
            if (cx >= group.x && cx <= group.x + group.w && cy >= group.y && cy <= group.y + group.h && node.kind !== "actor") {
              node.x += sx;
              node.y += sy;
            }
          }
        };
        if (pushX) {
          move(a, -Math.sign(dx) * shift, 0);
          move(b, Math.sign(dx) * shift, 0);
        } else {
          move(a, 0, -Math.sign(dy) * shift);
          move(b, 0, Math.sign(dy) * shift);
        }
        moved = true;
      }
    }
    if (!moved) break;
    groups.splice(0, groups.length, ...rebuildGroupsFromNodes(groups, nodes));
  }
}

function rebuildGroupsFromNodes(previous: DiagramGroup[], nodes: DiagramNode[]): DiagramGroup[] {
  return previous.map((group) => {
    const members = nodes.filter((node) => {
      if (node.kind === "actor") return false;
      const cx = node.x + node.width / 2;
      const cy = node.y + node.height / 2;
      return cx >= group.x - 40 && cx <= group.x + group.w + 40 && cy >= group.y - 40 && cy <= group.y + group.h + 40;
    });
    if (!members.length) return group;
    return groupFromCluster(group.id, group.label, members);
  });
}

function band(node: DiagramNode) {
  return { x: node.x, y: node.y, w: node.width, h: node.height };
}

export function labelClearsNames(edge: DiagramEdge, node: DiagramNode): boolean {
  if (!edge.label) return true;
  return !hit({ x: edge.labelX, y: edge.labelY, w: edge.labelW, h: edge.labelH }, band(node));
}

function fitContent(nodes: DiagramNode[], edges: DiagramEdge[], groups: DiagramGroup[]) {
  const boxes: Box[] = [
    ...nodes.map((node) => boxOf(node)),
    ...edges.filter((edge) => edge.label).map((edge) => ({ x: edge.labelX, y: edge.labelY, w: edge.labelW, h: edge.labelH })),
    ...edges
      .filter((edge) => edge.numberX != null && edge.numberY != null)
      .map((edge) => ({ x: edge.numberX! - 14, y: edge.numberY! - 14, w: 28, h: 28 })),
    ...edges
      .filter((edge) => edge.drillX != null && edge.drillY != null)
      .map((edge) => ({ x: edge.drillX!, y: edge.drillY!, w: PICTOGRAM_METRICS.drillW, h: PICTOGRAM_METRICS.drillH })),
    ...groups.map((group) => ({ x: group.x, y: group.y, w: Math.max(group.w, group.label.length * 11 + 16), h: group.h })),
  ];
  const pad = PICTOGRAM_METRICS.canvasPad;
  const dx = pad - Math.min(...boxes.map((box) => box.x));
  const dy = pad - Math.min(...boxes.map((box) => box.y));
  for (const node of nodes) {
    node.x += dx;
    node.y += dy;
  }
  for (const edge of edges) {
    edge.points = edge.points.map((point) => ({ x: point.x + dx, y: point.y + dy }));
    edge.labelX += dx;
    edge.labelY += dy;
    if (edge.numberX != null) edge.numberX += dx;
    if (edge.numberY != null) edge.numberY += dy;
    if (edge.drillX != null) edge.drillX += dx;
    if (edge.drillY != null) edge.drillY += dy;
  }
  for (const group of groups) {
    group.x += dx;
    group.y += dy;
  }
  const width = Math.max(
    ...nodes.map((node) => node.x + node.width),
    ...edges.filter((edge) => edge.label).map((edge) => edge.labelX + edge.labelW),
    ...edges.filter((edge) => edge.numberX != null).map((edge) => edge.numberX! + 14),
    ...edges.filter((edge) => edge.drillX != null).map((edge) => edge.drillX! + PICTOGRAM_METRICS.drillW),
    ...groups.map((group) => group.x + Math.max(group.w, group.label.length * 11 + 16)),
  );
  const height = Math.max(
    ...nodes.map((node) => node.y + node.height),
    ...edges.filter((edge) => edge.label).map((edge) => edge.labelY + edge.labelH),
    ...edges.filter((edge) => edge.numberY != null).map((edge) => edge.numberY! + 14),
    ...edges.filter((edge) => edge.drillY != null).map((edge) => edge.drillY! + PICTOGRAM_METRICS.drillH),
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

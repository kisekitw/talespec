import type { DomainStory, IconName } from "@/features/domain-story/domain/model";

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
  drill: boolean;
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
  numberX: number;
  numberY: number;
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

export type LayoutRequest = {
  story: DomainStory;
  drillSentenceIds?: readonly string[];
};

/** Places a domain story picture. The sentence table stays the source of truth. */
export interface DiagramLayout {
  layout(request: LayoutRequest): Promise<DiagramModel>;
}

export type Box = { x: number; y: number; w: number; h: number };

export function nodeBox(node: DiagramNode): Box {
  return { x: node.x, y: node.y, w: node.width, h: node.height };
}

export function boxesOverlap(a: Box, b: Box, gap = 0): boolean {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

export function pointInBox(point: { x: number; y: number }, box: Box, inset = 0): boolean {
  return point.x > box.x + inset && point.x < box.x + box.w - inset && point.y > box.y + inset && point.y < box.y + box.h - inset;
}

export function distanceToPolyline(point: { x: number; y: number }, points: { x: number; y: number }[]): number {
  if (points.length === 0) return Number.POSITIVE_INFINITY;
  if (points.length === 1) return Math.hypot(point.x - points[0]!.x, point.y - points[0]!.y);
  let best = Number.POSITIVE_INFINITY;
  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]!;
    const b = points[index + 1]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length2 = dx * dx + dy * dy;
    const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length2));
    best = Math.min(best, Math.hypot(point.x - (a.x + dx * t), point.y - (a.y + dy * t)));
  }
  return best;
}

export function boxDistanceToPolyline(box: Box, points: { x: number; y: number }[]): number {
  const corners = [
    { x: box.x, y: box.y },
    { x: box.x + box.w, y: box.y },
    { x: box.x, y: box.y + box.h },
    { x: box.x + box.w, y: box.y + box.h },
    { x: box.x + box.w / 2, y: box.y + box.h / 2 },
  ];
  return Math.min(...corners.map((corner) => distanceToPolyline(corner, points)));
}

export function polylineHitsBox(points: { x: number; y: number }[], box: Box, inset = 4): boolean {
  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]!;
    const b = points[index + 1]!;
    const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6));
    for (let step = 1; step < steps; step += 1) {
      const t = step / steps;
      if (pointInBox({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, box, inset)) return true;
    }
  }
  return false;
}

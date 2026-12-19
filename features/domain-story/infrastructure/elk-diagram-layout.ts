import ELK from "elkjs/lib/elk.bundled.js";
import type { ElkExtendedEdge, ElkNode } from "elkjs/lib/elk-api";
import type { DiagramEdge, DiagramGroup, DiagramLayout, DiagramModel, DiagramNode, LayoutRequest } from "@/features/domain-story/application/diagram-layout";
import { pictogramGraph, PICTOGRAM, type PictogramEdge, type PictogramNode } from "@/features/domain-story/domain/pictogram";

const elk = new ELK();

const ROOT_OPTIONS = {
  "elk.algorithm": "layered",
  "elk.direction": "RIGHT",
  "elk.edgeRouting": "ORTHOGONAL",
  "elk.hierarchyHandling": "INCLUDE_CHILDREN",
  "elk.padding": "[top=28,left=28,bottom=28,right=28]",
  "elk.spacing.nodeNode": "36",
  "elk.spacing.edgeNode": "20",
  "elk.spacing.edgeEdge": "16",
  "elk.spacing.edgeLabel": "6",
  "elk.spacing.labelNode": "8",
  "elk.layered.spacing.nodeNodeBetweenLayers": "72",
  "elk.layered.spacing.edgeNodeBetweenLayers": "28",
  "elk.layered.spacing.edgeEdgeBetweenLayers": "16",
  "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
  "elk.aspectRatio": "1.6",
  "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
  "elk.layered.crossingMinimization.forceNodeModelOrder": "true",
  "elk.edgeLabels.placement": "CENTER",
  "elk.layered.edgeLabels.sideSelection": "SMART_DOWN",
};

const GROUP_OPTIONS = {
  "elk.padding": "[top=28,left=16,bottom=16,right=16]",
  "elk.spacing.nodeNode": "28",
  "elk.spacing.edgeNode": "16",
};

type Point = { x: number; y: number };

function elkNode(node: PictogramNode): ElkNode {
  return { id: node.id, width: node.width, height: node.height };
}

function clusterSize(edge: PictogramEdge): { width: number; height: number } {
  const number = edge.number != null ? PICTOGRAM.number : 0;
  const gap = edge.number != null && edge.label ? 4 : 0;
  return {
    width: number + gap + (edge.label ? edge.labelW : 0),
    height: Math.max(edge.number != null ? PICTOGRAM.number : 0, edge.label ? edge.labelH : 0),
  };
}

function elkEdge(edge: PictogramEdge): ElkExtendedEdge {
  const cluster = clusterSize(edge);
  const labels =
    cluster.width > 0
      ? [{ id: `${edge.id}-cluster`, text: `${edge.number ?? ""} ${edge.label}`.trim(), width: cluster.width, height: cluster.height }]
      : [];
  return {
    id: edge.id,
    sources: [edge.source],
    targets: [edge.target],
    labels,
  };
}

function sectionPoints(edge: ElkExtendedEdge): Point[] {
  const points: Point[] = [];
  for (const section of edge.sections ?? []) {
    points.push(section.startPoint);
    for (const bend of section.bendPoints ?? []) points.push(bend);
    points.push(section.endPoint);
  }
  return points;
}

function indexTree(
  node: ElkNode,
  offset: Point,
  nodes: Map<string, { x: number; y: number; width: number; height: number }>,
  groups: Map<string, DiagramGroup>,
  origins: Map<string, Point>,
  edges: ElkExtendedEdge[],
  groupIds: Set<string>,
) {
  const x = offset.x + (node.x ?? 0);
  const y = offset.y + (node.y ?? 0);
  origins.set(node.id, { x, y });
  if (node.id !== "root") {
    if (groupIds.has(node.id)) {
      groups.set(node.id, {
        id: node.id,
        label: "",
        x,
        y,
        w: node.width ?? 0,
        h: node.height ?? 0,
      });
    } else {
      nodes.set(node.id, { x, y, width: node.width ?? 0, height: node.height ?? 0 });
    }
  }
  for (const child of node.children ?? []) indexTree(child, { x, y }, nodes, groups, origins, edges, groupIds);
  for (const edge of node.edges ?? []) edges.push(edge);
}

function absolutize(edge: ElkExtendedEdge, origins: Map<string, Point>): ElkExtendedEdge {
  const origin = origins.get(edge.container ?? "root") ?? { x: 0, y: 0 };
  return {
    ...edge,
    sections: (edge.sections ?? []).map((section) => ({
      ...section,
      startPoint: { x: section.startPoint.x + origin.x, y: section.startPoint.y + origin.y },
      endPoint: { x: section.endPoint.x + origin.x, y: section.endPoint.y + origin.y },
      bendPoints: (section.bendPoints ?? []).map((point) => ({ x: point.x + origin.x, y: point.y + origin.y })),
    })),
    labels: (edge.labels ?? []).map((label) => ({
      ...label,
      x: (label.x ?? 0) + origin.x,
      y: (label.y ?? 0) + origin.y,
    })),
  };
}

function contentBounds(nodes: DiagramNode[], edges: DiagramEdge[], groups: DiagramGroup[]) {
  const xs: number[] = [];
  const ys: number[] = [];
  const rights: number[] = [];
  const bottoms: number[] = [];
  const take = (x: number, y: number, w: number, h: number) => {
    xs.push(x);
    ys.push(y);
    rights.push(x + w);
    bottoms.push(y + h);
  };
  for (const node of nodes) take(node.x, node.y, node.width, node.height);
  for (const group of groups) take(group.x, group.y, group.w, group.h);
  for (const edge of edges) {
    for (const point of edge.points) take(point.x, point.y, 0, 0);
    if (edge.label) take(edge.labelX, edge.labelY, edge.labelW, edge.labelH);
    if (edge.number != null) take(edge.numberX, edge.numberY, PICTOGRAM.number, PICTOGRAM.number);
  }
  const pad = 20;
  const minX = Math.min(...xs, 0);
  const minY = Math.min(...ys, 0);
  const dx = pad - minX;
  const dy = pad - minY;
  return {
    dx,
    dy,
    width: Math.max(...rights) + dx + pad,
    height: Math.max(...bottoms) + dy + pad,
  };
}

function shiftModel(nodes: DiagramNode[], edges: DiagramEdge[], groups: DiagramGroup[], dx: number, dy: number) {
  for (const node of nodes) {
    node.x += dx;
    node.y += dy;
  }
  for (const group of groups) {
    group.x += dx;
    group.y += dy;
  }
  for (const edge of edges) {
    edge.points = edge.points.map((point) => ({ x: point.x + dx, y: point.y + dy }));
    edge.labelX += dx;
    edge.labelY += dy;
    edge.numberX += dx;
    edge.numberY += dy;
  }
}

export function createElkDiagramLayout(): DiagramLayout {
  return {
    async layout(request: LayoutRequest): Promise<DiagramModel> {
      const graph = pictogramGraph(request.story, request.drillSentenceIds ?? []);
      if (!graph.nodes.length) {
        return { width: 320, height: 200, nodes: [], edges: [], groups: [] };
      }

      const grouped = new Set(graph.groups.flatMap((group) => group.memberIds));
      const children: ElkNode[] = [
        ...graph.nodes.filter((node) => !grouped.has(node.id)).map(elkNode),
        ...graph.groups.map((group) => ({
          id: group.id,
          layoutOptions: GROUP_OPTIONS,
          children: graph.nodes.filter((node) => group.memberIds.includes(node.id)).map(elkNode),
        })),
      ];

      const laid = await elk.layout({
        id: "root",
        layoutOptions: ROOT_OPTIONS,
        children,
        edges: graph.edges.map(elkEdge),
      });

      const placed = new Map<string, { x: number; y: number; width: number; height: number }>();
      const groupBoxes = new Map<string, DiagramGroup>();
      const origins = new Map<string, Point>();
      const rawEdges: ElkExtendedEdge[] = [];
      indexTree(laid, { x: 0, y: 0 }, placed, groupBoxes, origins, rawEdges, new Set(graph.groups.map((group) => group.id)));
      const laidEdges = rawEdges.map((edge) => absolutize(edge, origins));

      const nodes: DiagramNode[] = graph.nodes.map((node) => {
        const at = placed.get(node.id);
        return {
          id: node.id,
          kind: node.kind,
          x: at?.x ?? 0,
          y: at?.y ?? 0,
          width: at?.width ?? node.width,
          height: at?.height ?? node.height,
          name: node.name,
          nameEn: node.nameEn,
          icon: node.icon,
          sentenceIds: node.sentenceIds,
          emphasis: node.emphasis,
          lines: node.lines,
          drill: node.drill,
        };
      });

      const byId = new Map(laidEdges.map((edge) => [edge.id, edge]));
      const edges: DiagramEdge[] = graph.edges.map((edge) => {
        const laidEdge = byId.get(edge.id);
        const points = laidEdge ? sectionPoints(laidEdge) : [];
        const cluster = laidEdge?.labels?.find((label) => label.id === `${edge.id}-cluster`);
        const fallback = points[Math.floor(points.length / 2)] ?? { x: 0, y: 0 };
        const clusterX = cluster?.x ?? fallback.x;
        const clusterY = cluster?.y ?? fallback.y;
        const clusterH = cluster?.height ?? Math.max(edge.labelH, edge.number != null ? PICTOGRAM.number : 0);
        const numberX = clusterX;
        const numberY = clusterY + (clusterH - PICTOGRAM.number) / 2;
        const labelX = edge.number != null ? clusterX + PICTOGRAM.number + 4 : clusterX;
        const labelY = clusterY + (clusterH - edge.labelH) / 2;
        return {
          id: edge.id,
          points: points.length ? points : [fallback],
          label: edge.label,
          labelX,
          labelY,
          labelW: edge.labelW,
          labelH: edge.labelH,
          number: edge.number,
          numberX,
          numberY,
          dashed: edge.dashed,
          sentenceId: edge.sentenceId,
          emphasis: edge.emphasis,
        };
      });

      const groups: DiagramGroup[] = graph.groups.map((group) => {
        const box = groupBoxes.get(group.id);
        return {
          id: group.id,
          label: group.label,
          x: box?.x ?? 0,
          y: box?.y ?? 0,
          w: box?.w ?? 0,
          h: box?.h ?? 0,
        };
      });

      const fitted = contentBounds(nodes, edges, groups);
      shiftModel(nodes, edges, groups, fitted.dx, fitted.dy);
      return { width: fitted.width, height: fitted.height, nodes, edges, groups };
    },
  };
}

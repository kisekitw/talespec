import { passageLabel } from "@/features/requirement-sources/domain/passages";
import { sourcesOf } from "@/features/requirement-sources/domain/review";
import type { Workshop } from "@/features/workshop/domain/workshop";

export type TraceKind = "source" | "sentence" | "story" | "rule" | "example" | "scenario";

export type TraceNode = {
  id: string;
  kind: TraceKind;
  title: string;
  detail?: string;
  sentenceIds: string[];
};

export type TraceEdge = {
  from: string;
  to: string;
};

export type TraceGraph = {
  nodes: TraceNode[];
  edges: TraceEdge[];
};

export function buildTrace(workshop: Workshop): TraceGraph {
  const nodes: TraceNode[] = [];
  const edges: TraceEdge[] = [];
  const nodeIds = new Set<string>();

  const add = (node: TraceNode) => {
    if (nodeIds.has(node.id)) return;
    nodeIds.add(node.id);
    nodes.push(node);
  };
  const link = (from: string, to: string) => {
    if (!edges.some((edge) => edge.from === from && edge.to === to)) {
      edges.push({ from, to });
    }
  };

  for (const story of workshop.stories) {
    for (const sentence of story.sentences) {
      add({
        id: `sentence:${sentence.id}`,
        kind: "sentence",
        title: `第 ${sentence.number} 句`,
        detail: sentence.natural,
        sentenceIds: [sentence.id],
      });
    }
  }

  // Requirement passages the expert confirmed, upstream of their sentences.
  const sentenceIdsByPassage = new Map<string, string[]>();
  for (const story of workshop.stories) {
    for (const sentence of story.sentences) {
      for (const passageId of sentence.sourcePassageIds ?? []) {
        sentenceIdsByPassage.set(passageId, [...(sentenceIdsByPassage.get(passageId) ?? []), sentence.id]);
      }
    }
  }
  for (const source of sourcesOf(workshop)) {
    for (const passage of source.passages) {
      const sentenceIds = sentenceIdsByPassage.get(passage.id);
      if (!sentenceIds) continue;
      add({
        id: `source:${passage.id}`,
        kind: "source",
        title: passageLabel(source, passage),
        detail: passage.text,
        sentenceIds,
      });
      for (const sentenceId of sentenceIds) link(`source:${passage.id}`, `sentence:${sentenceId}`);
    }
  }

  for (const backbone of workshop.map.backbones) {
    for (const step of backbone.steps) {
      for (const story of step.stories) {
        add({
          id: `story:${story.id}`,
          kind: "story",
          title: story.title,
          detail: story.text,
          sentenceIds: story.sourceSentenceIds,
        });
        for (const sentenceId of story.sourceSentenceIds) {
          link(`sentence:${sentenceId}`, `story:${story.id}`);
        }
      }
    }
  }

  for (const map of workshop.exampleMaps) {
    for (const rule of map.rules) {
      add({
        id: `rule:${rule.id}`,
        kind: "rule",
        title: rule.text,
        sentenceIds: map.sentenceIds,
      });
      link(`story:${map.userStoryId}`, `rule:${rule.id}`);
    }
    for (const example of map.examples) {
      add({
        id: `example:${example.id}`,
        kind: "example",
        title: example.title,
        detail: example.prose,
        sentenceIds: map.sentenceIds,
      });
      const rule = map.rules.find((item) => item.id === example.ruleId);
      if (rule) link(`rule:${rule.id}`, `example:${example.id}`);
      else link(`story:${map.userStoryId}`, `example:${example.id}`);
    }
  }

  for (const scenario of workshop.scenarios) {
    add({
      id: `scenario:${scenario.id}`,
      kind: "scenario",
      title: scenario.title,
      detail: scenario.prose,
      sentenceIds: scenario.sentenceIds,
    });
    if (scenario.exampleId && nodeIds.has(`example:${scenario.exampleId}`)) {
      link(`example:${scenario.exampleId}`, `scenario:${scenario.id}`);
    } else if (scenario.userStoryId && nodeIds.has(`story:${scenario.userStoryId}`)) {
      link(`story:${scenario.userStoryId}`, `scenario:${scenario.id}`);
    }
    for (const sentenceId of scenario.sentenceIds) {
      link(`sentence:${sentenceId}`, `scenario:${scenario.id}`);
    }
  }

  return { nodes, edges };
}

export function connectedIds(graph: TraceGraph, startId: string): Set<string> {
  const neighbours = new Map<string, string[]>();
  for (const edge of graph.edges) {
    neighbours.set(edge.from, [...(neighbours.get(edge.from) ?? []), edge.to]);
    neighbours.set(edge.to, [...(neighbours.get(edge.to) ?? []), edge.from]);
  }
  const seen = new Set<string>();
  const queue = [startId];
  while (queue.length) {
    const current = queue.shift();
    if (!current || seen.has(current)) continue;
    seen.add(current);
    for (const next of neighbours.get(current) ?? []) queue.push(next);
  }
  return seen;
}

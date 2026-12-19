import type { DomainStory, IconName, Sentence } from "@/features/domain-story/domain/model";

/** Pixel metrics the SVG renderer and the layout adapter both honour. */
export const PICTOGRAM = {
  icon: 36,
  iconTop: 10,
  nameSize: 15,
  nameEnSize: 11,
  nameGap: 8,
  padX: 14,
  padBottom: 10,
  highlight: 6,
  drillW: 64,
  drillH: 20,
  drillGap: 6,
  notePadX: 10,
  notePadY: 8,
  noteLine: 16,
  noteSize: 13,
  noteMinW: 120,
  noteMaxW: 220,
  labelSize: 14,
  labelPadX: 8,
  labelH: 20,
  number: 26,
  minNodeW: 88,
} as const;

export type PictogramNode = {
  id: string;
  kind: "actor" | "object" | "note";
  width: number;
  height: number;
  name: string;
  nameEn: string;
  icon?: IconName;
  sentenceIds: string[];
  emphasis: boolean;
  lines?: string[];
  drill: boolean;
  groupId?: string;
};

export type PictogramEdge = {
  id: string;
  source: string;
  target: string;
  label: string;
  labelW: number;
  labelH: number;
  number?: number;
  dashed: boolean;
  sentenceId: string;
  emphasis: boolean;
};

export type PictogramGroup = {
  id: string;
  label: string;
  memberIds: string[];
};

export type PictogramGraph = {
  nodes: PictogramNode[];
  edges: PictogramEdge[];
  groups: PictogramGroup[];
};

export function textWidth(text: string, fontSize: number): number {
  let width = 0;
  for (const char of text) {
    width += char.charCodeAt(0) > 255 ? fontSize : fontSize * 0.62;
  }
  return Math.ceil(width);
}

export function wrapNote(text: string, maxWidth = PICTOGRAM.noteMaxW - PICTOGRAM.notePadX * 2): string[] {
  const lines: string[] = [];
  let current = "";
  for (const char of text.trim()) {
    const next = current + char;
    if (current && textWidth(next, PICTOGRAM.noteSize) > maxWidth) {
      lines.push(current);
      current = char;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

export function labelBox(text: string): { width: number; height: number } {
  return {
    width: Math.max(28, textWidth(text, PICTOGRAM.labelSize) + PICTOGRAM.labelPadX * 2),
    height: PICTOGRAM.labelH,
  };
}

function glyphBox(name: string, nameEn: string, drill: boolean): { width: number; height: number } {
  const nameW = textWidth(name, PICTOGRAM.nameSize);
  const nameEnW = textWidth(nameEn, PICTOGRAM.nameEnSize);
  const width = Math.max(PICTOGRAM.minNodeW, PICTOGRAM.icon, nameW, nameEnW, drill ? PICTOGRAM.drillW : 0) + PICTOGRAM.padX * 2 + PICTOGRAM.highlight * 2;
  const height =
    PICTOGRAM.highlight +
    PICTOGRAM.iconTop +
    PICTOGRAM.icon +
    PICTOGRAM.nameGap +
    PICTOGRAM.nameSize +
    4 +
    PICTOGRAM.nameEnSize +
    PICTOGRAM.padBottom +
    (drill ? PICTOGRAM.drillGap + PICTOGRAM.drillH : 0) +
    PICTOGRAM.highlight;
  return { width, height };
}

function noteBox(lines: string[]): { width: number; height: number } {
  const longest = Math.max(...lines.map((line) => textWidth(line, PICTOGRAM.noteSize)), 0);
  return {
    width: Math.min(PICTOGRAM.noteMaxW, Math.max(PICTOGRAM.noteMinW, longest + PICTOGRAM.notePadX * 2)),
    height: Math.max(44, lines.length * PICTOGRAM.noteLine + PICTOGRAM.notePadY * 2),
  };
}

function sentencesOf(story: DomainStory): Sentence[] {
  return [...story.sentences].sort((a, b) => a.number - b.number);
}

function groupOf(story: DomainStory, sentenceId: string): string | undefined {
  return (story.groups ?? []).find((group) => group.sentenceIds.includes(sentenceId))?.id;
}

/** Unpositioned picture derived from the sentence table. Layout places it; the table stays the source. */
export function pictogramGraph(story: DomainStory, drillSentenceIds: readonly string[] = []): PictogramGraph {
  const sentences = sentencesOf(story);
  const drill = new Set(drillSentenceIds);
  const objectMeta = new Map(story.objects.map((object) => [object.id, object]));
  const nodes: PictogramNode[] = [];
  const edges: PictogramEdge[] = [];
  const objectSentences = new Map<string, string[]>();
  const objectDrill = new Set<string>();
  const objectGroup = new Map<string, string>();
  const objectEmphasis = new Map<string, boolean>();

  const rememberObject = (objectId: string, sentence: Sentence) => {
    const list = objectSentences.get(objectId) ?? [];
    list.push(sentence.id);
    objectSentences.set(objectId, list);
    if (drill.has(sentence.id)) objectDrill.add(objectId);
    const groupId = groupOf(story, sentence.id);
    if (groupId && !objectGroup.has(objectId)) objectGroup.set(objectId, groupId);
    if (sentence.differs) objectEmphasis.set(objectId, true);
  };

  for (const sentence of sentences) {
    rememberObject(sentence.objectId, sentence);
    for (const link of sentence.links) rememberObject(link.objectId, sentence);
  }

  for (const actor of story.actors) {
    const related = sentences.filter((sentence) => sentence.actorId === actor.id || sentence.receiverId === actor.id);
    if (!related.length) continue;
    const box = glyphBox(actor.name, actor.nameEn, false);
    nodes.push({
      id: actor.id,
      kind: "actor",
      width: box.width,
      height: box.height,
      name: actor.name,
      nameEn: actor.nameEn,
      icon: actor.icon,
      sentenceIds: related.map((sentence) => sentence.id),
      emphasis: related.some((sentence) => sentence.differs),
      drill: false,
    });
  }

  for (const [objectId, sentenceIds] of objectSentences) {
    const object = objectMeta.get(objectId);
    if (!object) continue;
    const drilled = objectDrill.has(objectId);
    const box = glyphBox(object.name, object.nameEn, drilled);
    nodes.push({
      id: objectId,
      kind: "object",
      width: box.width,
      height: box.height,
      name: object.name,
      nameEn: object.nameEn,
      icon: object.icon,
      sentenceIds,
      emphasis: Boolean(objectEmphasis.get(objectId)),
      drill: drilled,
      groupId: objectGroup.get(objectId),
    });
  }

  for (const sentence of sentences) {
    if (!sentence.annotation) continue;
    const lines = wrapNote(sentence.annotation);
    const box = noteBox(lines);
    nodes.push({
      id: `note:${sentence.id}`,
      kind: "note",
      width: box.width,
      height: box.height,
      name: sentence.annotation,
      nameEn: "",
      sentenceIds: [sentence.id],
      emphasis: Boolean(sentence.differs),
      lines,
      drill: false,
      groupId: groupOf(story, sentence.id),
    });
  }

  const known = new Set(nodes.map((node) => node.id));
  const pushEdge = (edge: PictogramEdge) => {
    if (!known.has(edge.source) || !known.has(edge.target)) return;
    edges.push(edge);
  };

  for (const sentence of sentences) {
    const verbBox = labelBox(sentence.verb);
    pushEdge({
      id: `${sentence.id}-verb`,
      source: sentence.actorId,
      target: sentence.objectId,
      label: sentence.verb,
      labelW: verbBox.width,
      labelH: verbBox.height,
      number: sentence.number,
      dashed: false,
      sentenceId: sentence.id,
      emphasis: Boolean(sentence.differs),
    });
    let previous = sentence.objectId;
    for (const link of sentence.links) {
      const box = labelBox(link.preposition);
      pushEdge({
        id: `${sentence.id}-${link.objectId}`,
        source: previous,
        target: link.objectId,
        label: link.preposition,
        labelW: box.width,
        labelH: box.height,
        dashed: false,
        sentenceId: sentence.id,
        emphasis: Boolean(sentence.differs),
      });
      previous = link.objectId;
    }
    if (sentence.receiverId) {
      const prep = sentence.receiverPrep ?? "給";
      const box = labelBox(prep);
      pushEdge({
        id: `${sentence.id}-to`,
        source: previous,
        target: sentence.receiverId,
        label: prep,
        labelW: box.width,
        labelH: box.height,
        dashed: false,
        sentenceId: sentence.id,
        emphasis: Boolean(sentence.differs),
      });
    }
    if (sentence.annotation) {
      pushEdge({
        id: `${sentence.id}-note`,
        source: sentence.objectId,
        target: `note:${sentence.id}`,
        label: "",
        labelW: 0,
        labelH: 0,
        dashed: true,
        sentenceId: sentence.id,
        emphasis: Boolean(sentence.differs),
      });
    }
  }

  const groups: PictogramGroup[] = (story.groups ?? [])
    .map((group) => ({
      id: group.id,
      label: group.label,
      memberIds: nodes.filter((node) => node.groupId === group.id).map((node) => node.id),
    }))
    .filter((group) => group.memberIds.length > 0);

  return { nodes, edges, groups };
}

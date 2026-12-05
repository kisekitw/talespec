"use client";

import { Glyph } from "@/components/icons";
import { actorOf, diagramTitle, objectOf } from "@/lib/domain/grammar";
import type { DomainStory, Sentence } from "@/lib/domain/types";
import { useEffect, useRef } from "react";

type Point = { x: number; y: number };

type NodeModel = {
  id: string;
  x: number;
  y: number;
  name: string;
  nameEn: string;
  icon: DomainStory["actors"][number]["icon"];
  actor: boolean;
  dim: boolean;
  emphasis: boolean;
};

type ArrowModel = {
  id: string;
  from: Point;
  to: Point;
  label: string;
  number?: number;
  dim: boolean;
  emphasis: boolean;
};

type NoteModel = {
  id: string;
  x: number;
  y: number;
  text: string;
  anchor: Point;
  dim: boolean;
};

type GroupModel = { id: string; label: string; x: number; y: number; w: number; h: number };

const GLYPH = 58;

function shorten(from: Point, to: Point, padStart: number, padEnd: number): [Point, Point] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return [
    { x: from.x + (dx / len) * padStart, y: from.y + (dy / len) * padStart },
    { x: to.x - (dx / len) * padEnd, y: to.y - (dy / len) * padEnd },
  ];
}

export function layoutStory(story: DomainStory, activeNumber?: number | null) {
  const sentences = [...story.sentences].sort((a, b) => a.number - b.number);
  const rowHeights = sentences.map((sentence) => (sentence.annotation ? 188 : 150));
  const top = 20;
  let cursor = top;
  const rowY = sentences.map((_, index) => {
    const y = cursor;
    cursor += rowHeights[index] ?? 156;
    return y;
  });
  const height = Math.max(360, cursor + 28);
  const actorX = 28;
  const actorPos = new Map<string, Point>();
  const placed = story.actors.map((actor, index) => {
    const owned = sentences.flatMap((sentence, sentenceIndex) =>
      sentence.actorId === actor.id || sentence.receiverId === actor.id ? [((rowY[sentenceIndex] ?? top) + 36)] : [],
    );
    const y = owned.length ? owned.reduce((sum, value) => sum + value, 0) / owned.length : 90 + index * 150;
    return { id: actor.id, y };
  });
  placed.sort((a, b) => a.y - b.y);
  placed.forEach((actor, index) => {
    if (index > 0) {
      const previous = placed[index - 1];
      if (previous && actor.y - previous.y < 128) actor.y = previous.y + 128;
    }
  });
  for (const actor of placed) actorPos.set(actor.id, { x: actorX + GLYPH / 2, y: actor.y });
  const lowestActor = placed.reduce((lowest, actor) => Math.max(lowest, actor.y), 0);
  const fittedHeight = Math.max(height, lowestActor + 78);

  const nodes: NodeModel[] = story.actors.map((actor) => {
    const point = actorPos.get(actor.id)!;
    const used = sentences.some(
      (sentence) => sentence.actorId === actor.id || sentence.receiverId === actor.id,
    );
    const dim = activeNumber != null && !sentences.some((sentence) => {
      if (sentence.number !== activeNumber) return false;
      return sentence.actorId === actor.id || sentence.receiverId === actor.id;
    }) && used;
    return {
      id: actor.id,
      x: point.x - GLYPH / 2,
      y: point.y - GLYPH / 2,
      name: actor.name,
      nameEn: actor.nameEn,
      icon: actor.icon,
      actor: true,
      dim: activeNumber != null && dim,
      emphasis: false,
    };
  });

  const arrows: ArrowModel[] = [];
  const notes: NoteModel[] = [];
  let width = 760;

  sentences.forEach((sentence, index) => {
    const dim = activeNumber != null && sentence.number !== activeNumber;
    const y = rowY[index] ?? top;
    const centerY = y + 36;
    let x = 250;
    const place = (objectId: string) => {
      const object = objectOf(story, objectId);
      if (!object) return;
      nodes.push({
        id: object.id,
        x,
        y,
        name: object.name,
        nameEn: object.nameEn,
        icon: object.icon,
        actor: false,
        dim,
        emphasis: Boolean(sentence.differs),
      });
      x += 148;
      width = Math.max(width, x + 40);
    };

    const actor = actorPos.get(sentence.actorId);
    place(sentence.objectId);
    const primary = nodes.find((node) => node.id === sentence.objectId);
    if (actor && primary) {
      arrows.push({
        id: `${sentence.id}-verb`,
        from: actor,
        to: { x: primary.x + GLYPH / 2, y: centerY },
        label: sentence.verb,
        number: sentence.number,
        dim,
        emphasis: Boolean(sentence.differs),
      });
    }
    let previous = primary;
    for (const link of sentence.links) {
      const before = x;
      place(link.objectId);
      const next = nodes.find((node) => node.id === link.objectId);
      if (previous && next) {
        arrows.push({
          id: `${sentence.id}-${link.objectId}`,
          from: { x: previous.x + GLYPH, y: centerY },
          to: { x: next.x, y: centerY },
          label: link.preposition,
          dim,
          emphasis: Boolean(sentence.differs),
        });
      }
      previous = next;
      void before;
    }
    if (sentence.receiverId && previous) {
      const receiver = actorPos.get(sentence.receiverId);
      if (receiver) {
        arrows.push({
          id: `${sentence.id}-to`,
          from: { x: previous.x + GLYPH / 2, y: centerY },
          to: receiver,
          label: sentence.receiverPrep ?? "給",
          dim,
          emphasis: Boolean(sentence.differs),
        });
      }
    }
    if (sentence.annotation && previous) {
      notes.push({
        id: `${sentence.id}-note`,
        x: 250,
        y: y + 108,
        text: sentence.annotation,
        anchor: { x: previous.x + GLYPH / 2, y: y + GLYPH },
        dim,
      });
    }
  });

  const groups: GroupModel[] = (story.groups ?? [])
    .map((group) => {
      const indexes = group.sentenceIds
        .map((id) => sentences.findIndex((sentence) => sentence.id === id))
        .filter((index) => index >= 0);
      if (!indexes.length) return null;
      const first = Math.min(...indexes);
      const last = Math.max(...indexes);
      const y = (rowY[first] ?? top) - 18;
      const bottom = (rowY[last] ?? top) + (rowHeights[last] ?? 156) - 24;
      return { id: group.id, label: group.label, x: 220, y, w: width - 250, h: bottom - y };
    })
    .filter((group): group is GroupModel => Boolean(group));

  const rows = sentences.map((sentence, index) => ({ id: sentence.id, number: sentence.number, y: rowY[index] ?? top }));
  return { width, height: fittedHeight, nodes, arrows, notes, groups, sentences, rows };
}

export function Pictogram({
  story,
  activeNumber = null,
  showGroups = true,
  scrollToActive = false,
  frame = "tall",
}: {
  story: DomainStory;
  activeNumber?: number | null;
  showGroups?: boolean;
  scrollToActive?: boolean;
  frame?: "tall" | "short";
}) {
  const layout = layoutStory(story, activeNumber);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!scrollToActive || activeNumber == null || !scroller.current) return;
    const row = scroller.current.querySelector(`#sent-${story.id}-${activeNumber}`);
    if (!(row instanceof SVGGraphicsElement)) return;
    const box = row.getBBox();
    const scale = scroller.current.clientWidth / layout.width;
    scroller.current.scrollTo({ top: Math.max(0, box.y * scale - 24) });
  }, [activeNumber, story.id, layout.width, scrollToActive]);
  return (
    <figure className="overflow-hidden rounded-[28px] border border-[#e4d3b8] bg-[#fffdf8] shadow-[0_18px_50px_rgba(80,52,20,0.06)]">
      <figcaption className="border-b border-[#f0e4d2] px-5 py-3">
        <p className="font-serif text-lg text-[#2a241e]">{diagramTitle(story)}</p>
        <p className="mt-1 text-sm leading-6 text-[#6d6256]">{story.setting}</p>
        {story.colorLegend ? <p className="mt-2 text-sm text-[#c4551a]">{story.colorLegend}</p> : null}
      </figcaption>
      <div ref={scroller} className={frame === "short" ? "max-h-[34vh] overflow-auto" : "max-h-[58vh] overflow-auto"}>
      <svg
        width="100%"
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        role="img"
        aria-label={diagramTitle(story)}
        className="min-w-[720px] font-sans"
      >
        <defs>
          <marker id="arrow-head" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0 0 L6 3 L0 6" fill="none" stroke="#3a3128" strokeWidth="1.4" />
          </marker>
          <marker id="arrow-head-hot" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0 0 L6 3 L0 6" fill="none" stroke="#c4551a" strokeWidth="1.4" />
          </marker>
        </defs>
        <rect width={layout.width} height={layout.height} fill="#fffdf8" />
        {layout.rows.map((row) => (
          <rect key={row.id} id={`sent-${story.id}-${row.number}`} x="0" y={row.y} width="8" height="8" fill="none" />
        ))}
        {showGroups &&
          layout.groups.map((group) => (
            <g key={group.id}>
              <rect
                x={group.x}
                y={group.y}
                width={group.w}
                height={group.h}
                rx="18"
                fill="#f6f0e4"
                stroke="#c8b89a"
                strokeDasharray="6 6"
              />
              <text x={group.x + 14} y={group.y + 18} fill="#6d5840" fontSize="13">
                {group.label}
              </text>
            </g>
          ))}
        {layout.arrows.map((arrow) => (
          <StoryArrow key={arrow.id} arrow={arrow} />
        ))}
        {layout.notes.map((note) => (
          <g key={note.id} opacity={note.dim ? 0.28 : 1}>
            <path
              d={`M ${note.anchor.x} ${note.anchor.y} L ${note.x + 12} ${note.y}`}
              stroke="#8a8175"
              strokeDasharray="3 4"
              fill="none"
            />
            <rect x={note.x} y={note.y} width={Math.min(420, note.text.length * 14 + 28)} height="36" rx="8" fill="#f4f1ea" stroke="#b7b1a6" />
            <text x={note.x + 12} y={note.y + 23} fill="#3f3a34" fontSize="13">
              {note.text}
            </text>
          </g>
        ))}
        {layout.nodes.map((node) => (
          <g key={node.id} opacity={node.dim ? 0.28 : 1} id={node.actor ? undefined : undefined}>
            {node.actor ? (
              <circle cx={node.x + GLYPH / 2} cy={node.y + GLYPH / 2} r="38" fill="#e7f1fb" stroke="#7ea0c4" />
            ) : null}
            <g transform={`translate(${node.x} ${node.y})`} color={node.emphasis ? "#c4551a" : "#2c261f"}>
              <Glyph name={node.icon} size={GLYPH} />
            </g>
            <text
              x={node.x + GLYPH / 2}
              y={node.y + GLYPH + 18}
              textAnchor="middle"
              fill={node.emphasis ? "#c4551a" : "#241e18"}
              fontSize="14"
            >
              {node.name}
            </text>
            <text x={node.x + GLYPH / 2} y={node.y + GLYPH + 34} textAnchor="middle" fill="#8a7d70" fontSize="11">
              {node.nameEn}
            </text>
          </g>
        ))}
      </svg>
      </div>
    </figure>
  );
}

function StoryArrow({ arrow }: { arrow: ArrowModel }) {
  const [start, end] = shorten(arrow.from, arrow.to, arrow.number ? 40 : 34, 36);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy) || 1;
  const bend = arrow.number ? -26 : 0;
  const cx = (start.x + end.x) / 2 + (-dy / len) * bend;
  const cy = (start.y + end.y) / 2 + (dx / len) * bend;
  const color = arrow.emphasis ? "#c4551a" : "#3a3128";
  const labelX = arrow.number ? start.x + dx * 0.42 : (start.x + end.x) / 2;
  const labelY = arrow.number ? start.y + dy * 0.42 - 12 : (start.y + end.y) / 2 - 10;
  return (
    <g opacity={arrow.dim ? 0.22 : 1}>
      <path
        d={`M ${start.x} ${start.y} Q ${cx} ${cy} ${end.x} ${end.y}`}
        fill="none"
        stroke={color}
        strokeWidth={arrow.number ? 2.2 : 1.5}
        markerEnd={arrow.emphasis ? "url(#arrow-head-hot)" : "url(#arrow-head)"}
      />
      {arrow.number ? (
        <g>
          <circle cx={start.x + 18} cy={start.y - 16} r="12" fill="#fffdf8" stroke={color} />
          <text x={start.x + 18} y={start.y - 12} textAnchor="middle" fontSize="11" fill={color}>
            {String(arrow.number).padStart(2, "0")}
          </text>
        </g>
      ) : null}
      <text x={labelX} y={labelY} textAnchor="middle" fontSize="13" fill={color}>
        {arrow.label}
      </text>
    </g>
  );
}

export function activeSentence(story: DomainStory, number: number | null): Sentence | undefined {
  if (number == null) return undefined;
  return story.sentences.find((sentence) => sentence.number === number);
}

export function sentenceActorName(story: DomainStory, sentence: Sentence): string {
  return actorOf(story, sentence.actorId)?.name ?? "";
}

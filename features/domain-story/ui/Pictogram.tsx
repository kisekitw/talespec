"use client";

import { Glyph } from "@/features/domain-story/ui/icons";
import { Button } from "@/shared/ui/button";
import { layoutDiagram, type DiagramModel } from "@/features/domain-story/ui/diagram-layout";
import type { DomainStory, Sentence } from "@/features/domain-story/domain/model";
import { actorOf } from "@/features/domain-story/domain/grammar";
import { Maximize2, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

type ViewBox = { x: number; y: number; w: number; h: number };

function pointAlong(points: { x: number; y: number }[], distance: number) {
  let left = distance;
  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index];
    const b = points[index + 1];
    if (!a || !b) continue;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length >= left) {
      const t = length === 0 ? 0 : left / length;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    left -= length;
  }
  return points[0] ?? { x: 0, y: 0 };
}

function edgePath(points: { x: number; y: number }[]) {
  if (!points.length) return "";
  return points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
}

function reveal(story: DomainStory, through: number | null): DomainStory {
  if (through == null) return story;
  const sentences = story.sentences.filter((sentence) => sentence.number > 0 && sentence.number <= through);
  const actorIds = new Set<string>();
  const objectIds = new Set<string>();
  for (const sentence of sentences) {
    actorIds.add(sentence.actorId);
    if (sentence.receiverId) actorIds.add(sentence.receiverId);
    objectIds.add(sentence.objectId);
    for (const link of sentence.links) objectIds.add(link.objectId);
  }
  return {
    ...story,
    actors: story.actors.filter((actor) => actorIds.has(actor.id)),
    objects: story.objects.filter((object) => objectIds.has(object.id)),
    sentences,
    groups: (story.groups ?? [])
      .map((group) => ({ ...group, sentenceIds: group.sentenceIds.filter((id) => sentences.some((sentence) => sentence.id === id)) }))
      .filter((group) => group.sentenceIds.length > 0),
  };
}

export function Pictogram({
  story,
  activeNumber = null,
  visibleThrough = null,
  showGroups = true,
  drillSentenceIds = [],
  onDrill,
}: {
  story: DomainStory;
  activeNumber?: number | null;
  /** Egon-style replay: only sentences 1..n are on the canvas. */
  visibleThrough?: number | null;
  showGroups?: boolean;
  drillSentenceIds?: string[];
  onDrill?: (sentenceId: string) => void;
  scrollToActive?: boolean;
  frame?: "tall" | "short";
}) {
  const drawn = useMemo(() => reveal(story, visibleThrough), [story, visibleThrough]);
  const [model, setModel] = useState<DiagramModel | null>(null);
  const [view, setView] = useState<ViewBox>({ x: 0, y: 0, w: 800, h: 480 });
  const fitted = useRef<ViewBox>({ x: 0, y: 0, w: 800, h: 480 });
  const drag = useRef<{ x: number; y: number; view: ViewBox } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const signature = useMemo(
    () =>
      JSON.stringify({
        id: drawn.id,
        through: visibleThrough,
        actors: drawn.actors.map((actor) => actor.id),
        objects: drawn.objects.map((object) => object.id),
        sentences: drawn.sentences.map((sentence) => [sentence.id, sentence.verb, sentence.annotation, sentence.differs]),
      }),
    [drawn, visibleThrough],
  );

  useEffect(() => {
    let cancelled = false;
    layoutDiagram(drawn).then((next) => {
      if (cancelled) return;
      setModel(next);
      const box = { x: -8, y: -8, w: next.width + 16, h: next.height + 16 };
      fitted.current = box;
      setView(box);
    });
    return () => {
      cancelled = true;
    };
    // signature captures the drawable content; story object identity changes often.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      const factor = event.deltaY > 0 ? 1.08 : 0.92;
      setView((current) => {
        const w = Math.min(current.w * 4, Math.max(current.w * 0.2, current.w * factor));
        const h = Math.min(current.h * 4, Math.max(current.h * 0.2, current.h * factor));
        const anchorX = current.x + px * current.w;
        const anchorY = current.y + py * current.h;
        return { x: anchorX - px * w, y: anchorY - py * h, w, h };
      });
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [model]);

  const isCurrent = (sentenceIds: string[]) => {
    if (activeNumber == null) return false;
    return drawn.sentences.some((sentence) => sentence.number === activeNumber && sentenceIds.includes(sentence.id));
  };

  return (
    <figure className="overflow-hidden rounded-lg border border-[#DBDAF1] bg-white" data-testid="pictogram">
      <figcaption className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DBDAF1] px-4 py-3">
        <div>
          <p className="text-sm font-medium text-[#2B2A3E]">{story.title}</p>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-[#555464]">{story.setting}</p>
          {story.colorLegend ? <p className="mt-1 text-xs text-orange-700">{story.colorLegend}</p> : null}
        </div>
        <div className="flex items-center gap-1">
          <Button type="button" size="icon" variant="outline" title="縮小" aria-label="縮小" onClick={() => setView((current) => ({ ...current, w: current.w * 1.15, h: current.h * 1.15 }))}>
            <Minus className="h-4 w-4" />
          </Button>
          <Button type="button" size="icon" variant="outline" title="放大" aria-label="放大" onClick={() => setView((current) => ({ ...current, w: current.w * 0.85, h: current.h * 0.85 }))}>
            <Plus className="h-4 w-4" />
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setView(fitted.current)}>
            <Maximize2 className="h-3.5 w-3.5" />
            適合畫面
          </Button>
        </div>
      </figcaption>
      <div className="relative h-[560px] bg-[linear-gradient(to_right,#f1f5f9_1px,transparent_1px),linear-gradient(to_bottom,#f1f5f9_1px,transparent_1px)] bg-[size:24px_24px]">
        {!model || drawn.sentences.length === 0 ? (
          <div className="grid h-full place-items-center px-6 text-center text-sm text-[#555464]">
            {visibleThrough === 0 ? "從第一句開始。已經說過的句子會留在畫面上。" : "還沒有句子。請領域專家從第一句開始。"}
          </div>
        ) : (
          <svg
            ref={svgRef}
            role="img"
            aria-label={`${story.title}。${story.setting}`}
            viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
            className="h-full w-full cursor-grab touch-none"
            onPointerDown={(event) => {
              (event.currentTarget as SVGSVGElement).setPointerCapture(event.pointerId);
              drag.current = { x: event.clientX, y: event.clientY, view };
            }}
            onPointerMove={(event) => {
              if (!drag.current || !svgRef.current) return;
              const rect = svgRef.current.getBoundingClientRect();
              const dx = ((event.clientX - drag.current.x) / rect.width) * drag.current.view.w;
              const dy = ((event.clientY - drag.current.y) / rect.height) * drag.current.view.h;
              setView({ ...drag.current.view, x: drag.current.view.x - dx, y: drag.current.view.y - dy });
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
          >
            <defs>
              <marker id={`arrow-${story.id}`} markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                <path d="M0 0 L7 3 L0 6" fill="none" stroke="#334155" strokeWidth="1.4" />
              </marker>
              <marker id={`arrow-hot-${story.id}`} markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                <path d="M0 0 L7 3 L0 6" fill="none" stroke="#C2410C" strokeWidth="1.4" />
              </marker>
            </defs>
            {showGroups &&
              model.groups.map((group) => (
                <g key={group.id}>
                  <rect x={group.x} y={group.y} width={group.w} height={group.h} rx="8" fill="#f8fafc" stroke="#cbd5e1" strokeDasharray="5 4" />
                  <text x={group.x + 8} y={group.y + 14} fill="#64748b" fontSize="11">
                    {group.label}
                  </text>
                </g>
              ))}
            {model.edges.map((edge) => {
              const current = isCurrent([edge.sentenceId]);
              const color = current ? "#10069F" : edge.emphasis ? "#C2410C" : "#1e293b";
              const numberAt = edge.number ? pointAlong(edge.points, 28) : null;
              return (
                <g key={edge.id}>
                  <path
                    d={edgePath(edge.points)}
                    fill="none"
                    stroke={color}
                    strokeWidth={edge.number ? 2.2 : 1.6}
                    strokeDasharray={edge.dashed ? "4 4" : undefined}
                    markerEnd={edge.dashed ? undefined : edge.emphasis ? `url(#arrow-hot-${story.id})` : `url(#arrow-${story.id})`}
                  />
                  {numberAt && edge.number ? (
                    <g>
                      <circle cx={numberAt.x} cy={numberAt.y} r="13" fill="#fff" stroke="#10069F" strokeWidth="1.6" />
                      <text x={numberAt.x} y={numberAt.y + 5} textAnchor="middle" fontSize="13" fontWeight="600" fill="#10069F">
                        {edge.number}
                      </text>
                    </g>
                  ) : null}
                  {edge.label ? (
                    <g>
                      <rect x={edge.labelX} y={edge.labelY} width={edge.labelW} height={edge.labelH} rx="4" fill="#fff" stroke="#e2e8f0" />
                      <text x={edge.labelX + edge.labelW / 2} y={edge.labelY + 15} textAnchor="middle" fontSize="14" fill={color}>
                        {edge.label}
                      </text>
                    </g>
                  ) : null}
                </g>
              );
            })}
            {model.nodes.map((node) => {
              const current = isCurrent(node.sentenceIds);
              return (
                <g key={node.id} transform={`translate(${node.x} ${node.y})`}>
                  {current && node.kind !== "note" ? (
                    <rect x="4" y="0" width={node.width - 8} height="58" rx="10" fill="#eff6ff" stroke="#10069F" strokeWidth="1.5" />
                  ) : null}
                  {node.kind === "actor" ? (
                    <circle cx={node.width / 2} cy="28" r="24" fill="#eff6ff" stroke={current ? "#10069F" : "#334155"} strokeWidth="1.6" />
                  ) : null}
                  {node.kind === "note" ? (
                    <rect width={node.width} height={node.height} rx="6" fill="#fffbeb" stroke="#d97706" strokeDasharray="4 3" />
                  ) : null}
                  {node.kind !== "note" && node.icon ? (
                    <g transform={`translate(${node.width / 2 - 18} 8)`} color={node.emphasis ? "#C2410C" : "#0f172a"}>
                      <Glyph name={node.icon} size={36} />
                    </g>
                  ) : null}
                  {node.kind === "note" ? (
                    node.lines?.map((line, index) => (
                      <text key={line + index} x="10" y={18 + index * 16} fontSize="13" fill="#334155">
                        {line}
                      </text>
                    ))
                  ) : (
                    <>
                      <text x={node.width / 2} y="70" textAnchor="middle" fontSize="15" fontWeight="600" fill={node.emphasis ? "#C2410C" : "#0f172a"}>
                        {node.name}
                      </text>
                      <text x={node.width / 2} y="84" textAnchor="middle" fontSize="11" fill="#64748b">
                        {node.nameEn}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
            {model.edges
              .filter((edge) => edge.number && drillSentenceIds.includes(edge.sentenceId))
              .map((edge) => {
                const at = edge.points.at(-1);
                if (!at) return null;
                return (
                  <g
                    key={`drill-${edge.sentenceId}`}
                    transform={`translate(${at.x + 8} ${at.y - 28})`}
                    style={{ cursor: "pointer" }}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDrill?.(edge.sentenceId);
                    }}
                  >
                    <rect width="64" height="20" rx="10" fill="#fff" stroke="#10069F" />
                    <text x="32" y="14" textAnchor="middle" fontSize="11" fill="#10069F">
                      更細
                    </text>
                  </g>
                );
              })}
          </svg>
        )}
      </div>
    </figure>
  );
}

export function activeSentence(story: DomainStory, number: number | null): Sentence | undefined {
  if (number == null) return undefined;
  return story.sentences.find((sentence) => sentence.number === number);
}

export function sentenceActorName(story: DomainStory, sentence: Sentence): string {
  return actorOf(story, sentence.actorId)?.name ?? "";
}

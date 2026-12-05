"use client";

import { Glyph } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { diagramTitle } from "@/lib/domain/grammar";
import { layoutDiagram, type DiagramModel } from "@/lib/diagram/layout";
import type { DomainStory, Sentence } from "@/lib/domain/types";
import { actorOf } from "@/lib/domain/grammar";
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

export function Pictogram({
  story,
  activeNumber = null,
  showGroups = true,
}: {
  story: DomainStory;
  activeNumber?: number | null;
  showGroups?: boolean;
  scrollToActive?: boolean;
  frame?: "tall" | "short";
}) {
  const [model, setModel] = useState<DiagramModel | null>(null);
  const [view, setView] = useState<ViewBox>({ x: 0, y: 0, w: 800, h: 480 });
  const fitted = useRef<ViewBox>({ x: 0, y: 0, w: 800, h: 480 });
  const drag = useRef<{ x: number; y: number; view: ViewBox } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const signature = useMemo(
    () =>
      JSON.stringify({
        id: story.id,
        actors: story.actors.map((actor) => actor.id),
        objects: story.objects.map((object) => object.id),
        sentences: story.sentences.map((sentence) => [sentence.id, sentence.verb, sentence.annotation, sentence.differs]),
      }),
    [story],
  );

  useEffect(() => {
    let cancelled = false;
    layoutDiagram(story).then((next) => {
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

  const involved = (sentenceIds: string[]) => {
    if (activeNumber == null) return true;
    return story.sentences.some((sentence) => sentence.number === activeNumber && sentenceIds.includes(sentence.id));
  };

  return (
    <figure className="overflow-hidden rounded-lg border border-slate-200 bg-white" data-testid="pictogram">
      <figcaption className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div>
          <p className="text-sm font-medium text-slate-900">{diagramTitle(story)}</p>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-500">{story.setting}</p>
          {story.colorLegend ? <p className="mt-1 text-xs text-orange-700">{story.colorLegend}</p> : null}
        </div>
        <div className="flex items-center gap-1">
          <Button type="button" size="icon" variant="outline" aria-label="縮小" onClick={() => setView((current) => ({ ...current, w: current.w * 1.15, h: current.h * 1.15 }))}>
            <Minus className="h-4 w-4" />
          </Button>
          <Button type="button" size="icon" variant="outline" aria-label="放大" onClick={() => setView((current) => ({ ...current, w: current.w * 0.85, h: current.h * 0.85 }))}>
            <Plus className="h-4 w-4" />
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setView(fitted.current)}>
            <Maximize2 className="h-3.5 w-3.5" />
            適合畫面
          </Button>
        </div>
      </figcaption>
      <div className="relative h-[560px] bg-[linear-gradient(to_right,#f1f5f9_1px,transparent_1px),linear-gradient(to_bottom,#f1f5f9_1px,transparent_1px)] bg-[size:24px_24px]">
        {!model || (story.sentences.length === 0 && story.actors.length === 0) ? (
          <div className="grid h-full place-items-center text-sm text-slate-500">還沒有句子。請領域專家從第一句開始。</div>
        ) : (
          <svg
            ref={svgRef}
            role="img"
            aria-label={diagramTitle(story)}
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
              const on = involved([edge.sentenceId]);
              const color = edge.emphasis ? "#C2410C" : "#334155";
              const numberAt = edge.number ? pointAlong(edge.points, 26) : null;
              return (
                <g key={edge.id} opacity={on ? 1 : 0.16}>
                  <path
                    d={edgePath(edge.points)}
                    fill="none"
                    stroke={color}
                    strokeWidth={edge.number ? 1.7 : 1.25}
                    strokeDasharray={edge.dashed ? "4 4" : undefined}
                    markerEnd={edge.dashed ? undefined : edge.emphasis ? `url(#arrow-hot-${story.id})` : `url(#arrow-${story.id})`}
                  />
                  {numberAt && edge.number ? (
                    <g>
                      <circle cx={numberAt.x} cy={numberAt.y} r="11" fill="#fff" stroke="#1570EF" />
                      <text x={numberAt.x} y={numberAt.y + 4} textAnchor="middle" fontSize="11" fill="#175CD3">
                        {edge.number}
                      </text>
                    </g>
                  ) : null}
                  {edge.label ? (
                    <g>
                      <rect x={edge.labelX} y={edge.labelY} width={edge.labelW} height={edge.labelH} rx="4" fill="#fff" stroke="#e2e8f0" />
                      <text x={edge.labelX + edge.labelW / 2} y={edge.labelY + 14} textAnchor="middle" fontSize="12" fill={color}>
                        {edge.label}
                      </text>
                    </g>
                  ) : null}
                </g>
              );
            })}
            {model.nodes.map((node) => {
              const on = involved(node.sentenceIds);
              return (
                <g key={node.id} opacity={on ? 1 : 0.2} transform={`translate(${node.x} ${node.y})`}>
                  {node.kind === "actor" ? (
                    <circle cx={node.width / 2} cy="28" r="22" fill="#eff6ff" stroke="#1570EF" />
                  ) : null}
                  {node.kind === "note" ? (
                    <rect width={node.width} height={node.height} rx="6" fill="#fff" stroke="#cbd5e1" strokeDasharray="4 3" />
                  ) : null}
                  {node.kind !== "note" && node.icon ? (
                    <g transform={`translate(${node.width / 2 - 16} 10)`} color={node.emphasis ? "#C2410C" : "#0f172a"}>
                      <Glyph name={node.icon} size={32} />
                    </g>
                  ) : null}
                  {node.kind === "note" ? (
                    node.lines?.map((line, index) => (
                      <text key={line + index} x="10" y={18 + index * 16} fontSize="12" fill="#334155">
                        {line}
                      </text>
                    ))
                  ) : (
                    <>
                      <text x={node.width / 2} y="72" textAnchor="middle" fontSize="13" fill={node.emphasis ? "#C2410C" : "#0f172a"}>
                        {node.name}
                      </text>
                      <text x={node.width / 2} y="86" textAnchor="middle" fontSize="10" fill="#64748b">
                        {node.nameEn}
                      </text>
                    </>
                  )}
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

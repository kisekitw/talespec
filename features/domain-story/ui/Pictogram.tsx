"use client";

import { Glyph } from "@/features/domain-story/ui/icons";
import { StepCards } from "@/features/domain-story/ui/StepCards";
import { Button } from "@/shared/ui/button";
import { useDiagramLayout } from "@/features/domain-story/ui/diagram-services";
import type { DiagramModel } from "@/features/domain-story/application/diagram-layout";
import { PICTOGRAM } from "@/features/domain-story/domain/pictogram";
import type { DomainStory, Sentence } from "@/features/domain-story/domain/model";
import { actorOf } from "@/features/domain-story/domain/grammar";
import { Maximize2, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

type ViewBox = { x: number; y: number; w: number; h: number };
type PictureMode = "cards" | "diagram";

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

function useNarrowViewport() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const sync = () => setNarrow(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return narrow;
}

export function Pictogram({
  story,
  activeNumber = null,
  visibleThrough = null,
  showGroups = true,
  drillSentenceIds = [],
  onDrill,
  onSelect,
}: {
  story: DomainStory;
  activeNumber?: number | null;
  visibleThrough?: number | null;
  showGroups?: boolean;
  drillSentenceIds?: string[];
  onDrill?: (sentenceId: string) => void;
  onSelect?: (number: number) => void;
  scrollToActive?: boolean;
  frame?: "tall" | "short";
}) {
  const layout = useDiagramLayout();
  const drawn = useMemo(() => reveal(story, visibleThrough), [story, visibleThrough]);
  const narrow = useNarrowViewport();
  const [override, setOverride] = useState<PictureMode | null>(null);
  const mode: PictureMode = override ?? (narrow ? "cards" : "diagram");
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
        drill: drillSentenceIds,
        actors: drawn.actors.map((actor) => [actor.id, actor.name, actor.nameEn]),
        objects: drawn.objects.map((object) => [object.id, object.name, object.nameEn]),
        sentences: drawn.sentences.map((sentence) => [sentence.id, sentence.verb, sentence.annotation, sentence.differs, sentence.receiverId]),
      }),
    [drawn, visibleThrough, drillSentenceIds],
  );

  useEffect(() => {
    setOverride(null);
  }, [narrow, drawn.id]);

  useEffect(() => {
    let cancelled = false;
    layout.layout({ story: drawn, drillSentenceIds }).then((next) => {
      if (cancelled) return;
      setModel(next);
      const box = { x: 0, y: 0, w: next.width, h: next.height };
      fitted.current = box;
      setView(box);
    });
    return () => {
      cancelled = true;
    };
    // signature captures the drawable content; story object identity changes often.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, layout]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || mode !== "diagram") return;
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
  }, [model, mode]);

  const isCurrent = (sentenceIds: string[]) => {
    if (activeNumber == null) return false;
    return drawn.sentences.some((sentence) => sentence.number === activeNumber && sentenceIds.includes(sentence.id));
  };

  const selectSentence = (sentenceIds: string[]) => {
    const current = drawn.sentences.find((sentence) => sentence.number === activeNumber && sentenceIds.includes(sentence.id));
    const sentence = current ?? drawn.sentences.find((item) => sentenceIds.includes(item.id));
    if (sentence) onSelect?.(sentence.number);
  };

  return (
    <figure className="overflow-hidden rounded-lg border border-[#DBDAF1] bg-white" data-testid="pictogram" data-view={mode}>
      <figcaption className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DBDAF1] px-4 py-3">
        <div>
          <p className="text-sm font-medium text-[#2B2A3E]">{story.title}</p>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-[#555464]">{story.setting}</p>
          {story.colorLegend ? <p className="mt-1 text-xs text-orange-700">{story.colorLegend}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <div className="flex items-center gap-1" role="group" aria-label="圖的看法">
            <Button type="button" size="sm" variant={mode === "cards" ? "default" : "outline"} aria-pressed={mode === "cards"} onClick={() => setOverride("cards")}>
              步驟卡片
            </Button>
            <Button type="button" size="sm" variant={mode === "diagram" ? "default" : "outline"} aria-pressed={mode === "diagram"} onClick={() => setOverride("diagram")}>
              檢視全圖
            </Button>
          </div>
          {mode === "diagram" ? (
            <>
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
            </>
          ) : null}
        </div>
      </figcaption>
      {drawn.sentences.length === 0 ? (
        <div className="grid h-[560px] place-items-center px-6 text-center text-sm text-[#555464]">
          {visibleThrough === 0 ? "從第一句開始。已經說過的句子會留在畫面上。" : "還沒有句子。請領域專家從第一句開始。"}
        </div>
      ) : mode === "cards" ? (
        <div className="max-h-[560px] overflow-auto bg-[#F8F8FC]">
          <StepCards story={drawn} activeNumber={activeNumber} drillSentenceIds={drillSentenceIds} onSelect={onSelect} onDrill={onDrill} />
        </div>
      ) : (
        <div className="relative h-[min(72vh,720px)] bg-[linear-gradient(to_right,#f1f5f9_1px,transparent_1px),linear-gradient(to_bottom,#f1f5f9_1px,transparent_1px)] bg-[size:24px_24px]">
          {!model ? (
            <div className="grid h-full place-items-center px-6 text-center text-sm text-[#555464]">正在排出這張圖…</div>
          ) : (
            <svg
              ref={svgRef}
              role="img"
              aria-label={`${story.title}。${story.setting}`}
              viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
              className="h-full w-full cursor-grab touch-none"
              data-testid="diagram-canvas"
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
                  <g key={group.id} data-testid="diagram-group" data-group={group.id}>
                    <rect x={group.x} y={group.y} width={group.w} height={group.h} rx="8" fill="#f8fafc" stroke="#cbd5e1" strokeDasharray="5 4" />
                    <text x={group.x + 10} y={group.y + 18} fill="#64748b" fontSize="11">
                      {group.label}
                    </text>
                  </g>
                ))}
              {model.edges.map((edge) => {
                const current = isCurrent([edge.sentenceId]);
                const color = current ? "#10069F" : edge.emphasis ? "#C2410C" : "#1e293b";
                return (
                  <g
                    key={edge.id}
                    data-testid="diagram-edge"
                    data-edge={edge.id}
                    data-sentence={edge.sentenceId}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      selectSentence([edge.sentenceId]);
                    }}
                  >
                    <path
                      d={edgePath(edge.points)}
                      fill="none"
                      stroke={color}
                      strokeWidth={edge.number ? 2.2 : 1.6}
                      strokeDasharray={edge.dashed ? "4 4" : undefined}
                      markerEnd={edge.dashed ? undefined : edge.emphasis ? `url(#arrow-hot-${story.id})` : `url(#arrow-${story.id})`}
                    />
                    {edge.number != null ? (
                      <g data-testid="diagram-number" data-number={edge.number}>
                        <circle cx={edge.numberX + PICTOGRAM.number / 2} cy={edge.numberY + PICTOGRAM.number / 2} r="12" fill="#fff" stroke="#10069F" strokeWidth="1.6" />
                        <text x={edge.numberX + PICTOGRAM.number / 2} y={edge.numberY + PICTOGRAM.number / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="600" fill="#10069F">
                          {edge.number}
                        </text>
                      </g>
                    ) : null}
                    {edge.label ? (
                      <g data-testid="diagram-edge-label" data-label={edge.label}>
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
                const iconX = (node.width - PICTOGRAM.icon) / 2;
                const iconY = PICTOGRAM.highlight + PICTOGRAM.iconTop;
                const nameY = iconY + PICTOGRAM.icon + PICTOGRAM.nameGap + 12;
                const nameEnY = nameY + 16;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x} ${node.y})`}
                    data-testid={node.kind === "note" ? "diagram-note" : "diagram-node"}
                    data-node={node.id}
                    data-kind={node.kind}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      selectSentence(node.sentenceIds);
                    }}
                  >
                    {current && node.kind !== "note" ? (
                      <rect x="2" y="2" width={node.width - 4} height={PICTOGRAM.highlight + PICTOGRAM.iconTop + PICTOGRAM.icon + 4} rx="10" fill="#eff6ff" stroke="#10069F" strokeWidth="1.5" />
                    ) : null}
                    {node.kind === "actor" ? (
                      <circle cx={node.width / 2} cy={iconY + PICTOGRAM.icon / 2} r="24" fill="#eff6ff" stroke={current ? "#10069F" : "#334155"} strokeWidth="1.6" />
                    ) : null}
                    {node.kind === "note" ? <rect width={node.width} height={node.height} rx="6" fill="#fffbeb" stroke="#d97706" strokeDasharray="4 3" /> : null}
                    {node.kind !== "note" && node.icon ? (
                      <g transform={`translate(${iconX} ${iconY})`} color={node.emphasis ? "#C2410C" : "#0f172a"}>
                        <Glyph name={node.icon} size={PICTOGRAM.icon} />
                      </g>
                    ) : null}
                    {node.kind === "note" ? (
                      node.lines?.map((line, index) => (
                        <text key={line + index} x={PICTOGRAM.notePadX} y={PICTOGRAM.notePadY + 12 + index * PICTOGRAM.noteLine} fontSize={PICTOGRAM.noteSize} fill="#334155">
                          {line}
                        </text>
                      ))
                    ) : (
                      <>
                        <text x={node.width / 2} y={nameY} textAnchor="middle" fontSize={PICTOGRAM.nameSize} fontWeight="600" fill={node.emphasis ? "#C2410C" : "#0f172a"}>
                          {node.name}
                        </text>
                        <text x={node.width / 2} y={nameEnY} textAnchor="middle" fontSize={PICTOGRAM.nameEnSize} fill="#64748b">
                          {node.nameEn}
                        </text>
                      </>
                    )}
                    {node.drill ? (
                      <g
                        data-testid="diagram-drill"
                        transform={`translate(${(node.width - PICTOGRAM.drillW) / 2} ${node.height - PICTOGRAM.highlight - PICTOGRAM.drillH})`}
                        style={{ cursor: "pointer" }}
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={(event) => {
                          event.stopPropagation();
                          const sentenceId = node.sentenceIds.find((id) => drillSentenceIds.includes(id));
                          if (sentenceId) onDrill?.(sentenceId);
                        }}
                      >
                        <rect width={PICTOGRAM.drillW} height={PICTOGRAM.drillH} rx="10" fill="#fff" stroke="#10069F" />
                        <text x={PICTOGRAM.drillW / 2} y="14" textAnchor="middle" fontSize="11" fill="#10069F">
                          更細
                        </text>
                      </g>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      )}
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

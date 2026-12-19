"use client";

import { ScreenTip } from "@/features/workshop/ui/ScreenTip";
import { buildTrace, connectedIds, type TraceKind } from "@/features/traceability/domain/trace";
import type { Workshop } from "@/features/workshop/domain/workshop";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

const order: TraceKind[] = ["source", "sentence", "story", "rule", "example", "scenario"];
const labels: Record<TraceKind, string> = {
  source: "需求來源",
  sentence: "句子",
  story: "故事",
  rule: "規則",
  example: "例子",
  scenario: "情境",
};

export function TraceScreen({ workshop }: { workshop: Workshop }) {
  const graph = buildTrace(workshop);
  const params = useSearchParams();
  const router = useRouter();
  const selected = params.get("node") ?? `sentence:${workshop.scenarios[0]?.sentenceIds[0] ?? workshop.stories[0]?.sentences[0]?.id}`;
  const connected = connectedIds(graph, selected);
  const focusIds = connected.has(selected) ? connected : new Set([selected]);

  function hrefFor(id: string, kind: TraceKind): string | null {
    if (kind === "source") return `/w/${workshop.id}/sources?passage=${encodeURIComponent(id.replace("source:", ""))}`;
    if (kind === "sentence") {
      const sentenceId = id.replace("sentence:", "");
      const story = workshop.stories.find((item) => item.sentences.some((sentence) => sentence.id === sentenceId));
      const sentence = story?.sentences.find((item) => item.id === sentenceId);
      if (!story || !sentence) return null;
      return `/w/${workshop.id}/replay?story=${story.id}&n=${sentence.number}`;
    }
    if (kind === "scenario") return `/w/${workshop.id}/scenarios?scenario=${id.replace("scenario:", "")}`;
    if (kind === "story") {
      const storyId = id.replace("story:", "");
      const candidate = workshop.exampleMaps.some((map) => map.userStoryId === storyId);
      return candidate ? `/w/${workshop.id}/examples?story=${storyId}` : `/w/${workshop.id}/map`;
    }
    if (kind === "example") {
      const exampleId = id.replace("example:", "");
      const scenario = workshop.scenarios.find((item) => item.exampleId === exampleId);
      return scenario ? `/w/${workshop.id}/scenarios?scenario=${scenario.id}` : null;
    }
    return null;
  }

  return (
    <div data-testid="trace-screen" className="space-y-4">
      <div>
        <h1 className="font-semibold text-4xl">追溯</h1>
        <div className="mt-2">
          <ScreenTip id="trace" summary="點任何一張卡片，和它相關的會一起亮起來；兩邊都能點回去。" />
        </div>
      </div>
      <div className={`grid gap-3 ${graph.nodes.some((node) => node.kind === "source") ? "lg:grid-cols-6" : "lg:grid-cols-5"}`}>
        {order.filter((kind) => kind !== "source" || graph.nodes.some((node) => node.kind === "source")).map((kind) => (
          <section key={kind} className="space-y-2">
            <h2 className="text-sm text-[#555464]">{labels[kind]}</h2>
            {graph.nodes
              .filter((node) => node.kind === kind)
              .map((node) => {
                const on = focusIds.has(node.id);
                const destination = hrefFor(node.id, kind);
                return (
                  <button
                    key={node.id}
                    type="button"
                    aria-pressed={node.id === selected}
                    data-testid="trace-node"
                    data-kind={kind}
                    data-state={node.id === selected ? "selected" : on ? "related" : "dim"}
                    onClick={() => router.replace(`/w/${workshop.id}/trace?node=${encodeURIComponent(node.id)}`)}
                    className={`block w-full rounded-2xl border px-3 py-2 text-left text-sm leading-5 ${
                      node.id === selected
                        ? "border-[#10069F] bg-[#E9EBFA]"
                        : on
                          ? "border-[#DBDAF1] bg-white"
                          : "border-transparent bg-[#F6F8F9] text-[#555464]"
                    }`}
                  >
                    <span className="font-medium">{node.title}</span>
                    {node.detail ? <span className="mt-1 block text-xs">{node.detail}</span> : null}
                    {destination ? (
                      <Link href={destination} className="mt-1 block text-xs text-[#10069F] underline" onClick={(event) => event.stopPropagation()}>
                        打開
                      </Link>
                    ) : null}
                  </button>
                );
              })}
          </section>
        ))}
      </div>
    </div>
  );
}

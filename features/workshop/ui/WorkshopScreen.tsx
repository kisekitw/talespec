"use client";

import { Chrome } from "@/features/workshop/ui/Chrome";
import { ExampleScreen } from "@/features/example-mapping/ui/ExampleScreen";
import { ArtifactsScreen } from "@/features/artifacts/ui/ArtifactsScreen";
import { FacilitateScreen } from "@/features/facilitation/ui/FacilitateScreen";
import { SourcesScreen } from "@/features/requirement-sources/ui/SourcesScreen";
import { MapScreen } from "@/features/story-map/ui/MapScreen";
import { ReplayScreen } from "@/features/domain-story/ui/ReplayScreen";
import { StoryScreen } from "@/features/domain-story/ui/StoryScreen";
import { ScenarioScreen } from "@/features/scenarios/ui/ScenarioScreen";
import { TraceScreen } from "@/features/traceability/ui/TraceScreen";
import { RETIRED_SAMPLE_IDS } from "@/features/workshop/domain/catalog";
import { useWorkshops } from "@/features/workshop/ui/workshop-context";
import type { WorkshopView } from "@/features/workshop/domain/views";
import { useRouter } from "next/navigation";
import { useEffect, type ComponentType } from "react";
import type { Workshop } from "@/features/workshop/domain/workshop";

const views: Record<WorkshopView, ComponentType<{ workshop: Workshop }>> = {
  story: StoryScreen,
  sources: SourcesScreen,
  facilitate: FacilitateScreen,
  replay: ReplayScreen,
  map: MapScreen,
  examples: ExampleScreen,
  scenarios: ScenarioScreen,
  trace: TraceScreen,
  artifacts: ArtifactsScreen,
};

export function WorkshopScreen({ workshopId, view }: { workshopId: string; view: string }) {
  const { workshops, ready } = useWorkshops();
  const router = useRouter();
  const workshop = workshops.find((item) => item.id === workshopId);
  const Screen = Object.hasOwn(views, view) ? views[view as WorkshopView] : undefined;
  const fallbackId = workshops[0]?.id;
  useEffect(() => {
    if (!ready || workshop || !Screen || !fallbackId) return;
    if (RETIRED_SAMPLE_IDS.has(workshopId)) router.replace(`/w/${fallbackId}/${view}`);
  }, [ready, workshop, workshopId, view, Screen, fallbackId, router]);
  if (!ready) return <p className="p-8 text-sm">正在把示範故事擺上桌…</p>;
  if (!workshop && RETIRED_SAMPLE_IDS.has(workshopId) && Screen) return <p className="p-8 text-sm">正在把示範故事擺上桌…</p>;
  if (!workshop || !Screen) {
    return (
      <Chrome>
        <p>找不到這場工作坊。</p>
      </Chrome>
    );
  }
  return (
    <Chrome workshopId={workshop.id}>
      <Screen workshop={workshop} />
    </Chrome>
  );
}

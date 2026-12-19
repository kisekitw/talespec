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
import { useWorkshops } from "@/features/workshop/ui/workshop-context";
import type { WorkshopView } from "@/features/workshop/domain/views";
import type { ComponentType } from "react";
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
  const workshop = workshops.find((item) => item.id === workshopId);
  const Screen = Object.hasOwn(views, view) ? views[view as WorkshopView] : undefined;
  if (!ready) return <p className="p-8 text-sm">正在把示範故事擺上桌…</p>;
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

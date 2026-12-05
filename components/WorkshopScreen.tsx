"use client";

import { Chrome } from "@/components/Chrome";
import { ExampleScreen } from "@/components/screens/ExampleScreen";
import { FacilitateScreen } from "@/components/screens/FacilitateScreen";
import { MapScreen } from "@/components/screens/MapScreen";
import { ReplayScreen } from "@/components/screens/ReplayScreen";
import { ScenarioScreen } from "@/components/screens/ScenarioScreen";
import { TraceScreen } from "@/components/screens/TraceScreen";
import { useWorkshops } from "@/components/workshop-context";

const views = {
  facilitate: FacilitateScreen,
  replay: ReplayScreen,
  map: MapScreen,
  examples: ExampleScreen,
  scenarios: ScenarioScreen,
  trace: TraceScreen,
} as const;

export function WorkshopScreen({ workshopId, view }: { workshopId: string; view: string }) {
  const { workshops, ready } = useWorkshops();
  const workshop = workshops.find((item) => item.id === workshopId);
  const Screen = views[view as keyof typeof views];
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

import { workshops } from "@/features/workshop/domain/catalog";
import { WORKSHOP_VIEWS } from "@/features/workshop/domain/views";
import { WorkshopScreen } from "@/features/workshop/ui/WorkshopScreen";
import { Suspense } from "react";

/** Pre-renders every sample workshop's screens, which a static export (GitHub Pages) needs. */
export function generateStaticParams() {
  const ids = [...workshops.map((workshop) => workshop.id), "alphorn"];
  return ids.flatMap((workshopId) => WORKSHOP_VIEWS.map((view) => ({ workshopId, view })));
}

export default async function WorkshopPage({
  params,
}: {
  params: Promise<{ workshopId: string; view: string }>;
}) {
  const { workshopId, view } = await params;
  return (
    <Suspense fallback={<p className="p-8 text-sm">正在把示範故事擺上桌…</p>}>
      <WorkshopScreen workshopId={workshopId} view={view} />
    </Suspense>
  );
}

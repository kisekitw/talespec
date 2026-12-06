import { WorkshopScreen } from "@/features/workshop/ui/WorkshopScreen";
import { Suspense } from "react";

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

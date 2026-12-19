"use client";

import { planWorkshop } from "@/features/story-map/domain/plan";
import type { Workshop } from "@/features/workshop/domain/workshop";
import { Map } from "lucide-react";
import Link from "next/link";

export function MapPreview({ workshop, onOpen }: { workshop: Workshop; onOpen: () => void }) {
  const plan = planWorkshop(workshop);
  const steps = workshop.map.backbones.flatMap((backbone) => backbone.steps);
  const skeleton = plan.slices[0];

  return (
    <section className="border-t border-[#DBDAF1] p-3" data-testid="map-preview">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold leading-6 text-[#2B2A3E]">故事地圖</h2>
        <Link
          href={`/w/${workshop.id}/map`}
          title="打開故事地圖"
          aria-label="打開故事地圖"
          onClick={onOpen}
          className="inline-flex h-11 w-11 items-center justify-center rounded-md text-[#10069F] hover:bg-[#E9EBFA]"
        >
          <Map className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <p className="mt-1 text-sm leading-6 text-[#555464]">{workshop.map.goal}</p>
      <ol className="mt-2 space-y-1">
        {steps.map((step) => (
          <li key={step.id} className="rounded-md bg-white px-2 py-1 text-sm leading-6 text-[#2B2A3E]">
            {step.title}
          </li>
        ))}
      </ol>
      {skeleton ? (
        <p className="mt-2 text-sm leading-6 text-[#555464]">
          {skeleton.name}：{skeleton.goal}
        </p>
      ) : null}
    </section>
  );
}

import { metropolis } from "@/features/workshop/domain/samples/metropolis";
import type { DomainStory } from "@/features/domain-story/domain/model";
import type { Workshop } from "@/features/workshop/domain/workshop";

export const workshops: Workshop[] = [metropolis];

/** Sample ids that used to ship and should fall back to the cinema workshop. */
export const RETIRED_SAMPLE_IDS = new Set(["alphorn"]);

export function getWorkshop(id: string): Workshop | undefined {
  return workshops.find((workshop) => workshop.id === id);
}

export function storyById(workshop: Workshop, storyId: string): DomainStory | undefined {
  return workshop.stories.find((story) => story.id === storyId);
}

export function cloneWorkshops(): Workshop[] {
  return structuredClone(workshops);
}

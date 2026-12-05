import { alphorn } from "./seed-alphorn";
import { metropolis } from "./seed-metropolis";
import type { DomainStory, Workshop } from "./types";

export const workshops: Workshop[] = [metropolis, alphorn];

export function getWorkshop(id: string): Workshop | undefined {
  return workshops.find((workshop) => workshop.id === id);
}

export function storyById(workshop: Workshop, storyId: string): DomainStory | undefined {
  return workshop.stories.find((story) => story.id === storyId);
}

export function cloneWorkshops(): Workshop[] {
  return structuredClone(workshops);
}

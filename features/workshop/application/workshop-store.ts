import type { Workshop } from "@/features/workshop/domain/workshop";

/** Where a person's edits to the workshops are kept between visits. */
export interface WorkshopStore {
  /** Saved workshops, or null when nothing usable is saved. */
  load(): Workshop[] | null;
  save(workshops: Workshop[]): void;
  clear(): void;
}

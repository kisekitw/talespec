import type { Workshop } from "@/features/workshop/domain/workshop";

/** Where a person's edits to the workshops are kept between visits. */
export interface WorkshopStore {
  /** Saved workshops, or null when nothing usable is saved. */
  load(): Workshop[] | null;
  /** Throws when the storage is full or unavailable; the caller keeps the workshops in memory. */
  save(workshops: Workshop[]): void;
  clear(): void;
}

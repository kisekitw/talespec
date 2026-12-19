import type { WorkshopStore } from "@/features/workshop/application/workshop-store";
import { RETIRED_SAMPLE_IDS } from "@/features/workshop/domain/catalog";
import type { Workshop } from "@/features/workshop/domain/workshop";

export const STORAGE_KEY = "talespec-v2";

/**
 * Keeps workshops in the browser's local storage. A corrupt or empty entry
 * is discarded so the demo workshops load instead.
 */
export function createBrowserWorkshopStore(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">): WorkshopStore {
  return {
    load() {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw) as Workshop[];
        if (!Array.isArray(parsed) || !parsed.length) return null;
        const kept = parsed.filter((workshop) => workshop && typeof workshop.id === "string" && !RETIRED_SAMPLE_IDS.has(workshop.id));
        return kept.length ? kept : null;
      } catch {
        storage.removeItem(STORAGE_KEY);
        return null;
      }
    },
    save(workshops) {
      storage.setItem(STORAGE_KEY, JSON.stringify(workshops));
    },
    clear() {
      storage.removeItem(STORAGE_KEY);
    },
  };
}

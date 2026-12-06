import type { WorkshopStore } from "@/features/workshop/application/workshop-store";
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
        return Array.isArray(parsed) && parsed.length ? parsed : null;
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

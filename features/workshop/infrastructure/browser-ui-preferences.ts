import type { UiPreferenceStore, UiPreferences } from "@/features/workshop/application/ui-preferences";

export const PREFERENCES_KEY = "talespec-ui";

const EMPTY: UiPreferences = { hiddenTips: [] };

/** Keeps UI preferences in local storage; anything unreadable falls back to the defaults. */
export function createBrowserUiPreferences(storage: Pick<Storage, "getItem" | "setItem">): UiPreferenceStore {
  return {
    load() {
      try {
        const parsed = JSON.parse(storage.getItem(PREFERENCES_KEY) ?? "null") as Partial<UiPreferences> | null;
        const hiddenTips = Array.isArray(parsed?.hiddenTips) ? parsed.hiddenTips.filter((id): id is string => typeof id === "string") : [];
        return { hiddenTips };
      } catch {
        return EMPTY;
      }
    },
    save(preferences) {
      try {
        storage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
      } catch {
        // Storage full or blocked: the preference is not remembered, nothing else breaks.
      }
    },
  };
}

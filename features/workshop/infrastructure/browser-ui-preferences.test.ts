import { describe, expect, it } from "vitest";
import { createBrowserUiPreferences, PREFERENCES_KEY } from "./browser-ui-preferences";

function memory(initial: Record<string, string> = {}, failWrites = false) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (failWrites) throw new DOMException("quota", "QuotaExceededError");
      data.set(key, value);
    },
  };
}

describe("browser UI preferences", () => {
  it("round-trips hidden tips", () => {
    const store = createBrowserUiPreferences(memory());
    store.save({ hiddenTips: ["examples"] });
    expect(store.load()).toEqual({ hiddenTips: ["examples"] });
  });

  it("falls back to defaults for missing, corrupt, or odd data", () => {
    expect(createBrowserUiPreferences(memory()).load()).toEqual({ hiddenTips: [] });
    expect(createBrowserUiPreferences(memory({ [PREFERENCES_KEY]: "{oops" })).load()).toEqual({ hiddenTips: [] });
    expect(createBrowserUiPreferences(memory({ [PREFERENCES_KEY]: '{"hiddenTips":[1,"map"]}' })).load()).toEqual({ hiddenTips: ["map"] });
  });

  it("does not throw when storage is full", () => {
    expect(() => createBrowserUiPreferences(memory({}, true)).save({ hiddenTips: ["map"] })).not.toThrow();
  });
});

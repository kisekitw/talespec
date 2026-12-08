/** Small per-browser choices, such as which screen tips the person has put away. */
export type UiPreferences = { hiddenTips: string[] };

export interface UiPreferenceStore {
  load(): UiPreferences;
  /** Best effort: a preference that cannot be saved is simply not remembered. */
  save(preferences: UiPreferences): void;
}

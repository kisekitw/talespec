/** A reply the facilitator offers the expert as a one-click answer. */
export type Suggestion = { id: string; label: string };

export type FacilitationPhase = "scope" | "happy" | "backbone" | "alternatives" | "requirements" | "map";

/** Ch4/Ch6 scope first, then Ch11's five-step recipe. */
export const FACILITATION_PHASES: { id: FacilitationPhase; label: string }[] = [
  { id: "scope", label: "約定範圍" },
  { id: "happy", label: "主要情境" },
  { id: "backbone", label: "確認系統範圍" },
  { id: "alternatives", label: "例外與替代" },
  { id: "requirements", label: "整理需求" },
  { id: "map", label: "故事地圖" },
];

export function isFacilitationPhase(value: unknown): value is FacilitationPhase {
  return typeof value === "string" && FACILITATION_PHASES.some((phase) => phase.id === value);
}

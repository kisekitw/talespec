/** A reply the facilitator offers the expert as a one-click answer. */
export type Suggestion = { id: string; label: string };

export type FacilitationPhase = "scope" | "happy" | "backbone" | "alternatives" | "requirements" | "map";

/** Ch4/Ch6 scope first, then Ch11's five-step recipe. `tip` is the one line the screen shows during that phase. */
export const FACILITATION_PHASES: { id: FacilitationPhase; label: string; tip: string }[] = [
  { id: "scope", label: "約定範圍", tip: "先約好範圍：多細、現在或將來、畫不畫軟體。" },
  { id: "happy", label: "主要情境", tip: "請領域專家用自己的話，說最常走的那條路。" },
  { id: "backbone", label: "確認系統範圍", tip: "每個動作問一次：新系統要做這件事嗎？" },
  { id: "alternatives", label: "例外與替代", tip: "差很多就另開故事，小變化寫成註記。" },
  { id: "requirements", label: "整理需求", tip: "新句子和要留的註記，各寫成一則需求。" },
  { id: "map", label: "故事地圖", tip: "一次一題；骨幹左到右，不排日期。" },
];

/** The phase after `phase`, or null after the last one. Phases are only ever entered in order. */
export function nextPhase(phase: FacilitationPhase): FacilitationPhase | null {
  const index = FACILITATION_PHASES.findIndex((item) => item.id === phase);
  return FACILITATION_PHASES[index + 1]?.id ?? null;
}

export function isFacilitationPhase(value: unknown): value is FacilitationPhase {
  return typeof value === "string" && FACILITATION_PHASES.some((phase) => phase.id === value);
}

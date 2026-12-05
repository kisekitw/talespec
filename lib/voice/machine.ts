export type VoicePhase = "idle" | "recording" | "transcribing" | "error";

export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/** Shown when no speech engine and no transcription model are available. */
export function demoUtterance(seed: string): string {
  const body = seed.trim() || "觀眾告訴收銀員想看的場次。";
  return `（示範辨識，尚未接到語音服務）${body}`;
}

export function voiceErrorCopy(kind: "denied" | "unsupported" | "failed"): string {
  if (kind === "denied") return "麥克風沒有開。可以改打字，或先用示範辨識。";
  if (kind === "unsupported") return "這個瀏覽器沒有語音辨識。可以改打字，或先用示範辨識。";
  return "這次沒有辨識出來。可以再錄一次，或直接改字。";
}

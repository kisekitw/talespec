import type { SpeechToText } from "@/features/facilitation/application/transcription";

/** Sends recorded speech to this app's /api/transcribe route. */
export function createHttpSpeechToText(fetcher: typeof fetch = (...args) => fetch(...args)): SpeechToText {
  return {
    async transcribe(audio) {
      const body = new FormData();
      body.set("audio", audio, "speech.webm");
      const response = await fetcher("/api/transcribe", { method: "POST", body });
      if (!response.ok) return null;
      const payload = (await response.json()) as { text?: string };
      return payload.text?.trim() ?? "";
    },
  };
}

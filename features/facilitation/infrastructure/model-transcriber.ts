import { transcribe, type TranscriptionModel } from "ai";
import type { Transcriber } from "@/features/facilitation/application/transcription";

/** Speech to text on an AI SDK transcription model. */
export function createModelTranscriber(model: TranscriptionModel): Transcriber {
  return {
    async transcribe(audio) {
      const result = await transcribe({ model, audio });
      return result.text;
    },
  };
}

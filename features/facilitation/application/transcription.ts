/** Turns recorded speech into text on the server. */
export interface Transcriber {
  transcribe(audio: Uint8Array): Promise<string>;
}

/** Turns recorded speech into text from the browser; null means no transcription model answered. */
export interface SpeechToText {
  /** Throws on a network failure, so the screen can say the service did not answer. */
  transcribe(audio: Blob): Promise<string | null>;
}

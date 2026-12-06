import { describe, expect, it } from "vitest";
import { createHttpSpeechToText } from "./http-speech-to-text";

const json = (status: number, payload: unknown) => new Response(JSON.stringify(payload), { status });

describe("HTTP speech to text", () => {
  it("transcribes, returns null when no model answered, and throws when offline", async () => {
    const audio = new Blob(["x"], { type: "audio/webm" });
    expect(await createHttpSpeechToText(async () => json(200, { text: "  你好 " })).transcribe(audio)).toBe("你好");
    expect(await createHttpSpeechToText(async () => json(409, { mode: "demo" })).transcribe(audio)).toBeNull();
    await expect(createHttpSpeechToText(async () => Promise.reject(new Error("offline"))).transcribe(audio)).rejects.toThrow();
  });
});

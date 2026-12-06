import { MockTranscriptionModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import { createModelTranscriber } from "./model-transcriber";

describe("createModelTranscriber", () => {
  it("returns the model's text for the audio", async () => {
    let received: unknown = null;
    const model = new MockTranscriptionModelV4({
      doGenerate: async (options) => {
        received = options.audio;
        return {
          text: "收銀員賣票",
          segments: [],
          language: "zh",
          durationInSeconds: 1,
          warnings: [],
          response: { timestamp: new Date(), modelId: "mock", headers: {} },
        };
      },
    });
    const audio = new Uint8Array([1, 2, 3]);
    expect(await createModelTranscriber(model).transcribe(audio)).toBe("收銀員賣票");
    expect(received).toBeTruthy();
  });
});

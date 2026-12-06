import { describe, expect, it, vi } from "vitest";
import { assistWriting, type WritingModel } from "./writing-assist";
import { plainLanguage } from "./writing-helpers";

const request = { kind: "plain" as const, phase: "happy" as const, text: "我們會在系統上點選座位。" };

describe("assistWriting", () => {
  it("answers with the scripted helper when there is no model", async () => {
    expect(await assistWriting({ model: null }, request)).toEqual({ mode: "demo", text: plainLanguage(request.text) });
  });

  it("adds the model's wording when live", async () => {
    const model: WritingModel = { rewrite: vi.fn(async () => "說白話的版本") };
    expect(await assistWriting({ model }, request)).toEqual({
      mode: "live",
      text: plainLanguage(request.text),
      modelText: "說白話的版本",
    });
    expect(model.rewrite).toHaveBeenCalledWith(request);
  });

  it("falls back to the scripted helper when the model fails", async () => {
    const model: WritingModel = { rewrite: async () => Promise.reject(new Error("timeout")) };
    expect(await assistWriting({ model }, request)).toMatchObject({ mode: "demo" });
  });

  it("uses the matching scripted helper for each kind", async () => {
    expect(await assistWriting({ model: null }, { ...request, kind: "sharpen" })).toHaveProperty("mode", "demo");
    expect(await assistWriting({ model: null }, { ...request, kind: "help" })).toHaveProperty("mode", "demo");
  });
});

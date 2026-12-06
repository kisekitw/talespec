import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { gateway, type LanguageModel, type TranscriptionModel } from "ai";

export type AiMode = {
  mode: "demo" | "live";
  provider: string;
  note: string;
};

/** Live mode needs AI_PROVIDER plus a model id. Anything incomplete stays in demo. */
export function describeAi(): AiMode {
  const provider = process.env.AI_PROVIDER ?? "demo";
  if (provider === "demo") {
    return { mode: "demo", provider, note: "示範主持人，不呼叫模型。" };
  }
  if (!process.env.AI_MODEL) {
    return { mode: "demo", provider, note: "沒有 AI_MODEL，改走示範主持人。" };
  }
  if (provider === "gateway" && !process.env.AI_GATEWAY_API_KEY) {
    return { mode: "demo", provider, note: "沒有 AI_GATEWAY_API_KEY，改走示範主持人。" };
  }
  if ((provider === "openai" || provider === "anthropic") && !process.env.AI_API_KEY) {
    return { mode: "demo", provider, note: "沒有 AI_API_KEY，改走示範主持人。" };
  }
  if (provider !== "gateway" && provider !== "openai" && provider !== "anthropic") {
    return { mode: "demo", provider, note: "不認識的 AI_PROVIDER，改走示範主持人。" };
  }
  return { mode: "live", provider, note: "主持人由模型擔任，句子仍要經過文法檢查。" };
}

export function resolveModel(): LanguageModel | null {
  if (describeAi().mode !== "live") return null;
  const modelId = process.env.AI_MODEL;
  if (!modelId) return null;
  const provider = process.env.AI_PROVIDER;
  if (provider === "gateway") return gateway(modelId);
  if (provider === "openai") return createOpenAI({ apiKey: process.env.AI_API_KEY })(modelId);
  if (provider === "anthropic") return createAnthropic({ apiKey: process.env.AI_API_KEY })(modelId);
  return null;
}

/** Transcription needs its own model id. Incomplete config stays on the browser or the demo transcript. */
export function resolveTranscription(): TranscriptionModel | null {
  if (describeAi().mode !== "live" || process.env.AI_PROVIDER !== "openai" || !process.env.AI_TRANSCRIBE_MODEL) {
    return null;
  }
  const modelId = process.env.AI_TRANSCRIBE_MODEL as Parameters<ReturnType<typeof createOpenAI>["transcription"]>[0];
  return createOpenAI({ apiKey: process.env.AI_API_KEY }).transcription(modelId);
}

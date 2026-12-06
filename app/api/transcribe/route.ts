import { createModelTranscriber } from "@/features/facilitation/infrastructure/model-transcriber";
import { resolveTranscription } from "@/shared/infrastructure/ai-provider";

/** Composition root for speech to text: only runs when a transcription model is configured. */
export async function POST(request: Request) {
  const model = resolveTranscription();
  if (!model) {
    return Response.json({ mode: "demo" }, { status: 409 });
  }
  const form = await request.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob)) {
    return Response.json({ error: "沒有聲音。" }, { status: 400 });
  }
  try {
    const text = await createModelTranscriber(model).transcribe(new Uint8Array(await audio.arrayBuffer()));
    return Response.json({ mode: "live", text });
  } catch {
    return Response.json({ mode: "demo", error: "語音服務這次沒有回應。" }, { status: 502 });
  }
}

import { resolveTranscription } from "@/lib/ai/provider";
import { transcribe } from "ai";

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
    const result = await transcribe({ model, audio: new Uint8Array(await audio.arrayBuffer()) });
    return Response.json({ mode: "live", text: result.text });
  } catch {
    return Response.json({ mode: "demo", error: "語音服務這次沒有回應。" }, { status: 502 });
  }
}

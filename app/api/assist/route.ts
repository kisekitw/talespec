import { z } from "zod";
import { assistWriting } from "@/features/facilitation/application/writing-assist";
import type { FacilitationPhase } from "@/features/facilitation/domain/phase";
import { createModelWritingHelper } from "@/features/facilitation/infrastructure/model-writing-helper";
import { describeAi, resolveModel } from "@/shared/infrastructure/ai-provider";

const bodySchema = z.object({
  kind: z.enum(["sharpen", "plain", "help"]),
  text: z.string(),
  phase: z.string().optional(),
});

/** Composition root for the writing helpers: scripted always, plus the model when live. */
export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "聽不懂這次的請求。" }, { status: 400 });
  const phase = (parsed.data.phase ?? "happy") as FacilitationPhase;
  const model = describeAi().mode === "live" ? resolveModel() : null;
  const help = await assistWriting(
    { model: model ? createModelWritingHelper(model) : null },
    { kind: parsed.data.kind, phase, text: parsed.data.text },
  );
  return Response.json(help);
}

import { facilitateWithModel } from "@/lib/ai/facilitator";
import { describeAi } from "@/lib/ai/provider";
import { z } from "zod";

const bodySchema = z.object({
  workshopTitle: z.string(),
  storyTitle: z.string(),
  sentences: z.array(z.string()),
  phase: z.string().optional(),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string() })).max(40),
});

export async function POST(request: Request) {
  const status = describeAi();
  if (status.mode !== "live") {
    return Response.json({ mode: "demo", note: status.note }, { status: 409 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "聽不懂這次的請求。" }, { status: 400 });
  }
  try {
    const result = await facilitateWithModel(parsed.data);
    return Response.json({ mode: "live", ...result });
  } catch {
    return Response.json({ mode: "demo", note: "模型這次沒有回應，請改用示範主持人。" }, { status: 502 });
  }
}

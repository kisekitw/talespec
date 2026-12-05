import { describeAi } from "@/lib/ai/provider";

export function GET() {
  return Response.json(describeAi());
}

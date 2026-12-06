import { describeAi } from "@/shared/infrastructure/ai-provider";

export function GET() {
  return Response.json(describeAi());
}

import { z } from "zod";
import type { SentenceDraft } from "@/features/domain-story/domain/drafting";

/**
 * A sentence the facilitator proposes after hearing the expert. It is only a
 * proposal: it passes the grammar check and is shown for confirmation before
 * it becomes part of the story.
 */
export const proposedSentenceSchema = z.object({
  actorName: z.string().describe("角色，不用人名"),
  verb: z.string().describe("只有動詞"),
  objectName: z.string().describe("工作物件"),
  natural: z.string().describe("給領域專家聽的一句中文"),
  annotation: z.string().optional(),
  emCandidate: z.boolean().optional().describe("註記裡有業務規則或決策點時才為 true"),
});

export type ProposedSentence = z.infer<typeof proposedSentenceSchema>;

/** A proposal joins the story as a draft; domain-story owns how a draft becomes a sentence. */
export function toSentenceDraft(proposal: ProposedSentence): SentenceDraft {
  return proposal;
}

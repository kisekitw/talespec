import type { DomainStory } from "@/features/domain-story/domain/model";
import type { ProposedSentence } from "@/features/facilitation/domain/proposal";

export type ProposalStatus = "proposed" | "accepted" | "rejected" | "superseded";

export type DecidedBy = "reply" | "button" | "acceptAll";

export type SentenceProposal = {
  id: string;
  batchId: string;
  order: number;
  draft: ProposedSentence;
  status: ProposalStatus;
  /** Set once, when the proposal is accepted. Display numbers can change later. */
  sentenceId?: string;
  decidedBy?: DecidedBy;
};

export type GuideSession = {
  story: DomainStory;
  proposals: SentenceProposal[];
};

/** Closed list from ADR 0002. Do not add or remove words. */
const AFFIRMATIVES = new Set([
  "對",
  "對的",
  "對啊",
  "對呀",
  "好",
  "好的",
  "好啊",
  "好呀",
  "是",
  "是的",
  "是啊",
  "是呀",
  "沒錯",
  "沒錯啊",
]);

/**
 * True when the expert's whole reply is one word from the closed list.
 * A longer reply, including 對，但是…, is not an acceptance.
 */
export function isExpertAffirmative(text: string): boolean {
  let value = text.trim().replace(/\s+/gu, "");
  const wrapped = value.match(/^[「"'](.*)[」"']$/u);
  if (wrapped?.[1] !== undefined) value = wrapped[1];
  value = value.replace(/[。．.！!？?、，,]+$/u, "");
  return AFFIRMATIVES.has(value);
}

/**
 * Proposals a pure affirmative accepts: the still-proposed items in the batch
 * with the highest order. An older batch is not included, even when it is
 * still waiting. Anything other than a pure affirmative accepts nothing.
 */
export function replyTargets(session: GuideSession, expertText: string): SentenceProposal[] {
  if (!isExpertAffirmative(expertText) || session.proposals.length === 0) return [];
  const newest = session.proposals.reduce((latest, proposal) => (proposal.order > latest.order ? proposal : latest));
  return session.proposals.filter((proposal) => proposal.batchId === newest.batchId && proposal.status === "proposed");
}

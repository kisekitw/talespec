import { acceptedSentenceId, placeAcceptedDrafts } from "@/features/domain-story/domain/drafting";
import type { DomainStory } from "@/features/domain-story/domain/model";
import {
  replyTargets,
  type DecidedBy,
  type GuideSession,
  type SentenceProposal,
} from "@/features/facilitation/domain/guide-session";
import { proposalProblems, type ProposedSentence } from "@/features/facilitation/domain/proposal";

export type ProposalDecision =
  | { kind: "accept"; proposalId: string }
  | { kind: "reject"; proposalId: string }
  | { kind: "edit"; proposalId: string; draft: ProposedSentence }
  | { kind: "acceptAll" }
  | { kind: "acceptReply"; text: string };

export function openGuideSession(story: DomainStory): GuideSession {
  return { story, proposals: [] };
}

/** Keeps only the fields a model is allowed to propose. */
function copyDraft(draft: ProposedSentence): ProposedSentence {
  const copy: ProposedSentence = {
    actorName: draft.actorName,
    verb: draft.verb,
    objectName: draft.objectName,
    natural: draft.natural,
  };
  if (draft.annotation !== undefined) copy.annotation = draft.annotation;
  if (draft.emCandidate !== undefined) copy.emCandidate = draft.emCandidate;
  if (draft.receiverName !== undefined) copy.receiverName = draft.receiverName;
  if (draft.receiverPrep !== undefined) copy.receiverPrep = draft.receiverPrep;
  return copy;
}

/**
 * Records grammar-clean drafts as proposed. The story is not drawn.
 * A newId that collides with an id already on the session is skipped.
 */
export function receiveLiveProposals(
  session: GuideSession,
  drafts: readonly ProposedSentence[],
  newId: () => string,
): GuideSession {
  const seen = new Set(session.proposals.map((proposal) => proposal.id));
  const batchId = newId();
  let order = session.proposals.reduce((max, proposal) => Math.max(max, proposal.order), 0);
  const added: SentenceProposal[] = [];
  for (const draft of drafts) {
    if (proposalProblems(draft).length > 0) continue;
    const id = newId();
    if (seen.has(id)) continue;
    seen.add(id);
    order += 1;
    added.push({ id, batchId, order, draft: copyDraft(draft), status: "proposed" });
  }
  if (added.length === 0) return session;
  return { ...session, proposals: [...session.proposals, ...added] };
}

function proposedById(session: GuideSession, proposalId: string): SentenceProposal | undefined {
  return session.proposals.find((proposal) => proposal.id === proposalId && proposal.status === "proposed");
}

function draw(
  session: GuideSession,
  ids: readonly string[],
  decidedBy: DecidedBy,
  allOrNothing: boolean,
): GuideSession {
  const targets = ids.flatMap((id) => {
    const proposal = proposedById(session, id);
    return proposal ? [proposal] : [];
  });
  if (targets.length === 0) return session;
  if (allOrNothing && targets.length !== ids.length) return session;
  if (allOrNothing && targets.some((proposal) => proposalProblems(proposal.draft).length > 0)) return session;

  const eligible = targets.filter((proposal) => proposalProblems(proposal.draft).length === 0);
  if (eligible.length === 0) return session;

  const accepted = session.proposals.filter((proposal) => proposal.status === "accepted");
  const story = placeAcceptedDrafts(
    session.story,
    [...accepted, ...eligible]
      .sort((a, b) => a.order - b.order)
      .map((proposal) => ({ proposalId: proposal.id, draft: proposal.draft })),
  );
  const drew = (proposalId: string) => story.sentences.some((sentence) => sentence.id === acceptedSentenceId(session.story.id, proposalId));
  if (allOrNothing && eligible.some((proposal) => !drew(proposal.id))) return session;
  if (!eligible.some((proposal) => drew(proposal.id))) return session;

  return {
    story,
    proposals: session.proposals.map((proposal) => {
      if (proposal.status !== "proposed" || !drew(proposal.id)) return proposal;
      return {
        ...proposal,
        status: "accepted",
        sentenceId: acceptedSentenceId(session.story.id, proposal.id),
        decidedBy,
      };
    }),
  };
}

/** The only way a live proposal becomes a sentence. */
export function decideProposal(session: GuideSession, decision: ProposalDecision): GuideSession {
  switch (decision.kind) {
    case "edit": {
      const current = proposedById(session, decision.proposalId);
      if (!current) return session;
      const draft = copyDraft(decision.draft);
      if (
        draft.actorName === current.draft.actorName &&
        draft.verb === current.draft.verb &&
        draft.objectName === current.draft.objectName &&
        draft.natural === current.draft.natural &&
        draft.annotation === current.draft.annotation &&
        draft.emCandidate === current.draft.emCandidate &&
        draft.receiverName === current.draft.receiverName &&
        draft.receiverPrep === current.draft.receiverPrep
      ) {
        return session;
      }
      return {
        ...session,
        proposals: session.proposals.map((proposal) => (proposal.id === current.id ? { ...proposal, draft } : proposal)),
      };
    }
    case "reject": {
      if (!proposedById(session, decision.proposalId)) return session;
      return {
        ...session,
        proposals: session.proposals.map((proposal) =>
          proposal.id === decision.proposalId ? { ...proposal, status: "rejected", decidedBy: "button" } : proposal,
        ),
      };
    }
    case "accept":
      return draw(session, [decision.proposalId], "button", false);
    case "acceptAll":
      return draw(
        session,
        session.proposals.filter((proposal) => proposal.status === "proposed").map((proposal) => proposal.id),
        "acceptAll",
        false,
      );
    case "acceptReply":
      return draw(
        session,
        replyTargets(session, decision.text).map((proposal) => proposal.id),
        "reply",
        true,
      );
    default: {
      const unreachable: never = decision;
      return unreachable;
    }
  }
}

/** Marks every still-proposed item superseded. Accepted sentences stay. */
export function endGuide(session: GuideSession): GuideSession {
  if (!session.proposals.some((proposal) => proposal.status === "proposed")) return session;
  return {
    ...session,
    proposals: session.proposals.map((proposal) =>
      proposal.status === "proposed" ? { ...proposal, status: "superseded" } : proposal,
    ),
  };
}

/** Replaces the picture with a scripted story and supersedes anything still proposed. */
export function adoptScriptedStory(session: GuideSession, story: DomainStory): GuideSession {
  const proposals = session.proposals.some((proposal) => proposal.status === "proposed")
    ? session.proposals.map((proposal) => (proposal.status === "proposed" ? { ...proposal, status: "superseded" as const } : proposal))
    : session.proposals;
  if (proposals === session.proposals && story === session.story) return session;
  return { story, proposals };
}

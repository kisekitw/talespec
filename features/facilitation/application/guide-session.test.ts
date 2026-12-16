import { describe, expect, it } from "vitest";
import { blankStory } from "@/features/facilitation/application/demo-host";
import type { GuideSession } from "@/features/facilitation/domain/guide-session";
import type { ProposedSentence } from "@/features/facilitation/domain/proposal";
import { getWorkshop } from "@/features/workshop/domain/catalog";
import {
  adoptScriptedStory,
  decideProposal,
  endGuide,
  openGuideSession,
  receiveLiveProposals,
} from "./guide-session";

const full = getWorkshop("metropolis")!.stories[0]!;
const ticket: ProposedSentence = { actorName: "收銀員", verb: "印出", objectName: "電影票", natural: "收銀員印出電影票。" };
const seat: ProposedSentence = { actorName: "收銀員", verb: "尋找", objectName: "空位", natural: "收銀員尋找空位。" };

function ids() {
  let n = 0;
  return () => `p${++n}`;
}

function receive(session: GuideSession, drafts: ProposedSentence[], newId = ids()) {
  return receiveLiveProposals(session, drafts, newId);
}

function open() {
  return openGuideSession(blankStory(full));
}

describe("receiveLiveProposals", () => {
  it("keeps a grammar-clean draft pending and does not draw it", () => {
    const session = receive(open(), [ticket]);
    expect(session.story.sentences).toEqual([]);
    expect(session.proposals.map((proposal) => proposal.status)).toEqual(["proposed"]);
    expect(session.proposals[0]?.draft).toEqual(ticket);
  });

  it("drops a draft that breaks the sentence grammar", () => {
    const opened = open();
    expect(receive(opened, [{ ...ticket, verb: "如果有票就賣" }])).toBe(opened);
  });

  it("skips a draft whose id was already used", () => {
    const session = receive(open(), [ticket, seat], () => "same");
    expect(session.proposals).toHaveLength(1);
    expect(session.proposals[0]?.draft.verb).toBe("印出");
  });
});

describe("decideProposal", () => {
  it("draws a sentence when the expert accepts, and a second accept changes nothing", () => {
    const pending = receive(open(), [ticket]);
    const id = pending.proposals[0]!.id;
    const accepted = decideProposal(pending, { kind: "accept", proposalId: id });
    expect(accepted.story.sentences).toHaveLength(1);
    expect(accepted.story.sentences[0]).toMatchObject({
      id: `${accepted.story.id}-p-${id}`,
      number: 1,
      verb: "印出",
      natural: ticket.natural,
    });
    expect(accepted.proposals[0]).toMatchObject({ status: "accepted", sentenceId: `${accepted.story.id}-p-${id}`, decidedBy: "button" });
    expect(decideProposal(accepted, { kind: "accept", proposalId: id })).toBe(accepted);
  });

  it("does not draw when the reply is qualified, continues the story, is something else, or is empty", () => {
    const pending = receive(open(), [ticket]);
    for (const text of ["對，但是不要", "對，然後收銀員找位子", "然後收銀員找空位", ""]) {
      expect(decideProposal(pending, { kind: "acceptReply", text })).toBe(pending);
    }
  });

  it("draws the newest batch when the expert replies 對, and a second 對 does not draw an older batch", () => {
    const newId = ids();
    const first = receive(open(), [ticket], newId);
    const both = receive(first, [seat], newId);
    const accepted = decideProposal(both, { kind: "acceptReply", text: "對" });
    expect(accepted.story.sentences.map((sentence) => sentence.verb)).toEqual(["尋找"]);
    expect(accepted.proposals.map((proposal) => proposal.status)).toEqual(["proposed", "accepted"]);
    expect(decideProposal(accepted, { kind: "acceptReply", text: "對。" })).toBe(accepted);
  });

  it("does not draw any of the newest batch when one edited sentence breaks the grammar", () => {
    const pending = receive(open(), [ticket, seat]);
    const broken = decideProposal(pending, {
      kind: "edit",
      proposalId: pending.proposals[1]!.id,
      draft: { ...seat, verb: "如果有票就賣" },
    });
    expect(decideProposal(broken, { kind: "acceptReply", text: "好" })).toBe(broken);
  });

  it("draws every pending sentence that passes, in the order they were proposed", () => {
    const pending = receive(open(), [ticket, seat]);
    const broken = decideProposal(pending, {
      kind: "edit",
      proposalId: pending.proposals[1]!.id,
      draft: { ...seat, verb: "如果有位子就賣" },
    });
    const drawn = decideProposal(broken, { kind: "acceptAll" });
    expect(drawn.story.sentences.map((sentence) => sentence.verb)).toEqual(["印出"]);
    expect(drawn.proposals.map((proposal) => proposal.status)).toEqual(["accepted", "proposed"]);
  });

  it("keeps sentence ids when a later sentence is accepted first", () => {
    const pending = receive(open(), [ticket, seat]);
    const later = decideProposal(pending, { kind: "accept", proposalId: pending.proposals[1]!.id });
    const laterSentence = later.story.sentences[0]!;
    expect(laterSentence).toMatchObject({ number: 1, verb: "尋找" });
    const both = decideProposal(later, { kind: "accept", proposalId: pending.proposals[0]!.id });
    expect(both.story.sentences.map((sentence) => [sentence.number, sentence.verb, sentence.id])).toEqual([
      [1, "印出", `${both.story.id}-p-${pending.proposals[0]!.id}`],
      [2, "尋找", laterSentence.id],
    ]);
    expect(both.story.sentences.every((sentence) => sentence.actorId === laterSentence.actorId)).toBe(true);
  });

  it("edits the wording without drawing, then draws the edited sentence only if it passes the grammar", () => {
    const pending = receive(open(), [ticket]);
    const id = pending.proposals[0]!.id;
    const edited = decideProposal(pending, { kind: "edit", proposalId: id, draft: { ...ticket, verb: "交給", natural: "收銀員把電影票交給觀眾。" } });
    expect(edited.story.sentences).toEqual([]);
    expect(edited.proposals[0]?.status).toBe("proposed");
    expect(edited.proposals[0]?.draft.verb).toBe("交給");
    const illegal = decideProposal(edited, { kind: "edit", proposalId: id, draft: { ...ticket, verb: "如果有票就賣" } });
    expect(decideProposal(illegal, { kind: "accept", proposalId: id })).toBe(illegal);
    const fixed = decideProposal(illegal, { kind: "edit", proposalId: id, draft: ticket });
    const accepted = decideProposal(fixed, { kind: "accept", proposalId: id });
    expect(accepted.story.sentences.map((sentence) => sentence.verb)).toEqual(["印出"]);
  });

  it("ignores an accepted status smuggled in on an edit", () => {
    const pending = receive(open(), [ticket]);
    const id = pending.proposals[0]!.id;
    const edited = decideProposal(pending, {
      kind: "edit",
      proposalId: id,
      draft: { ...ticket, status: "accepted" } as ProposedSentence,
    });
    expect(edited.proposals[0]?.status).toBe("proposed");
    expect(edited.story.sentences).toEqual([]);
  });

  it("dismisses a proposal without drawing it", () => {
    const pending = receive(open(), [ticket]);
    const dismissed = decideProposal(pending, { kind: "reject", proposalId: pending.proposals[0]!.id });
    expect(dismissed.story.sentences).toEqual([]);
    expect(dismissed.proposals[0]?.status).toBe("rejected");
    expect(decideProposal(dismissed, { kind: "accept", proposalId: pending.proposals[0]!.id })).toBe(dismissed);
  });

  it("leaves the session unchanged for an unknown id", () => {
    const pending = receive(open(), [ticket]);
    expect(decideProposal(pending, { kind: "accept", proposalId: "missing" })).toBe(pending);
    expect(decideProposal(pending, { kind: "reject", proposalId: "missing" })).toBe(pending);
  });
});

describe("ending a guide", () => {
  it("supersedes proposals that were still waiting and keeps an accepted sentence", () => {
    const pending = receive(open(), [ticket, seat]);
    const accepted = decideProposal(pending, { kind: "accept", proposalId: pending.proposals[0]!.id });
    const ended = endGuide(accepted);
    expect(ended.story.sentences.map((sentence) => sentence.verb)).toEqual(["印出"]);
    expect(ended.proposals.map((proposal) => proposal.status)).toEqual(["accepted", "superseded"]);
    expect(endGuide(ended)).toBe(ended);
  });

  it("replaces the picture with a scripted story and supersedes what is still proposed", () => {
    const pending = receive(open(), [ticket]);
    const adopted = adoptScriptedStory(pending, full);
    expect(adopted.story.sentences.map((sentence) => sentence.id)).toEqual(full.sentences.map((sentence) => sentence.id));
    expect(adopted.proposals[0]?.status).toBe("superseded");
  });
});

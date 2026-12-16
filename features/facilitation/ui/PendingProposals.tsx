"use client";

import { proposalProblems } from "@/features/facilitation/domain/proposal";
import type { SentenceProposal } from "@/features/facilitation/domain/guide-session";
import { Check, CheckCheck, X } from "lucide-react";
import { useState } from "react";

export function PendingProposals({
  proposals,
  onAccept,
  onReject,
  onEdit,
  onAcceptAll,
}: {
  proposals: SentenceProposal[];
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
  onEdit: (id: string, natural: string) => void;
  onAcceptAll: () => void;
}) {
  const pending = proposals.filter((proposal) => proposal.status === "proposed");
  const [editingId, setEditingId] = useState<string | null>(null);
  if (pending.length === 0) return null;

  return (
    <div className="mt-2 space-y-2">
      {pending.length >= 2 ? (
        <button
          type="button"
          aria-label="全部畫上"
          title="全部畫上"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onAcceptAll}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <CheckCheck className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
      {pending.map((proposal) => {
        const problem = proposalProblems(proposal.draft)[0];
        return (
          <div key={proposal.id} data-testid="sentence-proposal" data-state="proposed" className="flex max-w-full flex-wrap items-center gap-1">
            {editingId === proposal.id ? (
              <input
                aria-label="修改這句"
                value={proposal.draft.natural}
                onChange={(event) => onEdit(proposal.id, event.target.value)}
                onBlur={() => setEditingId(null)}
                className="min-w-0 flex-1 bg-transparent text-sm text-slate-400 outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingId(proposal.id)}
                className="min-w-0 flex-1 break-words text-left text-sm text-slate-400"
              >
                {proposal.draft.natural}
              </button>
            )}
            <button
              type="button"
              aria-label="畫上這句"
              title="畫上這句"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onAccept(proposal.id)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <Check className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              aria-label="先不畫"
              title="先不畫"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onReject(proposal.id)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
            {problem ? <p className="basis-full text-xs text-slate-400">{problem}</p> : null}
          </div>
        );
      })}
    </div>
  );
}

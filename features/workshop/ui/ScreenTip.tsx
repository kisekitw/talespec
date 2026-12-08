"use client";

import { useTipVisibility } from "@/features/workshop/ui/ui-preferences";
import { Lightbulb, X } from "lucide-react";
import { useId, useState } from "react";

/**
 * One line of guidance under a screen's title. It can say a little more on
 * request, and the person can put it away; a small button brings it back.
 */
export function ScreenTip({ id, summary, more }: { id: string; summary: string; more?: string }) {
  const { hidden, hide, show } = useTipVisibility(id);
  const [expanded, setExpanded] = useState(false);
  const moreId = useId();

  if (hidden) {
    return (
      <button
        type="button"
        onClick={show}
        data-testid="screen-tip-show"
        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]"
      >
        <Lightbulb className="h-3.5 w-3.5" aria-hidden />
        顯示提示
      </button>
    );
  }

  return (
    <div role="note" data-testid="screen-tip" data-tip={id} className="flex max-w-3xl items-start gap-2 text-sm leading-6 text-slate-600">
      <Lightbulb className="mt-1 h-4 w-4 shrink-0 text-amber-500" aria-hidden />
      <div className="min-w-0 flex-1">
        <p>
          {summary}
          {more ? (
            <button
              type="button"
              className="ml-2 text-xs text-[#175CD3] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]"
              aria-expanded={expanded}
              aria-controls={moreId}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? "少說一點" : "多說一點"}
            </button>
          ) : null}
        </p>
        {more && expanded ? (
          <p id={moreId} className="mt-1 text-slate-500">
            {more}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={hide}
        aria-label="收起提示"
        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1570EF]"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  );
}

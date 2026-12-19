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
        className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 py-0.5 text-sm text-[#555464] hover:bg-[#EFF2F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10069F]"
      >
        <Lightbulb className="h-3.5 w-3.5" aria-hidden />
        顯示提示
      </button>
    );
  }

  return (
    <div role="note" data-testid="screen-tip" data-tip={id} className="flex max-w-3xl items-start gap-2 text-base leading-6 text-[#555464]">
      <Lightbulb className="mt-1 h-4 w-4 shrink-0 text-[#10069F]" aria-hidden />
      <div className="min-w-0 flex-1">
        <p>
          {summary}
          {more ? (
            <button
              type="button"
              className="ml-2 text-sm text-[#10069F] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10069F]"
              aria-expanded={expanded}
              aria-controls={moreId}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? "少說一點" : "多說一點"}
            </button>
          ) : null}
        </p>
        {more && expanded ? (
          <p id={moreId} className="mt-1 text-[#555464]">
            {more}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={hide}
        title="收起提示"
        aria-label="收起提示"
        className="inline-flex h-11 w-11 items-center justify-center rounded p-1 text-[#555464] hover:bg-[#EFF2F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10069F]"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  );
}

"use client";

import {
  breadcrumb,
  consistencyHints,
  coverageOf,
  linksFrom,
  parentLink,
  parentPhrase,
  rollupOf,
} from "@/features/domain-story/domain/hierarchy";
import type { Workshop } from "@/features/workshop/domain/workshop";

export function StoryNavigator({
  workshop,
  storyId,
  onOpen,
}: {
  workshop: Workshop;
  storyId: string;
  onOpen: (storyId: string) => void;
}) {
  const story = workshop.stories.find((item) => item.id === storyId);
  const crumbs = breadcrumb(workshop, storyId);
  const parent = parentLink(workshop, storyId);
  const rollup = story ? rollupOf(workshop, storyId, story.sentences[0]?.id ?? "") : null;
  const hints = parent ? consistencyHints(workshop, parent) : [];

  return (
    <div className="space-y-3" data-testid="story-navigator">
      <nav className="flex flex-wrap items-center gap-1 text-sm" aria-label="故事層級">
        {crumbs.map((crumb, index) => (
          <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1">
            {index > 0 ? <span className="text-slate-400">/</span> : null}
            <button
              type="button"
              className="text-[#175CD3] hover:underline"
              aria-label={`故事層級：${crumb.label}`}
              aria-current={index === crumbs.length - 1 ? "page" : undefined}
              onClick={() => onOpen(crumb.storyId)}
            >
              {crumb.label}
            </button>
          </span>
        ))}
      </nav>
      <div className="grid gap-3 md:grid-cols-[220px_1fr]">
        <aside className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
          <p className="text-xs font-medium text-slate-500">故事大綱</p>
          <ul className="mt-2 space-y-1">
            {workshop.stories
              .filter((item) => !parentLink(workshop, item.id))
              .map((coarse) => (
                <li key={coarse.id}>
                  <button
                    type="button"
                    className={`text-left ${coarse.id === storyId ? "font-semibold text-[#175CD3]" : ""}`}
                    aria-label={`故事大綱：${coarse.title}`}
                    aria-current={coarse.id === storyId ? "true" : undefined}
                    onClick={() => onOpen(coarse.id)}
                  >
                    {coarse.title}
                  </button>
                  <ul className="ml-3 mt-1 space-y-1">
                    {workshop.refinements
                      .filter((link) => link.parentStoryId === coarse.id)
                      .map((link) => workshop.stories.find((item) => item.id === link.childStoryId))
                      .filter((item) => item)
                      .map((child) => (
                        <li key={child!.id}>
                          <button
                            type="button"
                            className={`text-left ${child!.id === storyId ? "font-semibold text-[#175CD3]" : "text-slate-700"}`}
                            aria-label={`故事大綱：${child!.title}`}
                            aria-current={child!.id === storyId ? "true" : undefined}
                            onClick={() => onOpen(child!.id)}
                          >
                            {child!.title}
                          </button>
                        </li>
                      ))}
                  </ul>
                </li>
              ))}
          </ul>
        </aside>
        <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm leading-6 text-slate-700">
          {parent && rollup?.parentSentence ? (
            <p>
              這則細故事接在「{rollup.parentStoryTitle}」的「{parentPhrase(workshop, parent)}」下面。
              {rollup.kiteTitles.length ? `對上的目標：${rollup.kiteTitles.slice(0, 3).join("、")}。` : ""}
            </p>
          ) : (
            <p>這是比較粗的一層。有標記的句子可以再打開更細的走法。</p>
          )}
          {story?.scope.granularity === "coarse" ? (
            <ul className="mt-2 space-y-1">
              {story.sentences.map((sentence) => {
                const coverage = coverageOf(workshop, sentence.id);
                return (
                  <li key={sentence.id}>
                    第 {sentence.number} 句：{coverage.finerStories} 種更細的走法，{coverage.requirements} 則需求，{coverage.examples} 個例子，{coverage.scenarios} 個情境。
                    {coverage.gaps.map((gap) => (
                      <span key={gap} className="ml-1 text-amber-800">{gap}</span>
                    ))}
                  </li>
                );
              })}
            </ul>
          ) : null}
          {hints.length ? (
            <ul className="mt-2 space-y-1 text-amber-800">
              {hints.map((hint) => (
                <li key={hint}>{hint}</li>
              ))}
            </ul>
          ) : null}
          {story
            ? linksFrom(workshop, story.id).length > 0
              ? null
              : null
            : null}
        </div>
      </div>
    </div>
  );
}

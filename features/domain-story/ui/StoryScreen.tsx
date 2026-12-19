"use client";

import { ScreenTip } from "@/features/workshop/ui/ScreenTip";
import { Pictogram } from "@/features/domain-story/ui/Pictogram";
import { StoryNavigator } from "@/features/domain-story/ui/StoryNavigator";
import { SentenceTable } from "@/features/domain-story/ui/SentenceTable";
import { linksFrom } from "@/features/domain-story/domain/hierarchy";
import type { Workshop } from "@/features/workshop/domain/workshop";
import { useState } from "react";

export function StoryScreen({ workshop }: { workshop: Workshop }) {
  const focus = workshop.stories.find((story) => story.id === workshop.focusStoryId) ?? workshop.stories[0]!;
  const [storyId, setStoryId] = useState(focus.id);
  const [drillFor, setDrillFor] = useState<string | null>(null);
  const story = workshop.stories.find((item) => item.id === storyId) ?? focus;
  const [selectedNumber, setSelectedNumber] = useState<number | null>(story.sentences.at(-1)?.number ?? null);

  return (
    <div data-testid="story-screen" className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold leading-8 text-[#2B2A3E]">領域故事</h1>
        <div className="mt-1">
          <ScreenTip id="story" summary="句子表是依據。圖從這張表畫出來。" more="每一句都有行為者、活動、工作物件，必要時還有交給誰。後面的地圖、例子和情境都要能點回這些句子。" />
        </div>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="選擇故事">
        {workshop.stories.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-label={`選擇故事：${item.title}`}
            aria-current={item.id === story.id ? "true" : undefined}
            onClick={() => {
              setStoryId(item.id);
              setDrillFor(null);
              setSelectedNumber(item.sentences.at(-1)?.number ?? null);
            }}
            className={`min-h-11 rounded-md px-3 text-base leading-6 ${item.id === story.id ? "bg-[#10069F] text-white" : "bg-[#EFF2F4] text-[#2B2A3E]"}`}
          >
            {item.title}
          </button>
        ))}
      </div>
      <StoryNavigator
        workshop={workshop}
        storyId={story.id}
        onOpen={(next) => {
          setStoryId(next);
          setDrillFor(null);
          const opened = workshop.stories.find((item) => item.id === next);
          setSelectedNumber(opened?.sentences.at(-1)?.number ?? null);
        }}
      />
      {drillFor ? (
        <div className="flex flex-wrap gap-2">
          {linksFrom(workshop, story.id, drillFor).map((link) => {
            const child = workshop.stories.find((item) => item.id === link.childStoryId);
            return (
              <button
                key={link.childStoryId}
                type="button"
                className="min-h-11 rounded-md border border-[#DBDAF1] bg-white px-3 text-base"
                onClick={() => {
                  if (!child) return;
                  setStoryId(child.id);
                  setDrillFor(null);
                  setSelectedNumber(child.sentences.at(-1)?.number ?? null);
                }}
              >
                打開：{child?.title}
              </button>
            );
          })}
        </div>
      ) : null}
      <Pictogram
        story={story}
        activeNumber={selectedNumber}
        drillSentenceIds={story.sentences.filter((sentence) => linksFrom(workshop, story.id, sentence.id).length > 0).map((sentence) => sentence.id)}
        onDrill={setDrillFor}
        onSelect={setSelectedNumber}
      />
      <section className="rounded-lg border border-[#DBDAF1] bg-white p-4">
        <h2 className="text-lg font-semibold leading-7">句子表</h2>
        <div className="mt-3">
          <SentenceTable story={story} selectedNumber={selectedNumber} onSelect={setSelectedNumber} />
        </div>
      </section>
    </div>
  );
}

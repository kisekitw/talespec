"use client";

import { ScreenTip } from "@/features/workshop/ui/ScreenTip";
import { Pictogram } from "@/features/domain-story/ui/Pictogram";
import { StoryNavigator } from "@/features/domain-story/ui/StoryNavigator";
import { linksFrom } from "@/features/domain-story/domain/hierarchy";
import { useWorkshops } from "@/features/workshop/ui/workshop-context";
import type { Workshop } from "@/features/workshop/domain/workshop";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export function ReplayScreen({ workshop }: { workshop: Workshop }) {
  const params = useSearchParams();
  const router = useRouter();
  const { updateWorkshop } = useWorkshops();
  const requested = params.get("story");
  const initial = workshop.stories.find((story) => story.id === requested) ?? workshop.stories.find((story) => story.id === workshop.focusStoryId)!;
  const [storyId, setStoryId] = useState(initial.id);
  const story = workshop.stories.find((item) => item.id === storyId) ?? initial;
  const queryNumber = Number(params.get("n") ?? "0");
  const [number, setNumber] = useState(queryNumber > 0 ? queryNumber : 0);
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState("");
  const [drillFor, setDrillFor] = useState<string | null>(null);
  const sentence = story.sentences.find((item) => item.number === number);

  useEffect(() => {
    if (!playing) return;
    if (number >= story.sentences.length) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setNumber((current) => current + 1), 1600);
    return () => window.clearTimeout(timer);
  }, [playing, number, story.sentences.length]);

  function choose(id: string) {
    setStoryId(id);
    setNumber(0);
    setPlaying(false);
    router.replace(`/w/${workshop.id}/replay?story=${id}`);
  }

  function answer(kind: "yes" | "no") {
    if (!sentence) return;
    if (kind === "yes") {
      setNumber((current) => Math.min(story.sentences.length, current + 1));
      return;
    }
    const text = note.trim();
    if (!text) return;
    updateWorkshop(workshop.id, (item) => ({
      ...item,
      stories: item.stories.map((domainStory) =>
        domainStory.id !== story.id
          ? domainStory
          : {
              ...domainStory,
              sentences: domainStory.sentences.map((item) =>
                item.id !== sentence.id
                  ? item
                  : {
                      ...item,
                      annotation: [item.annotation, `領域專家補充：${text}`].filter(Boolean).join(" "),
                      annotationTag: "USER" as const,
                    },
              ),
            },
      ),
    }));
    setNote("");
  }

  return (
    <div data-testid="replay-screen" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-semibold text-4xl">重述</h1>
          <div className="mt-1">
            <ScreenTip id="replay" summary="一句一句念給領域專家聽，只問一件事：這樣對嗎？" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="選擇故事">
          {workshop.stories.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={`選擇故事：${item.title}`}
              aria-current={item.id === story.id ? "true" : undefined}
              onClick={() => choose(item.id)}
              className={`rounded-md px-3 py-1 text-sm ${item.id === story.id ? "bg-[#10069F] text-white" : "bg-[#EFF2F4] text-[#2B2A3E]"}`}
            >
              {item.title}
            </button>
          ))}
        </div>
      </div>
      <StoryNavigator workshop={workshop} storyId={story.id} onOpen={choose} />
      {drillFor ? (
        <div className="flex flex-wrap gap-2">
          {linksFrom(workshop, story.id, drillFor).map((link) => {
            const child = workshop.stories.find((item) => item.id === link.childStoryId);
            return (
              <button key={link.childStoryId} type="button" className="rounded-md border border-[#DBDAF1] bg-white px-3 py-1 text-sm" onClick={() => child && choose(child.id)}>
                打開：{child?.title}
              </button>
            );
          })}
        </div>
      ) : null}
      <Pictogram
        story={story}
        visibleThrough={number}
        activeNumber={number > 0 ? number : null}
        drillSentenceIds={story.sentences.filter((sentence) => linksFrom(workshop, story.id, sentence.id).length > 0).map((sentence) => sentence.id)}
        onDrill={setDrillFor}
        onSelect={setNumber}
      />
      <section className="rounded-lg border border-[#DBDAF1] bg-white px-6 py-6 text-[#2B2A3E]">
        <p className="text-sm text-[#555464]">{number === 0 ? "準備從頭開始" : `第 ${number} 句`}</p>
        <p data-testid="replay-line" className="mt-3 text-3xl font-semibold leading-tight md:text-4xl">
          {number === 0 ? "我們從第一句再聽一次。" : sentence?.natural}
        </p>
        {sentence?.annotation ? <p className="mt-3 text-base text-[#555464]">旁邊註著：{sentence.annotation}</p> : null}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button type="button" className="rounded-md border border-[#DBDAF1] px-3 py-1.5 text-sm" onClick={() => { setNumber(0); setPlaying(false); }}>
            從頭
          </button>
          <button type="button" className="rounded-md border border-[#DBDAF1] px-3 py-1.5 text-sm" onClick={() => setNumber((current) => Math.max(0, current - 1))}>
            上一句
          </button>
          <button type="button" className="rounded-md border border-[#DBDAF1] px-3 py-1.5 text-sm" onClick={() => setNumber((current) => Math.min(story.sentences.length, current + 1))}>
            下一句
          </button>
          <button type="button" className="rounded-md bg-[#10069F] px-3 py-1.5 text-sm text-white" onClick={() => { setNumber(number === 0 ? 1 : number); setPlaying(true); }}>
            {playing ? "播放中" : "連續播放"}
          </button>
        </div>
        {sentence ? (
          <div className="mt-6 border-t border-[#DBDAF1] pt-4">
            <p className="text-base font-medium">這樣對嗎？</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="rounded-md bg-[#10069F] px-4 py-2 text-sm text-white" onClick={() => answer("yes")}>
                對
              </button>
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="不對的話，補一句…"
                aria-label="補充"
                className="min-w-64 flex-1 rounded-md border border-[#DBDAF1] px-3 py-2 text-sm"
              />
              <button type="button" className="rounded-md border border-[#DBDAF1] px-4 py-2 text-sm" onClick={() => answer("no")}>
                不對，我補充
              </button>
            </div>
          </div>
        ) : number >= story.sentences.length && number > 0 ? (
          <p className="mt-6 text-lg">整則故事說完了。若沒有要改的，這一則可以先停在這裡。</p>
        ) : null}
      </section>
    </div>
  );
}

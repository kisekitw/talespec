"use client";

import { Pictogram } from "@/components/Pictogram";
import { useWorkshops } from "@/components/workshop-context";
import type { Workshop } from "@/lib/domain/types";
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
          <h1 className="font-serif text-4xl">重述</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#5c5148]">
            從頭再說一次，一句一句給領域專家看。問的只有：這樣對嗎？
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {workshop.stories.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => choose(item.id)}
              className={`rounded-full px-3 py-1 text-sm ${item.id === story.id ? "bg-[#2a2118] text-white" : "bg-[#f3e6d2]"}`}
            >
              {item.code}
            </button>
          ))}
        </div>
      </div>
      <Pictogram story={story} activeNumber={number > 0 ? number : null} scrollToActive frame="short" />
      <section className="rounded-[28px] bg-[#2a2118] px-6 py-8 text-[#fffaf3]">
        <p className="text-sm text-[#e7c9a4]">{number === 0 ? "準備從頭開始" : `第 ${number} 句 · ${sentence?.id}`}</p>
        <p data-testid="replay-line" className="mt-3 font-serif text-4xl leading-tight md:text-5xl">
          {number === 0 ? "我們從第一句再聽一次。" : sentence?.natural}
        </p>
        {sentence?.annotation ? <p className="mt-4 text-lg text-[#f3e6d2]">旁邊註著：{sentence.annotation}</p> : null}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button type="button" className="rounded-full bg-white/10 px-4 py-2" onClick={() => { setNumber(0); setPlaying(false); }}>
            從頭
          </button>
          <button type="button" className="rounded-full bg-white/10 px-4 py-2" onClick={() => setNumber((current) => Math.max(0, current - 1))}>
            上一句
          </button>
          <button type="button" className="rounded-full bg-white/10 px-4 py-2" onClick={() => setNumber((current) => Math.min(story.sentences.length, current + 1))}>
            下一句
          </button>
          <button type="button" className="rounded-full bg-[#e7c9a4] px-4 py-2 text-[#2a2118]" onClick={() => { setNumber(number === 0 ? 1 : number); setPlaying(true); }}>
            {playing ? "播放中" : "連續播放"}
          </button>
        </div>
        {sentence ? (
          <div className="mt-6 border-t border-white/15 pt-4">
            <p className="text-lg">這樣對嗎？</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="rounded-full bg-[#f4e7c5] px-4 py-2 text-[#2a2118]" onClick={() => answer("yes")}>
                對
              </button>
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="不對的話，補一句…"
                aria-label="補充"
                className="min-w-64 flex-1 rounded-full bg-white/10 px-4 py-2 text-[#fffaf3] placeholder:text-white/50"
              />
              <button type="button" className="rounded-full border border-white/30 px-4 py-2" onClick={() => answer("no")}>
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

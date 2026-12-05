"use client";

import { emCandidateStories } from "@/lib/domain/plan";
import type { Workshop } from "@/lib/domain/types";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const MINUTES = 25;

export function ExampleScreen({ workshop }: { workshop: Workshop }) {
  const params = useSearchParams();
  const candidates = emCandidateStories(workshop);
  const requested = params.get("story");
  const initial = candidates.find((story) => story.id === requested) ?? candidates[0];
  const [storyId, setStoryId] = useState(initial?.id ?? "");
  const map = workshop.exampleMaps.find((item) => item.userStoryId === storyId) ?? workshop.exampleMaps[0];
  const [seconds, setSeconds] = useState(MINUTES * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSeconds((current) => {
        if (current <= 1) {
          setRunning(false);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const others = workshop.map.backbones
    .flatMap((backbone) => backbone.steps.flatMap((step) => step.stories))
    .filter((story) => !story.emCandidate);

  if (!map) {
    return <p>這場工作坊還沒有標成實例對照候選的故事。</p>;
  }

  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div data-testid="examples-screen" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl">實例對照</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#5c5148]">
            一次只談一則故事，大約 25 分鐘。黃卡是故事，藍卡是規則，綠卡是例子，紅卡是還沒有答案的問題。沒有決策點的故事不進這一輪。
          </p>
        </div>
        <div className="rounded-3xl bg-[#2a2118] px-4 py-3 text-[#fffaf3]">
          <p className="text-xs text-[#e7c9a4]">這一輪</p>
          <p data-testid="em-clock" className="font-serif text-4xl">{clock}</p>
          <button
            type="button"
            className="mt-1 text-sm underline"
            onClick={() => {
              if (seconds === 0) setSeconds(MINUTES * 60);
              setRunning((value) => !value);
            }}
          >
            {running ? "暫停" : seconds === 0 ? "再來一輪" : "開始這一輪"}
          </button>
        </div>
      </div>
      {seconds === 0 ? (
        <p className="rounded-2xl bg-[#fff4ec] px-4 py-3 text-sm">
          時間到。還開著的問題留在紅卡上，沒談完的下一輪再說。不要在這一輪把故事越談越大。
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {candidates.map((story) => (
          <button
            key={story.id}
            type="button"
            onClick={() => {
              setStoryId(story.id);
              setRunning(false);
              setSeconds(MINUTES * 60);
            }}
            className={`rounded-full px-3 py-1 text-sm ${story.id === map.userStoryId ? "bg-[#2a2118] text-white" : "bg-[#f3e6d2]"}`}
          >
            {story.title}
          </button>
        ))}
      </div>
      <div className="rounded-[28px] bg-[#e7d3b4] p-4 md:p-6" data-testid="example-board">
        <article className="mx-auto max-w-xl rounded-2xl bg-[#ffe56a] p-4 shadow-sm">
          <h2 className="font-serif text-2xl">{map.story}</h2>
          <p className="mt-2 text-sm leading-6">{map.storyDetail}</p>
          <p className="mt-2 text-xs text-[#6a5420]">來源 {map.sentenceIds.join("、")}</p>
        </article>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {map.rules.map((rule) => (
            <article key={rule.id} className="rounded-2xl bg-[#8ec5ff] p-4 text-sm leading-6">
              {rule.text}
            </article>
          ))}
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {map.examples.map((example) => (
            <article key={example.id} className="rounded-2xl bg-[#9ad69a] p-4 text-sm leading-6">
              <h3 className="font-medium">{example.title}</h3>
              <p className="mt-1">{example.prose}</p>
            </article>
          ))}
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {map.questions.length ? (
            map.questions.map((question) => (
              <article key={question.id} className="rounded-2xl bg-[#ff9d9d] p-4 text-sm leading-6">
                [{question.tag}] {question.text}
              </article>
            ))
          ) : (
            <p className="text-sm text-[#5c4632]">這一輪還沒有紅卡。例子若把規則問住，再寫上去。</p>
          )}
        </div>
      </div>
      <section className="rounded-3xl border border-[#e4d3b8] bg-[#fffaf3] p-4 text-sm leading-6">
        <h2 className="font-serif text-2xl">這一輪不談</h2>
        <p className="text-[#5c5148]">下面這些故事沒有決策點註記，所以留在地圖上，不開實例對照。</p>
        <ul className="mt-2 columns-1 gap-6 md:columns-2">
          {others.map((story) => (
            <li key={story.id} className="text-[#6d6256]">{story.title}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

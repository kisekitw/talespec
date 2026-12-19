"use client";

import { ScreenTip } from "@/features/workshop/ui/ScreenTip";
import { parentLink, sentenceCaption } from "@/features/domain-story/domain/hierarchy";
import { planWorkshop, type Slice } from "@/features/story-map/domain/plan";
import { antiPatternHints, draftStories, splitCandidates } from "@/features/story-map/application/map-facilitation";
import type { Workshop } from "@/features/workshop/domain/workshop";
import Link from "next/link";

export function MapScreen({ workshop }: { workshop: Workshop }) {
  const plan = planWorkshop(workshop);
  const hints = antiPatternHints(workshop);
  const drafts = draftStories(workshop);
  const splits = splitCandidates(workshop);
  const steps = workshop.map.backbones.flatMap((backbone) =>
    backbone.steps.map((step) => ({ backbone, step })),
  );

  return (
    <div data-testid="map-screen" className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold leading-8 text-[#2B2A3E]">故事地圖</h1>
        <p className="mt-2 max-w-3xl text-base leading-6 text-[#2B2A3E]">
          {workshop.map.persona}想要的是：{workshop.map.goal}。
        </p>
        <div className="mt-1">
          <ScreenTip
            id="map"
            summary="骨幹從左到右，故事由上到下；三條橫線是步行骨架、第二次釋出、第三次釋出。"
            more={`${hints.standing}步行骨架穿過每一個活動，每個活動正好一則最薄的故事，一筆交易可以走完；較厚的放到第二次、第三次釋出。`}
          />
        </div>
        <p className="mt-2 max-w-3xl text-base leading-6 text-[#555464]">{workshop.map.statusNote}</p>
      </div>
      <section className="rounded-lg border border-[#DBDAF1] bg-white p-4 text-base leading-6" data-testid="story-levels">
        <h2 className="font-medium">從粗到細</h2>
        <ul className="mt-2 space-y-2">
          {workshop.stories
            .filter((story) => !parentLink(workshop, story.id))
            .map((coarse) => (
              <li key={coarse.id}>
                <p className="font-medium">{coarse.title}</p>
                <ul className="ml-4 list-disc text-[#555464]">
                  {workshop.refinements
                    .filter((link) => link.parentStoryId === coarse.id)
                    .map((link) => (
                      <li key={link.childStoryId}>{workshop.stories.find((story) => story.id === link.childStoryId)?.title}</li>
                    ))}
                </ul>
              </li>
            ))}
        </ul>
      </section>
      <div className="rounded-lg border border-[#DBDAF1] bg-white p-4">
        {hints.warnings.map((warning) => (
          <p key={warning} className="mb-2 text-base leading-6 text-[#2B2A3E]">{warning}</p>
        ))}
        {workshop.map.status !== "confirmed" ? (
          <p className="mb-3 text-base leading-6 text-[#2B2A3E]" data-testid="slice-draft">這三條橫線還是草案。故事地圖確認之後才切片。</p>
        ) : null}

        <div
          className="hidden gap-2 md:grid"
          style={{ gridTemplateColumns: `7.5rem repeat(${steps.length}, minmax(0, 1fr)) 11rem` }}
        >
          <div className="col-span-full rounded-md bg-[#E9EBFA] px-3 py-2 text-base leading-6 text-[#10069F]">
            {workshop.map.persona}　／　{workshop.map.goal}
          </div>
          <div className="px-2 py-2 text-sm font-medium leading-6 text-[#555464]">骨幹</div>
          {workshop.map.backbones.map((backbone) => (
            <div
              key={backbone.id}
              style={{ gridColumn: `span ${backbone.steps.length}` }}
              className="rounded-md bg-[#EFF2F4] px-3 py-3 text-base font-medium leading-6"
            >
              {backbone.title}
              {backbone.note ? <p className="mt-1 text-sm font-normal leading-6 text-[#555464]">{backbone.note}</p> : null}
            </div>
          ))}
          <div />
          <div className="px-2 py-2 text-sm font-medium leading-6 text-[#555464]">活動</div>
          {steps.map(({ step }) => (
            <div key={step.id} className="rounded-md border border-[#DBDAF1] bg-[#F6F8F9] px-3 py-3 text-base leading-6">
              {step.title}
              <p className="mt-1 text-sm leading-6 text-[#555464]">{step.sourceSentenceIds.map((id) => sentenceCaption(workshop, id)).join("、")}</p>
            </div>
          ))}
          <div className="px-2 py-2 text-sm font-medium leading-6 text-[#555464]">釋出目標</div>
          {plan.slices.map((slice) => (
            <DesktopSlice key={slice.index} slice={slice} steps={steps.map((entry) => entry.step.id)} workshop={workshop} />
          ))}
        </div>

        <div className="space-y-4 md:hidden">
          <p className="text-sm font-medium leading-6 text-[#555464]">骨幹</p>
          {workshop.map.backbones.map((backbone) => (
            <div key={backbone.id} className="rounded-md bg-[#EFF2F4] px-3 py-3 text-base font-medium leading-6">
              {backbone.title}
            </div>
          ))}
          {plan.slices.map((slice) => (
            <section key={slice.index} className="space-y-2">
              <h2 className="text-base font-semibold leading-6">{slice.name}</h2>
              {steps.map(({ step }) => {
                const items = slice.items.filter((item) => item.stepId === step.id);
                return (
                  <div key={`${slice.index}-${step.id}`} className="space-y-2">
                    <p className="text-sm leading-6 text-[#555464]">{step.title}</p>
                    {items.map((item) => (
                      <StoryCard key={item.id} item={item} workshop={workshop} />
                    ))}
                  </div>
                );
              })}
              <div className="rounded-md bg-[#E9EBFA] px-3 py-2 text-base leading-6">
                <p className="font-medium text-[#10069F]">目標</p>
                <p className="mt-1">{slice.goal}</p>
              </div>
            </section>
          ))}
        </div>
      </div>
      {workshop.map.openQuestions.length ? (
        <div className="rounded-lg border border-[#DBDAF1] bg-[#F6F5FC] p-4 text-base leading-6">
          <p className="font-medium">先停一下</p>
          {workshop.map.openQuestions.map((question) => (
            <p key={question.text}>{question.text}</p>
          ))}
        </div>
      ) : null}
      <details className="rounded-lg border border-[#DBDAF1] bg-white p-4">
        <summary className="cursor-pointer text-lg font-semibold leading-7">切片檢查與句子覆蓋</summary>
        <h3 className="mt-4 font-medium">最上面那則的草稿</h3>
        <ul className="mt-2 space-y-1 text-base leading-6">
          {drafts.map((story) => (
            <li key={story.activity}>{story.activity}：{story.title}。{story.placement ?? ""}</li>
          ))}
        </ul>
        <h3 className="mt-4 font-medium">可以再拆開的</h3>
        <ul className="mt-2 space-y-1 text-base leading-6">
          {splits.map((item) => (
            <li key={item.title}>{item.title}。{item.rationale}</li>
          ))}
        </ul>
        <ul className="mt-3 space-y-2 text-base leading-6">
          {plan.checks.map((check) => (
            <li key={check.id}>
              {check.pass ? "過了" : "先看一下"}　{check.message}
            </li>
          ))}
        </ul>
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full text-left text-base leading-6">
            <thead className="text-[#555464]">
              <tr>
                <th className="py-2">句子</th>
                <th>活動</th>
                <th>骨幹</th>
                <th>故事</th>
                <th>片</th>
              </tr>
            </thead>
            <tbody>
              {plan.rows.map((row) => (
                <tr key={row.sentenceId} className="border-t border-[#EFF2F4]">
                  <td className="py-2">
                    <Link className="text-[#10069F] underline" href={`/w/${workshop.id}/trace?node=sentence:${row.sentenceId}`}>{sentenceCaption(workshop, row.sentenceId)}</Link>
                  </td>
                  <td>{row.activity}</td>
                  <td>{row.backbone}</td>
                  <td>{row.stories.join("、")}</td>
                  <td>{row.slices.join("、")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="mt-4 space-y-2 md:hidden">
          {plan.rows.map((row) => (
            <li key={row.sentenceId} className="rounded-md border border-[#DBDAF1] p-3 text-base leading-6">
              <Link className="text-[#10069F] underline" href={`/w/${workshop.id}/trace?node=sentence:${row.sentenceId}`}>{sentenceCaption(workshop, row.sentenceId)}</Link>
              <p className="mt-1 text-[#555464]">活動：{row.activity}</p>
              <p className="text-[#555464]">骨幹：{row.backbone}</p>
              <p className="text-[#555464]">故事：{row.stories.join("、")}</p>
              <p className="text-[#555464]">片：{row.slices.join("、")}</p>
            </li>
          ))}
        </ul>
        {workshop.map.keptWithPeople.length ? (
          <div className="mt-4 text-base leading-6 text-[#555464]">
            <p className="font-medium text-[#2B2A3E]">先留在人身上，不進這張系統骨幹</p>
            {workshop.map.keptWithPeople.map((item) => (
              <p key={item.sentenceId}>{sentenceCaption(workshop, item.sentenceId)}　{item.reason}</p>
            ))}
          </div>
        ) : null}
      </details>
    </div>
  );
}

function StoryCard({
  item,
  workshop,
}: {
  item: Slice["items"][number];
  workshop: Workshop;
}) {
  return (
    <Link
      href={
        item.emCandidate
          ? `/w/${workshop.id}/examples?story=${item.id}`
          : item.kind === "story"
            ? `/w/${workshop.id}/trace?node=story:${item.id}`
            : `/w/${workshop.id}/trace?node=sentence:${item.sourceSentenceIds[0]}`
      }
      className="block rounded-md border border-[#DBDAF1] bg-white px-2 py-2 text-sm leading-6"
    >
      {item.title}
      <span className="mt-1 block text-sm leading-6 text-[#555464]">{item.sourceSentenceIds.map((id) => sentenceCaption(workshop, id)).join("、")}</span>
    </Link>
  );
}

function DesktopSlice({
  slice,
  steps,
  workshop,
}: {
  slice: Slice;
  steps: string[];
  workshop: Workshop;
}) {
  return (
    <>
      <div className="px-2 py-2 text-sm font-medium leading-6 text-[#555464]">{slice.name}</div>
      {steps.map((stepId) => {
        const items = slice.items.filter((item) => item.stepId === stepId);
        return (
          <div key={`${slice.index}-${stepId}`} className="min-h-16 space-y-2">
            {items.map((item) => (
              <StoryCard key={item.id} item={item} workshop={workshop} />
            ))}
          </div>
        );
      })}
      <div className="rounded-md bg-[#E9EBFA] px-3 py-2 text-sm leading-6">
        <p className="font-medium text-[#10069F]">目標</p>
        <p className="mt-1">{slice.goal}</p>
      </div>
    </>
  );
}

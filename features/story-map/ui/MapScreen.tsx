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
        <h1 className="font-semibold text-4xl">故事地圖</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-700">
          {workshop.map.persona}想要的是：{workshop.map.goal}。
        </p>
        <div className="mt-1">
          <ScreenTip
            id="map"
            summary="骨幹從左到右，故事由上到下；三條橫線是步行骨架、第二次釋出、第三次釋出。"
            more={`${hints.standing}步行骨架穿過每一個活動，每個活動正好一則最薄的故事，一筆交易可以走完；較厚的放到第二次、第三次釋出。`}
          />
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{workshop.map.statusNote}</p>
      </div>
      <section className="rounded-lg border border-slate-200 bg-white p-4 text-sm" data-testid="story-levels">
        <h2 className="font-medium">從粗到細</h2>
        <ul className="mt-2 space-y-2">
          {workshop.stories
            .filter((story) => !parentLink(workshop, story.id))
            .map((coarse) => (
              <li key={coarse.id}>
                <p className="font-medium">{coarse.title}</p>
                <ul className="ml-4 list-disc text-slate-600">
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
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap gap-3 text-xs text-slate-600">
          <Legend swatch="bg-[#d9f2d0]" label="目標與橫線" />
          <Legend swatch="bg-[#d7e7fb]" label="骨幹" />
          <Legend swatch="bg-[#f8d5df]" label="活動" />
          <Legend swatch="bg-[#fde98a]" label="故事" />
        </div>
        {hints.warnings.map((warning) => (
          <p key={warning} className="mb-2 text-sm text-amber-800">{warning}</p>
        ))}
        {workshop.map.status !== "confirmed" ? (
          <p className="mb-3 text-sm text-amber-800" data-testid="slice-draft">這三條橫線還是草案。故事地圖確認之後才切片。</p>
        ) : null}
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(148px, 1fr)) 180px` }}
        >
          <div className="col-span-full rounded-2xl bg-[#d9f2d0] px-3 py-2 text-sm">
            {workshop.map.persona}　／　{workshop.map.goal}
          </div>
          {workshop.map.backbones.map((backbone) => (
            <div
              key={backbone.id}
              style={{ gridColumn: `span ${backbone.steps.length}` }}
              className="rounded-2xl bg-[#d7e7fb] px-3 py-3 text-sm font-medium"
            >
              {backbone.title}
              {backbone.note ? <p className="mt-1 text-xs font-normal text-[#35506d]">{backbone.note}</p> : null}
            </div>
          ))}
          <div />
          {steps.map(({ step }) => (
            <div key={step.id} className="rounded-2xl bg-[#f8d5df] px-3 py-3 text-sm">
              {step.title}
              <p className="mt-1 text-xs text-[#7a4452]">{step.sourceSentenceIds.map((id) => sentenceCaption(workshop, id)).join("、")}</p>
            </div>
          ))}
          <div />
          {plan.slices.map((slice) => (
            <SliceBand key={slice.index} slice={slice} steps={steps.map((entry) => entry.step.id)} workshop={workshop} />
          ))}
        </div>
      </div>
      {workshop.map.openQuestions.length ? (
        <div className="rounded-3xl border border-[#e7b89a] bg-[#fff4ec] p-4 text-sm leading-6">
          <p className="font-medium">先停一下</p>
          {workshop.map.openQuestions.map((question) => (
            <p key={question.text}>{question.text}</p>
          ))}
        </div>
      ) : null}
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-2xl">切片</h2>
        <h3 className="mt-4 font-medium">最上面那則的草稿</h3>
        <ul className="mt-2 space-y-1 text-sm">
          {drafts.map((story) => (
            <li key={story.activity}>{story.activity}：{story.title}。{story.placement ?? ""}</li>
          ))}
        </ul>
        <h3 className="mt-4 font-medium">可以再拆開的</h3>
        <ul className="mt-2 space-y-1 text-sm">
          {splits.map((item) => (
            <li key={item.title}>{item.title}。{item.rationale}</li>
          ))}
        </ul>
        <ul className="mt-3 space-y-2 text-sm">
          {plan.checks.map((check) => (
            <li key={check.id}>
              {check.pass ? "過了" : "先看一下"}　{check.message}
            </li>
          ))}
        </ul>
      </section>
      <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-2xl">句子覆蓋</h2>
        <table className="mt-3 w-full min-w-[680px] text-left text-sm">
          <thead className="text-slate-500">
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
              <tr key={row.sentenceId} className="border-t border-slate-100">
                <td className="py-2">
                  <Link className="underline" href={`/w/${workshop.id}/trace?node=sentence:${row.sentenceId}`}>{sentenceCaption(workshop, row.sentenceId)}</Link>
                </td>
                <td>{row.activity}</td>
                <td>{row.backbone}</td>
                <td>{row.stories.join("、")}</td>
                <td>{row.slices.join("、")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {workshop.map.keptWithPeople.length ? (
          <div className="mt-4 text-sm leading-6 text-slate-600">
            <p className="font-medium text-slate-900">先留在人身上，不進這張系統骨幹</p>
            {workshop.map.keptWithPeople.map((item) => (
              <p key={item.sentenceId}>{sentenceCaption(workshop, item.sentenceId)}　{item.reason}</p>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`inline-block h-3 w-3 rounded-sm ${swatch}`} />
      {label}
    </span>
  );
}

function SliceBand({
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
      <div className="col-span-full mt-2 border-t border-dashed border-slate-300 pt-2 text-xs font-medium text-slate-500">{slice.name}</div>
      {steps.map((stepId) => {
        const items = slice.items.filter((item) => item.stepId === stepId);
        return (
          <div key={`${slice.index}-${stepId}`} className="min-h-16 space-y-2">
            {items.map((item) => (
              <Link
                key={item.id}
                href={
                  item.emCandidate
                    ? `/w/${workshop.id}/examples?story=${item.id}`
                    : item.kind === "story"
                      ? `/w/${workshop.id}/trace?node=story:${item.id}`
                      : `/w/${workshop.id}/trace?node=sentence:${item.sourceSentenceIds[0]}`
                }
                className="block rounded-2xl bg-[#fde98a] px-2 py-2 text-xs leading-5"
              >
                {item.title}
                <span className="mt-1 block text-[11px] text-[#6a5420]">{item.sourceSentenceIds.map((id) => sentenceCaption(workshop, id)).join("、")}</span>
              </Link>
            ))}
          </div>
        );
      })}
      <div className="rounded-2xl bg-[#d9f2d0] px-3 py-2 text-xs leading-5">
        <p className="font-medium">{slice.name}</p>
        <p className="mt-1">{slice.goal}</p>
      </div>
    </>
  );
}

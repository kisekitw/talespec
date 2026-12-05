"use client";

import { planWorkshop, type Slice } from "@/lib/domain/plan";
import type { Workshop } from "@/lib/domain/types";
import Link from "next/link";

export function MapScreen({ workshop }: { workshop: Workshop }) {
  const plan = planWorkshop(workshop);
  const steps = workshop.map.backbones.flatMap((backbone) =>
    backbone.steps.map((step) => ({ backbone, step })),
  );

  return (
    <div data-testid="map-screen" className="space-y-5">
      <div>
        <h1 className="font-serif text-4xl">故事地圖</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[#5c5148]">
          {workshop.map.persona}想要的是：{workshop.map.goal}。藍色是風箏層的骨幹，粉色是步驟，黃色是故事，綠色是切片目標。
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[#5c5148]">{workshop.map.statusNote}</p>
      </div>
      <div className="overflow-x-auto rounded-[28px] border border-[#e4d3b8] bg-[#fffaf3] p-4">
        <div className="mb-3 flex flex-wrap gap-3 text-xs text-[#5c5148]">
          <Legend swatch="bg-[#d9f2d0]" label="目標與切片" />
          <Legend swatch="bg-[#d7e7fb]" label="骨幹" />
          <Legend swatch="bg-[#f8d5df]" label="步驟" />
          <Legend swatch="bg-[#fde98a]" label="故事" />
        </div>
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
              <p className="mt-1 text-xs text-[#7a4452]">{step.sourceSentenceIds.join("、")}</p>
            </div>
          ))}
          <div />
          {plan.slices.map((slice) => (
            <SliceBand key={slice.index} slice={slice} steps={steps.map((entry) => entry.step.id)} workshopId={workshop.id} />
          ))}
        </div>
      </div>
      {workshop.map.openQuestions.length ? (
        <div className="rounded-3xl border border-[#e7b89a] bg-[#fff4ec] p-4 text-sm leading-6">
          <p className="font-medium">先停一下</p>
          {workshop.map.openQuestions.map((question) => (
            <p key={question.text}>[{question.tag}] {question.text}</p>
          ))}
        </div>
      ) : null}
      <section className="rounded-[28px] border border-[#e4d3b8] bg-[#fffaf3] p-4">
        <h2 className="font-serif text-2xl">切片</h2>
        <p className="mt-1 text-sm text-[#5c5148]">第 1 片是步行骨架：每個步驟正好一則最薄的故事，一筆交易可以走完。</p>
        <ul className="mt-3 space-y-2 text-sm">
          {plan.checks.map((check) => (
            <li key={check.id}>
              {check.pass ? "過了" : "先看一下"} {check.id}　{check.message}
            </li>
          ))}
        </ul>
      </section>
      <section className="overflow-x-auto rounded-[28px] border border-[#e4d3b8] bg-[#fffaf3] p-4">
        <h2 className="font-serif text-2xl">句子覆蓋</h2>
        <table className="mt-3 w-full min-w-[680px] text-left text-sm">
          <thead className="text-[#6d6256]">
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
              <tr key={row.sentenceId} className="border-t border-[#f0e4d2]">
                <td className="py-2">
                  <Link className="underline" href={`/w/${workshop.id}/trace?node=sentence:${row.sentenceId}`}>{row.sentenceId}</Link>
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
          <div className="mt-4 text-sm leading-6 text-[#5c5148]">
            <p className="font-medium text-[#2a2118]">先留在人身上，不進這張系統骨幹</p>
            {workshop.map.keptWithPeople.map((item) => (
              <p key={item.sentenceId}>{item.sentenceId}　{item.reason}</p>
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
  workshopId,
}: {
  slice: Slice;
  steps: string[];
  workshopId: string;
}) {
  return (
    <>
      {steps.map((stepId) => {
        const items = slice.items.filter((item) => item.stepId === stepId);
        return (
          <div key={`${slice.index}-${stepId}`} className="min-h-16 space-y-2">
            {items.map((item) => (
              <Link
                key={item.id}
                href={
                  item.emCandidate
                    ? `/w/${workshopId}/examples?story=${item.id}`
                    : item.kind === "story"
                      ? `/w/${workshopId}/trace?node=story:${item.id}`
                      : `/w/${workshopId}/trace?node=sentence:${item.sourceSentenceIds[0]}`
                }
                className="block rounded-2xl bg-[#fde98a] px-2 py-2 text-xs leading-5"
              >
                {item.title}
                <span className="mt-1 block text-[11px] text-[#6a5420]">{item.sourceSentenceIds.join("、")}</span>
              </Link>
            ))}
          </div>
        );
      })}
      <div className="rounded-2xl bg-[#d9f2d0] px-3 py-2 text-xs leading-5">
        <p className="font-medium">{slice.index === 1 ? "第 1 片　步行骨架" : `第 ${slice.index} 片　${slice.name}`}</p>
        <p className="mt-1">{slice.goal}</p>
      </div>
    </>
  );
}

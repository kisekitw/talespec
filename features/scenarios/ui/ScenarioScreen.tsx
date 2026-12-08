"use client";

import { ScreenTip } from "@/features/workshop/ui/ScreenTip";
import { junitSketch, scenarioToGherkin } from "@/features/scenarios/domain/gherkin";
import { sentenceCaption } from "@/features/domain-story/domain/hierarchy";
import { buildFeatureFile } from "@/features/artifacts/domain/documents";
import { passagesBehind } from "@/features/requirement-sources/domain/review";
import type { Workshop } from "@/features/workshop/domain/workshop";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

export function ScenarioScreen({ workshop }: { workshop: Workshop }) {
  const params = useSearchParams();
  const requested = params.get("scenario");
  const initial = workshop.scenarios.find((scenario) => scenario.id === requested) ?? workshop.scenarios[0];
  const [scenarioId, setScenarioId] = useState(initial?.id ?? "");
  const [showDev, setShowDev] = useState(false);
  const scenario = workshop.scenarios.find((item) => item.id === scenarioId) ?? initial;
  if (!scenario) return <p>還沒有從句子寫出的情境。</p>;
  const sources = passagesBehind(workshop, scenario.sentenceIds);
  const gherkin = scenarioToGherkin(workshop.title, scenario, "zh", sources);
  const english = scenarioToGherkin(workshop.titleEn, scenario, "en", sources);
  const junit = junitSketch(scenario);
  // Same file as the export on the 成果 screen: sources and status per scenario.
  const file = buildFeatureFile(workshop).content;

  return (
    <div data-testid="scenario-screen" className="space-y-4">
      <div>
        <h1 className="font-semibold text-4xl">給業務看的情境</h1>
        <div className="mt-2">
          <ScreenTip
            id="scenarios"
            summary="先看具體的一筆，給開發的寫法收在後面。"
            more="例如一台什麼車、多少錢、租多久、每月多少。每一則都標著它從哪幾句、哪份需求資料來。"
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {workshop.scenarios.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setScenarioId(item.id)}
            className={`rounded-md px-3 py-1 text-sm ${item.id === scenario.id ? "bg-[#1570EF] text-white" : "bg-slate-100 text-slate-800"}`}
          >
            {item.title}
          </button>
        ))}
      </div>
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <p className="text-sm text-slate-500">
          {scenario.sentenceIds.map((id, index) => (
            <Link key={id} href={`/w/${workshop.id}/trace?node=sentence:${id}`} className="underline">
              {index ? "、" : ""}
              {sentenceCaption(workshop, id)}
            </Link>
          ))}
          {scenario.origin === "sentence" ? "　這則直接從句子來，不是決策點，所以沒有另開實例對照。" : "　這則來自實例對照。"}
        </p>
        {sources.length ? (
          <p data-testid="scenario-sources" className="mt-1 text-sm text-slate-500">
            需求來源：
            {sources.map((source, index) => (
              <Link key={source.id} href={`/w/${workshop.id}/trace?node=${encodeURIComponent(`source:${source.id}`)}`} className="underline">
                {index ? "、" : ""}
                {source.label}
              </Link>
            ))}
          </p>
        ) : null}
        <h2 data-testid="scenario-prose" className="mt-3 font-semibold text-4xl leading-tight">{scenario.prose}</h2>
        {scenario.headers && scenario.rows ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr>
                  {scenario.headers.map((header) => (
                    <th key={header} className="border-b border-slate-200 py-2 pr-3 font-medium">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {scenario.rows.map((row) => (
                  <tr key={row.join("|")}>
                    {row.map((cell) => (
                      <td key={cell} className="py-3 pr-3 text-lg">{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-semibold text-2xl">給開發的人</h2>
          <button type="button" className="rounded-md bg-[#1570EF] px-3 py-1 text-sm text-white" onClick={() => setShowDev((value) => !value)}>
            {showDev ? "收起 Gherkin" : "打開 Gherkin"}
          </button>
          <button
            type="button"
            className="rounded-full border border-slate-200 px-3 py-1 text-sm"
            onClick={() => downloadText(`${workshop.id}.feature`, file)}
          >
            下載 .feature
          </button>
        </div>
        {showDev ? (
          <div className="mt-4 space-y-4" data-testid="gherkin">
            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 text-sm leading-6 text-slate-100">{gherkin}</pre>
            {scenario.givenEn ? (
              <div>
                <p className="mb-2 text-sm text-slate-500">同一則的英文寫法</p>
                <pre className="overflow-x-auto rounded-2xl bg-[#f6ecdf] p-4 text-sm leading-6">{english}</pre>
              </div>
            ) : null}
            {junit ? (
              <div>
                <p className="mb-2 text-sm text-slate-500">同一筆數字，寫成可以執行的測試骨架</p>
                <pre className="overflow-x-auto rounded-2xl bg-[#f6ecdf] p-4 text-sm leading-6">{junit}</pre>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500">業務討論時先不要把 Given／When／Then 攤開。</p>
        )}
      </section>
    </div>
  );
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

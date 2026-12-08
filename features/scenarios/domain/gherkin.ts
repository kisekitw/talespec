import type { Scenario } from "@/features/scenarios/domain/model";

function steps(keyword: "Given" | "When" | "Then", lines: string[], first: "Given" | "When" | "Then"): string[] {
  return lines.map((line, index) => `    ${index === 0 ? first : "And"} ${line}`);
}

/** A requirement passage a scenario traces back to, through its sentences. */
export type SourceRef = { id: string; label: string };

/** Read-only trace tags. People cannot rename or remove them. */
export function traceTags(sentenceIds: string[], sources: SourceRef[] = []): string {
  return [...sentenceIds.map((id) => `@${id}`), ...sources.map((source) => `@source:${source.id}`)].join(" ");
}

function sourceComment(sources: SourceRef[]): string[] {
  return sources.length ? [`# 需求來源：${sources.map((source) => source.label).join("、")}`] : [];
}

/** Gherkin sits behind the plain-language case. Each scenario names its sentences. */
export function scenarioToGherkin(feature: string, scenario: Scenario, language: "zh" | "en", sources: SourceRef[] = []): string {
  const title = language === "zh" ? scenario.title : scenario.titleEn;
  const given = language === "zh" ? scenario.given : scenario.givenEn ?? scenario.given;
  const when = language === "zh" ? scenario.when : scenario.whenEn ?? scenario.when;
  const then = language === "zh" ? scenario.then : scenario.thenEn ?? scenario.then;
  const tags = traceTags(scenario.sentenceIds, sources);
  const lines = [
    `# 來源句子：${scenario.sentenceIds.join("、") || "（無）"}`,
    ...sourceComment(sources),
    tags,
    `Feature: ${feature}`,
    "",
    `  ${tags}`,
    `  Scenario: ${title}`,
  ];
  if (given.length) lines.push(...steps("Given", given, "Given"));
  if (when) lines.push(`    When ${when}`);
  if (then.length) lines.push(...steps("Then", then, "Then"));
  else lines.push("    # Then 仍開放：這個例子在挑戰規則，結果還沒拍板。");
  return lines.join("\n");
}

/**
 * One .feature file for all scenarios. `statusFor` adds a "# 狀態：…" comment
 * above each scenario, so a tester running the file alone sees which ones the
 * expert has not agreed to yet; comments do not change how Cucumber runs.
 */
export function featureFile(
  feature: string,
  scenarios: Scenario[],
  sourcesFor: (scenario: Scenario) => SourceRef[] = () => [],
  statusFor?: (scenario: Scenario) => string,
): string {
  const body = scenarios
    .map((scenario) => {
      const lines = scenarioToGherkin(feature, scenario, "zh", sourcesFor(scenario)).split("\n");
      // Drop the per-scenario header (comments, file tags, Feature line); keep the blank line, scenario tags, and steps.
      const kept = lines.slice(lines.indexOf(`Feature: ${feature}`) + 1);
      return (statusFor ? [kept[0]!, `  # 狀態：${statusFor(scenario)}`, ...kept.slice(1)] : kept).join("\n");
    })
    .join("\n\n");
  const sentences = [...new Set(scenarios.flatMap((scenario) => scenario.sentenceIds))];
  const sources = [...new Map(scenarios.flatMap(sourcesFor).map((source) => [source.id, source])).values()];
  return [
    `# 來源句子：${sentences.join("、")}`,
    ...sourceComment(sources),
    traceTags(sentences, sources),
    `Feature: ${feature}`,
    "",
    body.trim(),
    "",
  ].join("\n");
}

/** Listing 12.5 shape, filled from the concrete example rather than a second source of truth. */
export function junitSketch(scenario: Scenario): string | null {
  const value = scenario.concrete;
  if (!value) return null;
  const method = `calculateContractFor${value.car.replace(/[^A-Za-z0-9]/g, "")}`;
  return [
    `@Test`,
    `void ${method}() {`,
    `  // ${scenario.sentenceIds.join(", ")}`,
    `  var contract = new Contract(`,
    `    Car.of("${value.car}"),`,
    `    Amount.of(${value.price}, Currency.${value.currency}));`,
    `  contract.calculateInstallmentFor(Term.of(${value.termMonths}), Interest.of(${value.interestPercent}));`,
    `  assertThat(contract.installment())`,
    `    .isEqualTo(Amount.of(${value.installment.toFixed(2)}, Currency.${value.currency}));`,
    `}`,
  ].join("\n");
}

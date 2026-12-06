import type { Scenario } from "@/features/scenarios/domain/model";

function steps(keyword: "Given" | "When" | "Then", lines: string[], first: "Given" | "When" | "Then"): string[] {
  return lines.map((line, index) => `    ${index === 0 ? first : "And"} ${line}`);
}

/** Read-only trace tags. People cannot rename or remove them. */
export function traceTags(sentenceIds: string[]): string {
  return sentenceIds.map((id) => `@${id}`).join(" ");
}

/** Gherkin sits behind the plain-language case. Each scenario names its sentences. */
export function scenarioToGherkin(feature: string, scenario: Scenario, language: "zh" | "en"): string {
  const title = language === "zh" ? scenario.title : scenario.titleEn;
  const given = language === "zh" ? scenario.given : scenario.givenEn ?? scenario.given;
  const when = language === "zh" ? scenario.when : scenario.whenEn ?? scenario.when;
  const then = language === "zh" ? scenario.then : scenario.thenEn ?? scenario.then;
  const tags = traceTags(scenario.sentenceIds);
  const lines = [
    `# 來源句子：${scenario.sentenceIds.join("、") || "（無）"}`,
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

export function featureFile(feature: string, scenarios: Scenario[]): string {
  const body = scenarios
    .map((scenario) => scenarioToGherkin(feature, scenario, "zh").split("\n").slice(3).join("\n"))
    .join("\n\n");
  const sources = [...new Set(scenarios.flatMap((scenario) => scenario.sentenceIds))];
  return [`# 來源句子：${sources.join("、")}`, traceTags(sources), `Feature: ${feature}`, "", body.trim(), ""].join("\n");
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

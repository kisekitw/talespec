import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

/**
 * Proves the dependency rules in eslint.config.mjs actually fire, so a
 * config typo cannot silently turn the architecture check off.
 */
const eslint = new ESLint({ cwd: __dirname });
const RULES = new Set([
  "@typescript-eslint/no-restricted-imports",
  "no-restricted-syntax",
  "@eslint-community/eslint-comments/no-unlimited-disable",
]);

async function violations(filePath: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((message) => message.ruleId && RULES.has(message.ruleId));
}

const use = (spec: string, type = false) =>
  `import ${type ? "type " : ""}{ x } from "${spec}";\nexport const y = ${type ? "null as unknown as x" : "x"};\n`;
const load = (spec: string) => `export async function y() {\n  return import("${spec}");\n}\n`;

describe("dependency direction", () => {
  it.each([
    ["lib/domain/sample.ts", "react"],
    ["lib/domain/sample.ts", "next/server"],
    ["lib/domain/sample.ts", "ai"],
    ["lib/domain/sample.ts", "node:fs"],
    ["lib/domain/sample.ts", "crypto"],
    ["lib/domain/sample.ts", "http"],
    ["lib/domain/sample.ts", "@/components/Chrome"],
    ["lib/domain/sample.ts", "@/lib/ai/provider"],
    ["lib/domain/sample.ts", "@/lib/facilitation/guide"],
    ["lib/facilitation/sample.ts", "@/lib/ai/skill-catalog"],
    ["lib/facilitation/sample.ts", "@ai-sdk/openai"],
    ["lib/diagram/sample.ts", "@/app/layout"],
    ["lib/voice/sample.ts", "react"],
    ["lib/ai/sample.ts", "@/components/Chrome"],
    ["components/Sample.tsx", "@/lib/ai/provider"],
    ["components/Sample.tsx", "node:fs"],
  ])("%s may not import %s", async (file, spec) => {
    expect(await violations(file, use(spec))).toHaveLength(1);
  });

  it.each([
    ["lib/domain/sample.ts", "../ai/provider"],
    ["lib/domain/sample.ts", "../facilitation/guide"],
    ["lib/domain/sample.ts", "./../ai/provider"],
    ["lib/facilitation/sample.ts", "../ai/provider"],
    ["lib/ai/sample.ts", "../../components/Chrome"],
    ["components/screens/Sample.tsx", "../../lib/ai/provider"],
  ])("%s may not reach across folders with %s", async (file, spec) => {
    expect(await violations(file, use(spec))).not.toHaveLength(0);
  });

  it.each([
    ["lib/domain/sample.ts", "@/lib/domain/types"],
    ["lib/facilitation/sample.ts", "@/lib/ai/provider"],
    ["components/Sample.tsx", "@/lib/ai/provider"],
    ["components/Sample.tsx", "ai"],
  ])("%s may not dynamically import %s", async (file, spec) => {
    expect(await violations(file, load(spec))).not.toHaveLength(0);
  });

  it.each([
    ["lib/facilitation/sample.ts", "@/lib/domain/types"],
    ["lib/ai/sample.ts", "@/lib/facilitation/skills"],
    ["lib/ai/sample.ts", "node:fs"],
    ["app/api/sample/route.ts", "@/lib/ai/provider"],
    ["components/Sample.tsx", "@/lib/domain/types"],
    ["lib/domain/sample.test.ts", "@/lib/facilitation/guide"],
    ["lib/domain/sample.ts", "./types"],
    ["lib/domain/sample.ts", "@/lib/domain/path"],
    ["lib/facilitation/sample.ts", "yaml"],
  ])("%s may import %s", async (file, spec) => {
    expect(await violations(file, use(spec))).toHaveLength(0);
  });

  it("lets components import types, not values, from lib/ai", async () => {
    expect(await violations("components/Sample.tsx", use("@/lib/ai/facilitator", true))).toHaveLength(0);
  });

  it("rejects a dynamic import whose path is computed", async () => {
    const code = "export async function y(m: string) {\n  return import(`@/lib/ai/${m}`);\n}\n";
    expect(await violations("components/Sample.tsx", code)).not.toHaveLength(0);
  });

  it("rejects a blanket eslint-disable that would hide a violation", async () => {
    const code = `// eslint-disable-next-line\n${use("@/lib/ai/provider")}`;
    expect(await violations("lib/domain/sample.ts", code)).not.toHaveLength(0);
  });

  it("lets components lazy-load other UI", async () => {
    expect(await violations("components/Sample.tsx", load("@/components/Chrome"))).toHaveLength(0);
  });
});

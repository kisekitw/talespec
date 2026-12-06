import { existsSync, readdirSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { ESLint } from "eslint";
import { afterAll, describe, expect, it } from "vitest";

/**
 * Proves the architecture rules in eslint.config.mjs actually fire, so a
 * config typo cannot silently turn the check off, and that the folders follow
 * the feature-driven layout described in AGENTS.md.
 */
const eslint = new ESLint({ cwd: __dirname });
// no-cycle needs real files on disk; it is exercised separately below.
const snippets = new ESLint({ cwd: __dirname, overrideConfig: { rules: { "import/no-cycle": "off" } } });
const RULES = new Set([
  "@typescript-eslint/no-restricted-imports",
  "@typescript-eslint/no-require-imports",
  "no-restricted-syntax",
  "no-restricted-globals",
  "no-restricted-properties",
  "@eslint-community/eslint-comments/no-unlimited-disable",
  "@eslint-community/eslint-comments/no-restricted-disable",
]);

async function violations(filePath: string, code: string) {
  const [result] = await snippets.lintText(code, { filePath });
  return result.messages.filter((message) => message.ruleId && RULES.has(message.ruleId));
}

const use = (spec: string, type = false) =>
  `import ${type ? "type " : ""}{ x } from "${spec}";\nexport const y = ${type ? "null as unknown as x" : "x"};\n`;
const load = (spec: string) => `export async function y() {\n  return import("${spec}");\n}\n`;

const CYCLE_PROBE = "zz-cycle-probe";
const DOMAIN = "features/story-map/domain/sample.ts";
const APPLICATION = "features/story-map/application/sample.ts";
const INFRASTRUCTURE = "features/story-map/infrastructure/sample.ts";
const UI = "features/story-map/ui/Sample.tsx";
const KERNEL = "shared/kernel/sample.ts";
const SHARED_UI = "shared/ui/Sample.tsx";
const SHARED_INFRA = "shared/infrastructure/sample.ts";

describe("layer rules", () => {
  it.each([
    [DOMAIN, "react"],
    [DOMAIN, "next/server"],
    [DOMAIN, "ai"],
    [DOMAIN, "@ai-sdk/openai"],
    [DOMAIN, "node:fs"],
    [DOMAIN, "crypto"],
    [DOMAIN, "lucide-react"],
    [DOMAIN, "@radix-ui/react-slot"],
    [DOMAIN, "clsx"],
    [APPLICATION, "lucide-react"],
    [DOMAIN, "@/app/providers"],
    [DOMAIN, "@/features/workshop/application/workshop-store"],
    [DOMAIN, "@/features/facilitation/infrastructure/skill-catalog"],
    [DOMAIN, "@/features/domain-story/ui/Pictogram"],
    [DOMAIN, "@/shared/ui/button"],
    [DOMAIN, "@/shared/infrastructure/ai-provider"],
    [APPLICATION, "react"],
    [APPLICATION, "ai"],
    [APPLICATION, "node:fs/promises"],
    [APPLICATION, "@/features/facilitation/infrastructure/skill-catalog"],
    [APPLICATION, "@/features/workshop/ui/workshop-context"],
    [APPLICATION, "@/shared/infrastructure/ai-provider"],
    [INFRASTRUCTURE, "react"],
    [INFRASTRUCTURE, "@/features/workshop/ui/workshop-context"],
    [INFRASTRUCTURE, "@/shared/ui/button"],
    [INFRASTRUCTURE, "@/app/providers"],
    [UI, "@/features/facilitation/infrastructure/http-facilitator-gateway"],
    [UI, "@/shared/infrastructure/ai-provider"],
    [UI, "ai"],
    [UI, "node:fs"],
    [UI, "@/app/providers"],
    [KERNEL, "@/features/workshop/domain/workshop"],
    [KERNEL, "react"],
    [SHARED_UI, "@/features/workshop/ui/Chrome"],
    [SHARED_INFRA, "@/features/facilitation/domain/skill"],
  ])("%s may not import %s", async (file, spec) => {
    expect(await violations(file, use(spec))).toHaveLength(1);
  });

  it.each([
    [DOMAIN, "@/features/domain-story/domain/model"],
    [DOMAIN, "@/shared/kernel/decision-tag"],
    [DOMAIN, "zod"],
    [DOMAIN, "yaml"],
    [DOMAIN, "./model"],
    [APPLICATION, "@/features/facilitation/domain/phase"],
    [APPLICATION, "@/features/facilitation/application/facilitator-turn"],
    [INFRASTRUCTURE, "ai"],
    [INFRASTRUCTURE, "node:fs/promises"],
    [INFRASTRUCTURE, "@/features/facilitation/application/facilitator-turn"],
    [UI, "react"],
    [UI, "next/link"],
    [UI, "@/features/workshop/ui/workshop-context"],
    [UI, "@/features/facilitation/application/demo-host"],
    [UI, "@/shared/ui/button"],
    ["app/api/sample/route.ts", "@/features/facilitation/infrastructure/skill-catalog"],
    ["app/providers.tsx", "@/features/workshop/infrastructure/browser-workshop-store"],
    ["features/story-map/domain/sample.test.ts", "@/features/workshop/application/workshop-store"],
  ])("%s may import %s", async (file, spec) => {
    expect(await violations(file, use(spec))).toHaveLength(0);
  });

  it("lets the UI import types, not values, from infrastructure", async () => {
    expect(await violations(UI, use("@/features/facilitation/infrastructure/model-facilitator", true))).toHaveLength(0);
  });
});

describe("escape hatches are closed", () => {
  it.each([
    [DOMAIN, "../application/sample"],
    [DOMAIN, "./../ui/Sample"],
    [APPLICATION, "../infrastructure/sample"],
    [UI, "../../facilitation/infrastructure/http-facilitator-gateway"],
    [KERNEL, "../../features/workshop/domain/workshop"],
  ])("%s may not reach across folders with %s", async (file, spec) => {
    expect(await violations(file, use(spec))).not.toHaveLength(0);
  });

  it.each([
    [DOMAIN, "@/features/domain-story/domain/model"],
    [APPLICATION, "@/features/facilitation/domain/phase"],
    [UI, "@/features/facilitation/infrastructure/http-facilitator-gateway"],
    [UI, "ai"],
  ])("%s may not dynamically import %s", async (file, spec) => {
    expect(await violations(file, load(spec))).not.toHaveLength(0);
  });

  it("rejects a computed dynamic import in the UI", async () => {
    const code = "export async function y(m: string) {\n  return import(`@/features/${m}`);\n}\n";
    expect(await violations(UI, code)).not.toHaveLength(0);
  });

  it("lets the UI lazy-load other UI", async () => {
    expect(await violations(UI, load("@/features/workshop/ui/Chrome"))).toHaveLength(0);
  });

  it("rejects a blanket eslint-disable that would hide a violation", async () => {
    const code = `// eslint-disable-next-line\n${use("@/app/providers")}`;
    expect(await violations(DOMAIN, code)).not.toHaveLength(0);
  });

  it.each([
    "@typescript-eslint/no-restricted-imports",
    "no-restricted-globals",
    "import/no-cycle",
  ])("rejects a named eslint-disable of %s", async (rule) => {
    const code = `// eslint-disable-next-line ${rule}\n${use("react")}`;
    expect(await violations(DOMAIN, code)).not.toHaveLength(0);
  });

  it("rejects require() as a way around the import rules", async () => {
    expect(await violations(DOMAIN, 'export const y = require("react");\n')).not.toHaveLength(0);
  });
});

describe("only layer folders are importable", () => {
  it.each([
    [DOMAIN, "@/features/workshop"],
    [DOMAIN, "@/features/workshop/"],
    [UI, "@/features/workshop/index"],
    [UI, "@/features/workshop/lib/helpers"],
    [APPLICATION, "@/shared"],
    [UI, "@/shared/utils/format"],
    ["app/api/sample/route.ts", "@/features/facilitation"],
    ["app/providers.tsx", "@/shared/index"],
    [DOMAIN, "@/node_modules/ai"],
    [UI, "@/node_modules/@ai-sdk/openai"],
    [DOMAIN, "@/e2e/support/workshop"],
    [APPLICATION, "@/scripts/capture.mjs"],
  ])("%s may not import %s", async (file, spec) => {
    expect(await violations(file, use(spec))).not.toHaveLength(0);
  });
});

describe("network, storage, and runtime stay behind ports", () => {
  it.each([
    [DOMAIN, 'export const y = () => fetch("/api/x");\n'],
    [DOMAIN, 'export const y = () => localStorage.getItem("k");\n'],
    [DOMAIN, "export const y = () => process.env.AI_MODEL;\n"],
    [DOMAIN, 'export const y = () => window.fetch("/api/x");\n'],
    [APPLICATION, 'export const y = () => globalThis.localStorage.getItem("k");\n'],
    [APPLICATION, "export const y = () => navigator.language;\n"],
    [UI, 'export const y = () => fetch("/api/x");\n'],
    [UI, 'export const y = () => window.localStorage.setItem("k", "v");\n'],
    [UI, 'export const y = () => sessionStorage.clear();\n'],
  ])("%s rejects %s", async (file, code) => {
    expect(await violations(file, code)).not.toHaveLength(0);
  });

  it("lets the UI use the page and device inputs", async () => {
    const code = "export const y = () => {\n  window.scrollTo(0, 0);\n  return navigator.mediaDevices;\n};\n";
    expect(await violations(UI, code)).toHaveLength(0);
  });
});

describe("import cycles", () => {
  const probe = path.join(__dirname, "features", CYCLE_PROBE, "domain");
  afterAll(() => rm(path.dirname(probe), { recursive: true, force: true }));

  it("are rejected", async () => {
    await mkdir(probe, { recursive: true });
    await writeFile(path.join(probe, "a.ts"), 'import { b } from "@/features/zz-cycle-probe/domain/b";\nexport const a = () => b;\n');
    await writeFile(path.join(probe, "b.ts"), 'import { a } from "@/features/zz-cycle-probe/domain/a";\nexport const b = () => a;\n');
    const [result] = await eslint.lintFiles([path.join(probe, "a.ts")]);
    expect(result.messages.map((message) => message.ruleId)).toContain("import/no-cycle");
  });
});

describe("folder layout", () => {
  const dirs = (dir: string) =>
    readdirSync(path.join(__dirname, dir), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

  it("keeps product code in app, features, and shared only", () => {
    expect(existsSync(path.join(__dirname, "lib"))).toBe(false);
    expect(existsSync(path.join(__dirname, "components"))).toBe(false);
  });

  it("gives every feature only the four layers", () => {
    const layers = new Set(["domain", "application", "infrastructure", "ui"]);
    for (const feature of dirs("features").filter((name) => name !== CYCLE_PROBE)) {
      for (const sub of dirs(`features/${feature}`)) {
        expect(layers.has(sub), `features/${feature}/${sub}`).toBe(true);
      }
    }
  });

  it("gives shared only kernel, ui, and infrastructure", () => {
    expect(dirs("shared").sort()).toEqual(["infrastructure", "kernel", "ui"]);
  });

  const files = (dir: string) =>
    readdirSync(path.join(__dirname, dir), { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name);
  const walk = (dir: string): string[] =>
    readdirSync(path.join(__dirname, dir), { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`],
    );

  it("keeps no files at a feature root or the shared root, so there are no barrels", () => {
    expect(files("shared")).toEqual([]);
    for (const feature of dirs("features").filter((name) => name !== CYCLE_PROBE)) {
      expect(files(`features/${feature}`), `features/${feature}`).toEqual([]);
    }
  });

  it("keeps JSX out of domain, application, and infrastructure", () => {
    const tsx = walk("features").filter((file) => /\/(domain|application|infrastructure)\/.*\.tsx$/.test(file));
    expect(tsx).toEqual([]);
  });
});

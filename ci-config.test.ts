import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const root = process.cwd();
const workflow = parse(readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8")) as {
  jobs: Record<string, { container?: { image?: string }; steps: { run?: string }[] }>;
};
const installed = (JSON.parse(readFileSync(path.join(root, "node_modules/@playwright/test/package.json"), "utf8")) as { version: string })
  .version;

describe("CI workflow", () => {
  it("runs e2e in the Playwright image that matches the installed Playwright", () => {
    const image = workflow.jobs.e2e?.container?.image ?? "";
    expect(image).toMatch(/^mcr\.microsoft\.com\/playwright:v\d+\.\d+\.\d+-\w+$/);
    expect(image).toContain(`:v${installed}-`);
  });

  it("does not install browsers on the runner, which breaks when ubuntu-latest moves", () => {
    const runs = workflow.jobs.e2e?.steps.map((step) => step.run ?? "") ?? [];
    expect(runs.some((run) => /playwright install/.test(run))).toBe(false);
  });
});

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const root = process.cwd();
type Workflow = { jobs: Record<string, { container?: { image?: string }; steps: { run?: string; uses?: string }[] }> };
const read = (name: string) => parse(readFileSync(path.join(root, ".github/workflows", name), "utf8")) as Workflow;
const workflow = read("ci.yml");
const pages = read("pages.yml");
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

  it("builds the Pages site in the same Playwright image, smoke-tests it, and publishes only the static export", () => {
    expect(pages.jobs.build?.container?.image).toBe(workflow.jobs.e2e?.container?.image);
    const steps = pages.jobs.build?.steps ?? [];
    const order = (match: (step: { run?: string; uses?: string }) => boolean) => steps.findIndex(match);
    const dropApi = order((step) => step.run === "rm -rf app/api");
    const build = order((step) => step.run === "npm run build");
    const smoke = order((step) => step.run === "node scripts/smoke-static.mjs");
    const upload = order((step) => step.uses?.startsWith("actions/upload-pages-artifact") ?? false);
    expect(dropApi).toBeGreaterThan(-1);
    expect([dropApi, build, smoke, upload]).toEqual([...[dropApi, build, smoke, upload]].sort((a, b) => a - b));
    expect(new Set([dropApi, build, smoke, upload]).size).toBe(4);
  });
});

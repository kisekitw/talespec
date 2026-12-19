import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { downloadExport } from "./support/workshop";

test.describe("artifacts", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/w/metropolis/artifacts");
    await expect(page.getByTestId("artifacts-screen")).toBeVisible();
  });

  test("lists every artifact and previews it", async ({ page }) => {
    await expect(page.getByTestId("artifact-file")).toHaveCount(7);
    await expect(page.getByTestId("artifact-preview")).toContainText("工作坊成果摘要");
    await page.getByTestId("artifact-file").filter({ hasText: "通用語言" }).click();
    await expect(page.getByTestId("artifact-file").filter({ hasText: "通用語言" })).toHaveAttribute("aria-current", "true");
    await expect(page.getByTestId("artifact-preview")).toContainText("| 詞 | 英文 | 類型 |");
  });

  test("the zip includes a planning file with every meeting section", async ({ page }) => {
    const { files } = await downloadExport(page);
    const planning = files["planning.md"];
    expect(planning).toBeTruthy();
    for (const heading of ["## 用例（UC）", "## 驗收條件（AC）", "## 測試案例（TC）", "## 功能需求（FR）", "## 非功能需求（NFR）", "## 不在範圍內", "### 系統不做", "### 本版不做", "### 範圍註記"]) {
      expect(planning).toContain(heading);
    }
    expect(planning).toContain("尚未記錄");
    expect(planning).toContain("M2-6");
    expect(files["features/metropolis.feature"]).toContain("@M2-6");
  });

  test("one click downloads everything, and every backlog row names its sentences", async ({ page }) => {
    const { files } = await downloadExport(page);
    expect(files["summary.md"]).toContain("工作坊成果摘要");
    const rows = files["backlog.csv"]!.replace(/^﻿/, "").trim().split("\r\n").slice(1);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row).toMatch(/M\d+-\d+ /);
  });

  test("a draft story map is exported as a draft, never as an agreed order", async ({ page }) => {
    await page.goto("/w/metropolis/artifacts");
    await expect(page.getByTestId("open-items")).toContainText("故事地圖還是草案");
    const { files } = await downloadExport(page);
    expect(files["backlog.md"]).toContain("**故事地圖還是草案**");
    expect(files["backlog.md"]).not.toContain("由上到下是建議的實作順序");
    expect(files["summary.md"]).toContain("結果還沒決定");
    expect(files["trace.csv"]).toContain("結果未定");
  });

  test("a single file can be downloaded on its own", async ({ page }) => {
    await page.getByTestId("artifact-file").filter({ hasText: "backlog.csv" }).click();
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "只下載這一份" }).click();
    expect((await pending).suggestedFilename()).toBe("backlog.csv");
  });

  test("things the expert has not decided are listed before export", async ({ page }) => {
    await page.goto("/w/metropolis/examples?story=US-lock");
    await page.getByRole("button", { name: "請主持人提議" }).click();
    await page.goto("/w/metropolis/artifacts");
    await expect(page.getByTestId("open-items")).toBeVisible();
    await expect(page.getByTestId("artifact-preview")).toContainText("主持人暫記");
  });

  test("a linked requirement passage travels into the exported Gherkin, backlog, and trace", async ({ page }) => {
    await page.goto("/w/metropolis/sources");
    await page.getByLabel("上傳需求資料").setInputFiles({
      name: "售票需求.md",
      mimeType: "text/markdown",
      buffer: readFileSync(path.join(__dirname, "fixtures", "cinema-requirements.md")),
    });
    const monthly = page.getByTestId("passage").filter({ has: page.getByTestId("passage-text").filter({ hasText: "把這個位子標成已售" }) });
    await monthly.getByRole("button", { name: "對應這一句" }).click();
    await expect(monthly).toHaveAttribute("data-state", "linked");

    await page.goto("/w/metropolis/artifacts");
    const { files } = await downloadExport(page);
    const label = "售票需求.md › 售票 › 標成已售 · 第 12 行";
    expect(files["features/metropolis.feature"]).toContain(`# 需求來源：${label}`);
    expect(files["features/metropolis.feature"]).toContain("@source:");
    expect(files["backlog.md"]).toContain(label);
    expect(files["trace.csv"]).toContain(label);
  });
});

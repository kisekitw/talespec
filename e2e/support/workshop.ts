import { expect, type Page } from "@playwright/test";

const supporting = new Set(["需求資料", "引導", "重述", "追溯"]);

/** Workshop navigation: primary steps in the header, supporting tools in the side panel. */
export async function openView(page: Page, label: "需求資料" | "引導" | "重述" | "領域故事" | "故事地圖" | "實例對照" | "情境" | "追溯" | "成果") {
  if (supporting.has(label)) {
    const toggle = page.getByRole("button", { name: "輔助工具", exact: true });
    const panel = page.getByRole("navigation", { name: "輔助工具" });
    if (!(await panel.isVisible())) await toggle.click();
    await expect(panel).toBeVisible();
    await panel.getByRole("link", { name: label, exact: true }).click();
    if (!(await panel.isVisible())) await toggle.click();
    await expect(panel.getByRole("link", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
    return;
  }
  await page.getByRole("navigation", { name: "工作區" }).getByRole("link", { name: label, exact: true }).click();
  await expect(page.getByRole("navigation", { name: "工作區" }).getByRole("link", { name: label, exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
}

/** Runs the scripted demo facilitator until the story has `sentences` sentences. */
export async function runDemoFacilitation(page: Page, sentences: number) {
  await page.getByRole("button", { name: "從頭示範引導" }).click();
  const chat = page.getByTestId("chat-log");
  const goal = `第 ${sentences} 句`;
  // Each click answers with the demo's suggested reply; stop as soon as the goal sentence is drawn.
  await expect
    .poll(
      async () => {
        if ((await chat.textContent())?.includes(goal)) return true;
        await page.getByTestId("suggestion").first().click();
        return false;
      },
      { message: `demo facilitation did not reach ${goal}`, intervals: [0], timeout: 15_000 },
    )
    .toBe(true);
}

/** Downloads the one-click export and returns its files, keyed by path inside the archive folder. */
export async function downloadExport(page: Page): Promise<{ fileName: string; files: Record<string, string> }> {
  const { strFromU8, unzipSync } = await import("fflate");
  const { readFile } = await import("node:fs/promises");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "下載全部（.zip）" }).click();
  const download = await pending;
  const bytes = new Uint8Array(await readFile((await download.path())!));
  const entries = unzipSync(bytes);
  const files: Record<string, string> = {};
  for (const [name, data] of Object.entries(entries)) files[name.split("/").slice(1).join("/")] = strFromU8(data);
  return { fileName: download.suggestedFilename(), files };
}

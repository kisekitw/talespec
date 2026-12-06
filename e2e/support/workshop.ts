import { expect, type Page } from "@playwright/test";

/** Sidebar navigation, the way a facilitator moves between screens. */
export async function openView(page: Page, label: "需求資料" | "引導" | "重述" | "故事地圖" | "實例對照" | "情境" | "追溯") {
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

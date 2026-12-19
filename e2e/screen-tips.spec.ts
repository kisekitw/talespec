import { expect, test } from "@playwright/test";
import { runDemoFacilitation } from "./support/workshop";

test.describe("screen tips", () => {
  test("each screen shows one line of guidance that can say more", async ({ page }) => {
    await page.goto("/w/metropolis/examples");
    const tip = page.getByTestId("screen-tip");
    await expect(tip).toHaveText(/一次一則故事，大約 25 分鐘。/);
    await expect(tip).not.toContainText("黃色是故事");
    await tip.getByRole("button", { name: "多說一點" }).click();
    await expect(tip).toContainText("故事卡在上面");
    await tip.getByRole("button", { name: "少說一點" }).click();
    await expect(tip).not.toContainText("故事卡在上面");
  });

  test("a tip put away stays away after a reload, and can be brought back", async ({ page }) => {
    await page.goto("/w/metropolis/trace");
    await page.getByRole("button", { name: "收起提示" }).click();
    await expect(page.getByTestId("screen-tip")).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId("screen-tip-show")).toBeVisible();
    await expect(page.getByTestId("screen-tip")).toHaveCount(0);
    await page.getByRole("button", { name: "顯示提示" }).click();
    await expect(page.getByTestId("screen-tip")).toBeVisible();
  });

  test("putting one tip away leaves the others", async ({ page }) => {
    await page.goto("/w/metropolis/trace");
    await page.getByRole("button", { name: "收起提示" }).click();
    await page.goto("/w/metropolis/scenarios");
    await expect(page.getByTestId("screen-tip")).toBeVisible();
  });

  test("the facilitation tip follows the workshop phase", async ({ page }) => {
    await page.goto("/w/metropolis/facilitate");
    const tip = page.getByTestId("screen-tip");
    const phase = page.getByTestId("phase-indicator");
    // The demo opens on its finished session, in the story-map phase.
    await expect(tip).toHaveText(/一次一題/);
    await page.getByRole("button", { name: "從頭示範引導" }).click();
    await expect(tip).toHaveText(/先約好範圍/);
    await runDemoFacilitation(page, 2);
    await expect(phase.locator("[aria-current='step']")).toContainText("主要情境");
    await expect(tip).toHaveText(/請領域專家用自己的話/);
  });

  test("every workshop screen has a tip", async ({ page }) => {
    for (const view of ["story", "sources", "facilitate", "replay", "map", "examples", "scenarios", "trace", "artifacts"]) {
      await page.goto(`/w/metropolis/${view}`);
      await expect(page.getByTestId("screen-tip"), view).toHaveCount(1);
    }
  });
});

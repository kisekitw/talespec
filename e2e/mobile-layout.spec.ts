import { expect, test, type Page } from "@playwright/test";

const views = [
  ["story", "領域故事"],
  ["sources", "需求資料"],
  ["facilitate", "引導"],
  ["replay", "重述"],
  ["map", "故事地圖"],
  ["examples", "實例對照"],
  ["scenarios", "情境"],
  ["trace", "追溯"],
  ["artifacts", "成果"],
] as const;

async function pageOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test("a phone keeps the five steps in the header and every screen within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "工作區" })).toBeVisible();

  const nav = page.getByRole("navigation", { name: "工作區" });
  const tools = page.getByRole("button", { name: "輔助工具", exact: true });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link", { name: "領域故事", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "故事地圖", exact: true })).toBeVisible();
  await expect(tools).toBeVisible();
  await expect(tools).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("navigation", { name: "輔助工具" })).toBeHidden();
  expect(await pageOverflow(page)).toBeLessThanOrEqual(0);

  const card = page.getByRole("article").filter({ hasText: "大都會電影院" });
  const cardBox = await card.boundingBox();
  expect(cardBox?.x ?? 999).toBeLessThan(48);
  expect(cardBox?.width ?? 0).toBeGreaterThan(280);

  await tools.click();
  await expect(tools).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("navigation", { name: "輔助工具" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "輔助工具" }).getByRole("link", { name: "重述", exact: true })).toBeVisible();
  expect(await pageOverflow(page)).toBeLessThanOrEqual(0);

  await nav.getByRole("link", { name: "故事地圖", exact: true }).click();
  await expect(page).toHaveURL(/\/w\/metropolis\/map$/);
  await expect(page.getByTestId("map-screen")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "輔助工具" })).toBeHidden();
  expect(await pageOverflow(page)).toBeLessThanOrEqual(0);

  for (const [view, name] of views) {
    await test.step(name, async () => {
      await page.goto(`/w/metropolis/${view}`);
      await expect(page.getByRole("navigation", { name: "工作區" })).toBeVisible();
      await expect(page.getByRole("button", { name: "輔助工具", exact: true })).toBeVisible();
      expect(await pageOverflow(page), name).toBeLessThanOrEqual(0);
      if (view === "story") {
        await expect(page.getByTestId("pictogram")).toHaveAttribute("data-view", "cards");
        await expect(page.getByTestId("step-cards")).toBeVisible();
      }
      if (view === "examples") {
        const badges = page.getByTestId("rule-card").getByText(/個例子/);
        await expect(badges.first()).toBeVisible();
        for (const badge of await badges.all()) {
          const box = await badge.boundingBox();
          expect(box, "example count badge").not.toBeNull();
          expect(box!.x).toBeGreaterThanOrEqual(0);
          expect(box!.x + box!.width).toBeLessThanOrEqual(390);
        }
      }
    });
  }
});

test("desktop keeps the five steps visible and the tool panel closed", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "工作區" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "工作區" })).toBeVisible();
  await expect(page.getByRole("button", { name: "輔助工具", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "輔助工具" })).toBeHidden();
  await page.getByRole("button", { name: "輔助工具", exact: true }).click();
  const panel = await page.locator("#support-panel").boundingBox();
  expect(panel?.width).toBe(288);
});

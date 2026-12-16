import { expect, test, type Page } from "@playwright/test";

const views = [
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

test("a phone collapses the sidebar and keeps every screen within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "工作區" })).toBeVisible();

  const nav = page.getByRole("navigation", { name: "工作區" });
  const menu = page.getByRole("button", { name: "選單", exact: true });
  await expect(nav).toBeHidden();
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute("aria-expanded", "false");

  const label = page.locator("label[for='workspace']");
  await expect(label).toBeVisible();
  const labelBox = await label.boundingBox();
  expect(labelBox?.width ?? 0).toBeGreaterThan(24);
  expect(labelBox?.height ?? 99).toBeLessThanOrEqual(20);

  const talespec = page.getByRole("navigation", { name: "麵包屑" }).getByRole("link", { name: "Talespec" });
  const talespecBox = await talespec.boundingBox();
  expect(talespecBox).not.toBeNull();
  const overlaps = Boolean(
    labelBox &&
      talespecBox &&
      labelBox.x < talespecBox.x + talespecBox.width &&
      labelBox.x + labelBox.width > talespecBox.x &&
      labelBox.y < talespecBox.y + talespecBox.height &&
      labelBox.y + labelBox.height > talespecBox.y,
  );
  expect(overlaps).toBe(false);
  expect(await pageOverflow(page)).toBeLessThanOrEqual(0);

  const card = page.getByRole("article").filter({ hasText: "阿爾卑斯租車" });
  const cardBox = await card.boundingBox();
  expect(cardBox?.x ?? 999).toBeLessThan(48);
  expect(cardBox?.width ?? 0).toBeGreaterThan(280);
  const badge = card.getByText("Alphorn Auto Leasing", { exact: true });
  const badgeBox = await badge.boundingBox();
  expect(badgeBox?.height ?? 99).toBeLessThanOrEqual(28);

  await menu.click();
  await expect(nav).toBeVisible();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: "故事地圖", exact: true })).toBeVisible();
  expect(await pageOverflow(page)).toBeLessThanOrEqual(0);

  await nav.getByRole("link", { name: "故事地圖", exact: true }).click();
  await expect(page).toHaveURL(/\/w\/metropolis\/map$/);
  await expect(page.getByTestId("map-screen")).toBeVisible();
  await expect(nav).toBeHidden();
  expect(await pageOverflow(page)).toBeLessThanOrEqual(0);

  for (const [view, name] of views) {
    await test.step(name, async () => {
      await page.goto(`/w/alphorn/${view}`);
      await expect(page.getByRole("button", { name: "選單", exact: true })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "工作區" })).toBeHidden();
      expect(await pageOverflow(page), name).toBeLessThanOrEqual(0);
    });
  }
});

test("desktop keeps the sidebar open", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "工作區" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "工作區" })).toBeVisible();
  await expect(page.getByRole("button", { name: "選單", exact: true })).toBeHidden();
  const aside = await page.locator("aside").boundingBox();
  expect(aside?.x).toBe(0);
  expect(aside?.width).toBe(240);
});

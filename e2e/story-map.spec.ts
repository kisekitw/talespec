import { expect, test } from "@playwright/test";

test.describe("story map", () => {
  test("lays the backbone left to right with three release lines", async ({ page }) => {
    await page.goto("/w/metropolis/map");
    const map = page.getByTestId("map-screen");
    await expect(map).toContainText("步行骨架");
    await expect(map).toContainText("第二次釋出");
    await expect(map).toContainText("第三次釋出");
    await expect(map.getByTestId("screen-tip")).not.toContainText("這不是甘特圖");
    await map.getByRole("button", { name: "多說一點" }).click();
    await expect(map.getByTestId("screen-tip")).toContainText("這不是甘特圖");
  });

  test("an old alphorn URL falls back to the cinema workshop", async ({ page }) => {
    await page.goto("/w/alphorn/map");
    await expect(page).toHaveURL(/\/w\/metropolis\/map$/);
    await expect(page.getByTestId("map-screen")).toContainText("去看電影");
  });

  test("a map built from the story is marked as a draft", async ({ page }) => {
    await page.goto("/w/metropolis/map");
    const map = page.getByTestId("map-screen");
    await expect(map).toContainText("草案");
    await expect(map).toContainText("去看電影");
  });
});

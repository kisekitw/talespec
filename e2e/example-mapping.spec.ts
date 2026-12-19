import { expect, test, type Page } from "@playwright/test";

const rules = (page: Page) => page.getByTestId("rule-card");
const ruleHeader = (page: Page, index: number) => rules(page).nth(index).locator("button[aria-expanded]");

test.describe("example mapping", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/w/metropolis/examples?story=US-lock");
    await expect(page.getByTestId("example-board")).toBeVisible();
  });

  test("rules start collapsed with their example count, and open to show the examples", async ({ page }) => {
    await expect(rules(page)).toHaveCount(2);
    await expect(rules(page).first()).toHaveAttribute("data-state", "closed");
    await expect(rules(page).first()).toContainText("個例子");
    await expect(rules(page).getByTestId("rule-number")).toHaveText(["規則 1", "規則 2"]);
    await expect(page.getByLabel("例子標題")).toHaveCount(0);

    await ruleHeader(page, 0).click();
    await expect(ruleHeader(page, 0)).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByLabel("例子標題").first()).toHaveValue(/想買 3 張/);
    await expect(page.getByLabel("例子內容").first()).toHaveValue(/只剩 2 個位子/);
  });

  test("all rules can be opened and closed at once", async ({ page }) => {
    await page.getByRole("button", { name: "全部展開" }).click();
    await expect(page.locator("[data-testid='rule-card'][data-state='open']")).toHaveCount(2);
    await page.getByRole("button", { name: "全部收起" }).click();
    await expect(page.locator("[data-testid='rule-card'][data-state='open']")).toHaveCount(0);
  });

  test("a new rule opens ready to type, and adding it can be undone", async ({ page }) => {
    await expect(rules(page)).toHaveCount(2);
    await page.getByRole("button", { name: "新增規則" }).click();
    await expect(rules(page)).toHaveCount(3);
    const fresh = page.getByRole("textbox", { name: "規則", exact: true });
    await expect(fresh).toHaveValue("新規則");
    await expect(fresh).toBeFocused();
    await page.getByRole("button", { name: "復原" }).click();
    await expect(rules(page)).toHaveCount(2);
  });

  test("ten rules fit on one screen, and the facilitator proposes a split", async ({ page }) => {
    await expect(page.getByTestId("split-proposal")).toHaveCount(0);
    for (let added = 0; added < 8; added += 1) await page.getByRole("button", { name: "新增規則" }).click();
    await expect(rules(page)).toHaveCount(10);

    const proposal = page.getByTestId("split-proposal");
    await expect(proposal).toContainText("有 10 條規則，要不要拆成 4 則：規則 1–3、規則 4–6、規則 7–8、規則 9–10？");

    await page.getByRole("button", { name: "全部收起" }).click();
    await expect(page.getByRole("textbox", { name: "故事卡" })).toBeInViewport({ ratio: 1 });
    await expect(rules(page).first()).toBeInViewport({ ratio: 1 });
    await expect(rules(page).last()).toBeInViewport({ ratio: 1 });
    await expect(rules(page).last().getByTestId("rule-number")).toHaveText("規則 10");

    await proposal.getByRole("button", { name: "記成問題" }).click();
    await expect(proposal).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "問題" }).last()).toHaveValue(/要不要拆成 4 則/);

    // The answer is kept with the board: no second proposal, no duplicate card after a reload.
    await page.reload();
    await expect(rules(page)).toHaveCount(10);
    await expect(page.getByTestId("split-proposal")).toHaveCount(0);
    const texts = await page.getByRole("textbox", { name: "問題" }).evaluateAll((nodes) => nodes.map((node) => (node as HTMLTextAreaElement).value));
    expect(texts.filter((text) => text.includes("要不要拆成"))).toHaveLength(1);
  });

  test("setting the split aside is remembered until the board grows", async ({ page }) => {
    for (let added = 0; added < 4; added += 1) await page.getByRole("button", { name: "新增規則" }).click();
    await expect(page.getByTestId("split-proposal")).toContainText("有 6 條規則");
    await page.getByRole("button", { name: "先不拆" }).click();
    await expect(page.getByTestId("split-proposal")).toHaveCount(0);

    await page.reload();
    await expect(rules(page)).toHaveCount(6);
    await expect(page.getByTestId("split-proposal")).toHaveCount(0);

    await page.getByRole("button", { name: "新增規則" }).click();
    await expect(page.getByTestId("split-proposal")).toContainText("有 7 條規則");
  });

  test("adding a rule keeps the rules already open", async ({ page }) => {
    await ruleHeader(page, 0).click();
    await page.getByRole("button", { name: "新增規則" }).click();
    await expect(page.locator("[data-testid='rule-card'][data-state='open']")).toHaveCount(2);
  });

  test("an example dragged onto a collapsed rule moves under it", async ({ page }) => {
    await ruleHeader(page, 0).click();
    await expect(page.getByLabel("例子標題").first()).toBeVisible();
    const before = await rules(page).nth(1).innerText();
    const count = Number(/(\d+) 個例子/.exec(before)?.[1]);
    await page.getByLabel("例子標題").first().dragTo(ruleHeader(page, 1));
    await expect(rules(page).nth(1)).toContainText(`${count + 1} 個例子`);
    await page.getByRole("button", { name: "復原" }).click();
    await expect(rules(page).nth(1)).toContainText(`${count} 個例子`);
  });

  test("a host-proposed rule stays open for a decision and gets a number only when accepted", async ({ page }) => {
    await expect(rules(page)).toHaveCount(2);
    await page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem("talespec-v2")!);
      const board = saved.find((workshop: { id: string }) => workshop.id === "metropolis").exampleMaps.find(
        (map: { userStoryId: string }) => map.userStoryId === "US-lock",
      );
      board.rules.splice(1, 0, { id: "host-rule", text: "主持人提的規則", proposed: true });
      localStorage.setItem("talespec-v2", JSON.stringify(saved));
    });
    await page.reload();
    const host = page.getByRole("region", { name: "主持人提議的規則" });
    await expect(host).toHaveAttribute("data-state", "open");
    await expect(host.locator("[aria-expanded]")).toHaveCount(0);
    await expect(rules(page).getByTestId("rule-number")).toHaveText(["規則 1", "規則 2"]);

    await host.getByRole("button", { name: "採用", exact: true }).click();
    await expect(rules(page).getByTestId("rule-number")).toHaveText(["規則 1", "規則 2", "規則 3"]);
  });

  test("edits survive a reload", async ({ page }) => {
    const story = page.getByRole("textbox", { name: "故事卡" });
    await story.fill("改過的故事卡");
    await expect(story).toHaveValue("改過的故事卡");
    await page.reload();
    await expect(page.getByRole("textbox", { name: "故事卡" })).toHaveValue("改過的故事卡");
  });
});

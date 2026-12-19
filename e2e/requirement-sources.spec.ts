import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

// Fixture files have ASCII names; they are uploaded under the Chinese names a provider would use.
const fixture = (file: string, name: string, mimeType: string) => ({
  name,
  mimeType,
  buffer: readFileSync(path.join(__dirname, "fixtures", file)),
});
const MARKDOWN = fixture("cinema-requirements.md", "售票需求.md", "text/markdown");
const DECK = fixture("rental-deck.pptx", "租車簡報.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation");

async function upload(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.getByLabel("上傳需求資料").setInputFiles(file);
}

// Match on the passage's own text: every passage also lists all sentences in its select.
const passage = (page: Page, text: string) =>
  page.getByTestId("passage").filter({ has: page.getByTestId("passage-text").filter({ hasText: text }) });

test.describe("requirement sources", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/w/metropolis/sources");
    await expect(page.getByTestId("sources-screen")).toBeVisible();
  });

  test("a markdown upload becomes passages that point back to heading and line", async ({ page }) => {
    await upload(page, MARKDOWN);
    const source = page.getByRole("region", { name: "售票需求.md" });
    await expect(source.getByTestId("passage")).toHaveCount(6);
    await expect(source.getByTestId("source-progress")).toHaveText("6 段，已對應 0 段");
    const monthly = passage(page, "把這個位子標成已售");
    await expect(monthly).toContainText("售票需求.md › 售票 › 標成已售 · 第 12 行");
    await expect(monthly).toHaveAttribute("data-state", "open");
    await expect(source).not.toContainText("範例程式");
  });

  test("the facilitator suggests a sentence, and nothing links until the expert accepts", async ({ page }) => {
    await upload(page, MARKDOWN);
    const monthly = passage(page, "把這個位子標成已售");
    await expect(monthly.getByTestId("passage-suggestion")).toBeVisible();
    await expect(monthly.getByLabel("這一段在講哪一句")).toHaveValue("M2-6");
    await expect(monthly).toHaveAttribute("data-state", "open");

    await monthly.getByRole("button", { name: "對應這一句" }).click();
    await expect(monthly).toHaveAttribute("data-state", "linked");
    await expect(monthly.getByTestId("passage-link")).toContainText("把這個位子標成已售");
    await expect(page.getByTestId("source-progress")).toHaveText("6 段，已對應 1 段");

    await monthly.getByRole("button", { name: "取消對應" }).click();
    await expect(monthly).toHaveAttribute("data-state", "open");
  });

  test("an accepted link traces from the Gherkin back to the passage", async ({ page }) => {
    await upload(page, MARKDOWN);
    await passage(page, "把這個位子標成已售").getByRole("button", { name: "對應這一句" }).click();

    await page.goto("/w/metropolis/scenarios?scenario=SC-EX-3of2");
    await expect(page.getByTestId("scenario-sources")).toContainText("售票需求.md › 售票 › 標成已售 · 第 12 行");
    await page.getByRole("button", { name: "打開 Gherkin" }).click();
    await expect(page.getByTestId("gherkin")).toContainText("# 需求來源：售票需求.md › 售票 › 標成已售 · 第 12 行");
    await expect(page.getByTestId("gherkin")).toContainText("@source:");

    await page.getByTestId("scenario-sources").getByRole("link").click();
    await expect(page).toHaveURL(/\/w\/metropolis\/trace\?node=source/);
    const selected = page.locator("[data-testid='trace-node'][aria-pressed='true']");
    await expect(selected).toHaveAttribute("data-kind", "source");
    await expect(selected).toContainText("標成已售 · 第 12 行");
    await expect(page.locator("[data-testid='trace-node'][data-kind='scenario'][data-state='related']").filter({ hasText: "想買 3 張，只剩 2 席" })).toHaveCount(1);

    await selected.getByRole("link", { name: "打開" }).click();
    await expect(page).toHaveURL(/\/w\/metropolis\/sources\?passage=/);
    await expect(page.locator("[data-testid='passage'][aria-current='true']")).toContainText("標成已售");
  });

  test("a slide deck becomes passages labelled by slide, notes, and hidden slides, in presentation order", async ({ page }) => {
    await upload(page, DECK);
    const source = page.getByRole("region", { name: "租車簡報.pptx" });
    await expect(source.getByTestId("passage").first()).toContainText("租車簡報.pptx · 第 1 頁");
    await expect(source.getByTestId("passage").first()).toContainText("報價流程");
    await expect(passage(page, "風險經理針對合約評估風險")).toContainText("第 2 頁");
    await expect(passage(page, "報價要在當天回覆客戶")).toContainText("第 1 頁備註");
    await expect(passage(page, "傳真報價單給客戶")).toContainText("第 3 頁（隱藏頁）");
  });

  test("a slide traces from the Gherkin back to its page", async ({ page }) => {
    await upload(page, DECK);
    const quote = passage(page, "業務員把合約報給客戶");
    await quote.getByLabel("這一段在講哪一句").selectOption("M2-6");
    await quote.getByRole("button", { name: "對應這一句" }).click();
    await expect(quote).toHaveAttribute("data-state", "linked");

    await page.goto("/w/metropolis/scenarios?scenario=SC-EX-3of2");
    await page.getByRole("button", { name: "打開 Gherkin" }).click();
    await expect(page.getByTestId("gherkin")).toContainText("# 需求來源：租車簡報.pptx · 第 1 頁");
    await expect(page.getByTestId("gherkin")).toContainText("@source:");
  });

  test("an unsupported file is refused with a reason", async ({ page }) => {
    await upload(page, { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
    await expect(page.getByTestId("source-error")).toHaveText("目前只收 Markdown（.md）和 PowerPoint（.pptx）。");
    await expect(page.getByTestId("source")).toHaveCount(0);
  });

  test("a broken pptx is refused with a reason", async ({ page }) => {
    await upload(page, { name: "broken.pptx", mimeType: "application/octet-stream", buffer: Buffer.from("not a zip") });
    await expect(page.getByTestId("source-error")).toHaveText("讀不了這份 PowerPoint，可能已經損壞，或不是真的 .pptx。");
  });

  test("the same file cannot be added twice", async ({ page }) => {
    await upload(page, MARKDOWN);
    await expect(page.getByTestId("source")).toHaveCount(1);
    await upload(page, MARKDOWN);
    await expect(page.getByTestId("source-error")).toHaveText("這份資料已經上傳過了。");
    await expect(page.getByTestId("source")).toHaveCount(1);
  });

  test("a very large file keeps its first passages and says so", async ({ page }) => {
    const items = Array.from({ length: 350 }, (_, index) => `- 需求第 ${index + 1} 條`).join("\n");
    await upload(page, { name: "大份需求.md", mimeType: "text/markdown", buffer: Buffer.from(items) });
    await expect(page.getByTestId("source-truncated")).toHaveText("這份檔案有 350 段，只收了前 300 段。後面的內容請拆成另一份檔案上傳。");
    await expect(page.getByTestId("passage")).toHaveCount(300);
  });

  test("keyboard focus stays on the passage after a decision", async ({ page }) => {
    await upload(page, MARKDOWN);
    const monthly = passage(page, "把這個位子標成已售");
    await monthly.getByRole("button", { name: "對應這一句" }).click();
    await expect(monthly).toBeFocused();
    await expect(page.getByRole("group", { name: "售票需求.md › 售票 › 標成已售 · 第 12 行" })).toBeVisible();
  });

  test("decisions survive a reload, and a passage can be set aside and brought back", async ({ page }) => {
    await upload(page, MARKDOWN);
    await passage(page, "把這個位子標成已售").getByRole("button", { name: "對應這一句" }).click();
    const weather = passage(page, "同一席");
    await weather.getByRole("button", { name: "跟故事無關" }).click();
    await expect(weather).toHaveAttribute("data-state", "dismissed");

    await page.reload();
    await expect(passage(page, "把這個位子標成已售")).toHaveAttribute("data-state", "linked");
    await expect(passage(page, "同一席")).toHaveAttribute("data-state", "dismissed");
    await passage(page, "同一席").getByRole("button", { name: "放回來" }).click();
    await expect(passage(page, "同一席")).toHaveAttribute("data-state", "open");
  });

  test("removing a source asks first, then removes its links", async ({ page }) => {
    await upload(page, MARKDOWN);
    await passage(page, "把這個位子標成已售").getByRole("button", { name: "對應這一句" }).click();
    await page.getByRole("button", { name: "移除" }).click();
    await page.getByRole("button", { name: "先不要" }).click();
    await expect(page.getByTestId("source")).toHaveCount(1);
    await page.getByRole("button", { name: "移除" }).click();
    await page.getByRole("button", { name: "確定移除" }).click();
    await expect(page.getByTestId("source")).toHaveCount(0);

    await page.goto("/w/metropolis/scenarios?scenario=SC-EX-3of2");
    await expect(page.getByTestId("scenario-prose")).toBeVisible();
    await expect(page.getByTestId("scenario-sources")).toHaveCount(0);
  });
});

test("a full browser storage keeps the work on screen and warns", async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === "talespec-v2" && value.includes("售票需求.md")) throw new DOMException("quota", "QuotaExceededError");
      return original.call(this, key, value);
    };
  });
  await page.goto("/w/metropolis/sources");
  await upload(page, MARKDOWN);
  await expect(page.getByTestId("unsaved-warning")).toBeVisible();
  await expect(page.getByTestId("source")).toHaveCount(1);
});

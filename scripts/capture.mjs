import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = "http://127.0.0.1:3456";
const out = new URL("../docs/screenshots/", import.meta.url).pathname;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await mkdir(out, { recursive: true });
await page.addInitScript(() => localStorage.clear());

await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.screenshot({ path: `${out}00-home.png` });

await page.goto(`${base}/w/metropolis/facilitate`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "從頭示範引導" }).click();
for (let i = 0; i < 8; i += 1) {
  await page.locator("[data-testid='suggestion']").first().click();
  await page.waitForTimeout(80);
}
await page.getByRole("button", { name: "適合畫面" }).waitFor();
await page.waitForTimeout(400);
const chat = await page.locator("[data-testid='chat-log']").innerText();
if (!chat.includes("第 4 句")) throw new Error(`facilitation did not reach sentence 4:\n${chat}`);
const phases = await page.locator("[data-testid='phase-indicator']").innerText();
if (!phases.includes("約定範圍") || !phases.includes("故事地圖")) throw new Error(phases);
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: `${out}01-facilitate.png` });
await page.locator("[data-testid='pictogram']").screenshot({ path: `${out}after-diagram-facilitate.png` });

await page.getByRole("button", { name: "說白話" }).first().click();
await page.getByRole("button", { name: "怎麼說比較好" }).click();
const helped = await page.locator("[aria-label='跟主持人說']").inputValue();
if (!helped.includes("接下來")) throw new Error(helped);
await page.getByRole("button", { name: "說深一點" }).click();
if (!(await page.locator("[data-testid='sharpen-preview']").innerText()).includes("具體例子")) {
  throw new Error("sharpen preview missing");
}
await page.screenshot({ path: `${out}01b-helpers.png` });
await page.getByRole("button", { name: "先不要" }).click();

await page.getByTestId("voice-mic").click();
await page.getByTestId("voice-time").waitFor();
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}01c-voice-recording.png` });
await page.getByTestId("voice-stop").click();
await page.waitForFunction(() => {
  const input = document.querySelector("[aria-label='跟主持人說']");
  return input instanceof HTMLInputElement && input.value.includes("示範辨識");
});
await page.screenshot({ path: `${out}01c-voice.png` });

await page.getByRole("button", { name: "用這則故事排地圖" }).click();
await page.getByTestId("map-progress").waitFor();
const progress = await page.getByTestId("map-progress").innerText();
if (!progress.includes("故事地圖 3/5")) throw new Error(progress);
const mapChat = await page.locator("[data-testid='chat-log']").innerText();
if (!mapChat.includes("一題一題問") || !mapChat.includes("貼上已知") || !mapChat.includes("先猜")) {
  throw new Error(mapChat.slice(-800));
}
await page.screenshot({ path: `${out}01d-story-map-facilitation.png` });

await page.goto(`${base}/w/metropolis/replay?story=M2&n=4`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "適合畫面" }).waitFor();
await page.waitForTimeout(500);
const line = await page.locator("[data-testid='replay-line']").innerText();
if (!line.includes("收銀員")) throw new Error(line);
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: `${out}02-replay.png`, fullPage: true });
await page.locator("[data-testid='pictogram']").screenshot({ path: `${out}after-diagram-replay.png` });
await page.getByRole("button", { name: "對", exact: true }).click();
const nextLine = await page.locator("[data-testid='replay-line']").innerText();
if (!nextLine.includes("選定")) throw new Error(nextLine);

await page.goto(`${base}/w/alphorn/replay?story=A6&n=2`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "適合畫面" }).waitFor();
await page.locator("[data-testid='pictogram']").screenshot({ path: `${out}after-diagram-alphorn.png` });
await page.goto(`${base}/w/alphorn/replay?story=A6&n=4`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "適合畫面" }).waitFor();
await page.locator("[data-testid='pictogram']").screenshot({ path: `${out}after-diagram-alphorn-full.png` });
await page.screenshot({ path: `${out}02b-replay-alphorn.png`, fullPage: true });

await page.goto(`${base}/w/metropolis/map`, { waitUntil: "networkidle" });
const metroMap = await page.locator("[data-testid='map-screen']").innerText();
if (!metroMap.includes("草案") || !metroMap.includes("去看電影")) throw new Error(metroMap.slice(0, 400));
await page.screenshot({ path: `${out}03b-metropolis-map.png`, fullPage: true });

await page.goto(`${base}/w/alphorn/map`, { waitUntil: "networkidle" });
if (!(await page.locator("[data-testid='map-screen']").innerText()).includes("步行骨架")) {
  throw new Error("map missing skeleton");
}
const alphornMap = await page.locator("[data-testid='map-screen']").innerText();
if (!alphornMap.includes("第二次釋出") || !alphornMap.includes("這不是甘特圖")) throw new Error(alphornMap.slice(0, 500));
await page.screenshot({ path: `${out}03-story-map.png`, fullPage: true });
await page.setViewportSize({ width: 1280, height: 800 });
await page.screenshot({ path: `${out}03c-story-map-1280.png`, fullPage: true });
await page.setViewportSize({ width: 1440, height: 900 });

await page.goto(`${base}/w/alphorn/examples?story=US-calc`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "開始這一輪" }).click();
await page.locator("[data-testid='rule-card'] button[aria-expanded]").first().click();
const exampleTitle = await page.locator("[aria-label='例子標題']").first().inputValue();
const exampleProse = await page.locator("[aria-label='例子內容']").first().inputValue();
if (!exampleTitle.includes("中型車") || !exampleProse.includes("897.80")) {
  throw new Error(`${exampleTitle}\n${exampleProse}`);
}
await page.screenshot({ path: `${out}04-example-mapping.png`, fullPage: true });

await page.goto(`${base}/w/alphorn/scenarios?scenario=SC-midsize`, { waitUntil: "networkidle" });
const prose = await page.locator("[data-testid='scenario-prose']").innerText();
if (!prose.includes("897.80")) throw new Error(prose);
await page.getByRole("button", { name: "打開 Gherkin" }).click();
await page.locator("[data-testid='gherkin']").waitFor();
await page.screenshot({ path: `${out}05-scenarios.png`, fullPage: true });

await page.goto(`${base}/w/alphorn/trace?node=sentence:A6-2`, { waitUntil: "networkidle" });
const trace = await page.locator("[data-testid='trace-screen']").innerText();
if (!trace.includes("第 2 句") || (!trace.includes("897.80") && !trace.includes("中型車"))) {
  throw new Error(trace.slice(0, 800));
}
await page.getByRole("button", { name: /中型車合約的月付/ }).click();
await page.screenshot({ path: `${out}06-trace.png`, fullPage: true });

await browser.close();
console.log("captured", out);

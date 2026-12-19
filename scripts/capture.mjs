import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = "http://127.0.0.1:3456";
const out = new URL("../docs/screenshots/", import.meta.url).pathname;
const WIDTH = 1440;
const MIN_HEIGHT = 900;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: WIDTH, height: MIN_HEIGHT }, deviceScaleFactor: 1 });
await mkdir(out, { recursive: true });
await page.addInitScript(() => localStorage.clear());

async function resetScroll() {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    const main = document.querySelector("main");
    if (main) main.scrollTop = 0;
  });
}

/** The workshop shell is h-screen; grow the viewport so main is not clipped. */
async function fitViewport() {
  let height = MIN_HEIGHT;
  for (let i = 0; i < 5; i += 1) {
    await page.setViewportSize({ width: WIDTH, height });
    await resetScroll();
    const next = await page.evaluate(() => {
      const header = document.querySelector("header");
      const main = document.querySelector("main");
      const headerH = header ? header.getBoundingClientRect().height : 0;
      const mainH = main ? main.scrollHeight : document.documentElement.scrollHeight;
      return Math.ceil(headerH + mainH);
    });
    if (next <= height) break;
    height = Math.max(MIN_HEIGHT, next);
  }
  await page.setViewportSize({ width: WIDTH, height: height + 48 });
  await resetScroll();
}

async function waitForDiagram() {
  const pictogram = page.getByTestId("pictogram");
  if (!(await pictogram.count())) return;
  await pictogram.waitFor();
  if ((await pictogram.getAttribute("data-view")) !== "diagram") return;
  await page.getByTestId("diagram-canvas").waitFor();
  await page.getByTestId("diagram-node").first().waitFor();
}

async function fitDiagram() {
  await waitForDiagram();
  const fit = page.getByRole("button", { name: "適合畫面" });
  if (await fit.count()) await fit.click();
}

/** The chat pane is locked to 100vh, so it overflows main. Shrink it for the capture. */
async function fitFacilitatePane() {
  await page.evaluate(() => {
    const main = document.querySelector("main");
    const section = document.querySelector("[data-testid='facilitate-screen'] section");
    if (!main || !section) return;
    const mainBox = main.getBoundingClientRect();
    const sectionBox = section.getBoundingClientRect();
    section.style.height = `${Math.max(480, mainBox.bottom - sectionBox.top - 24)}px`;
  });
}

async function shot(name) {
  await fitViewport();
  await fitFacilitatePane();
  await fitDiagram();
  await resetScroll();
  await page.screenshot({ path: `${out}${name}` });
}

await page.setViewportSize({ width: WIDTH, height: MIN_HEIGHT });
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await shot("00-home.png");

await page.goto(`${base}/w/metropolis/facilitate`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "從頭示範引導" }).click();
for (let i = 0; i < 8; i += 1) {
  await page.locator("[data-testid='suggestion']").first().click();
  await page.waitForTimeout(80);
}
await waitForDiagram();
await page.waitForTimeout(400);
const chat = await page.locator("[data-testid='chat-log']").innerText();
if (!chat.includes("第 4 句")) throw new Error(`facilitation did not reach sentence 4:\n${chat}`);
const phases = await page.locator("[data-testid='phase-indicator']").innerText();
if (!phases.includes("約定範圍") || !phases.includes("故事地圖")) throw new Error(phases);
await fitDiagram();
await shot("01-facilitate.png");
await page.locator("[data-testid='pictogram']").screenshot({ path: `${out}after-diagram-facilitate.png` });

await page.getByRole("button", { name: "說白話" }).first().click();
await page.getByRole("button", { name: "怎麼說比較好" }).click();
const helped = await page.locator("[aria-label='跟主持人說']").inputValue();
if (!helped.includes("接下來")) throw new Error(helped);
await page.getByRole("button", { name: "說深一點" }).click();
if (!(await page.locator("[data-testid='sharpen-preview']").innerText()).includes("具體例子")) {
  throw new Error("sharpen preview missing");
}
await shot("01b-helpers.png");
await page.getByRole("button", { name: "先不要" }).click();

await page.getByTestId("voice-mic").click();
await page.getByTestId("voice-time").waitFor();
await page.waitForTimeout(500);
await shot("01c-voice-recording.png");
await page.getByTestId("voice-stop").click();
await page.waitForFunction(() => {
  const input = document.querySelector("[aria-label='跟主持人說']");
  return input instanceof HTMLInputElement && input.value.includes("示範辨識");
});
await shot("01c-voice.png");

await page.getByRole("button", { name: "用這則故事排地圖" }).click();
await page.getByTestId("map-progress").waitFor();
const progress = await page.getByTestId("map-progress").innerText();
if (!progress.includes("故事地圖 3/5")) throw new Error(progress);
const mapChat = await page.locator("[data-testid='chat-log']").innerText();
if (!mapChat.includes("一題一題問") || !mapChat.includes("貼上已知") || !mapChat.includes("先猜")) {
  throw new Error(mapChat.slice(-800));
}
await fitDiagram();
await shot("01d-story-map-facilitation.png");

await page.goto(`${base}/w/metropolis/replay?story=M2&n=4`, { waitUntil: "networkidle" });
await waitForDiagram();
await page.waitForTimeout(500);
const line = await page.locator("[data-testid='replay-line']").innerText();
if (!line.includes("收銀員")) throw new Error(line);
const crumbs = await page.getByRole("navigation", { name: "故事層級" }).innerText();
if (!crumbs.includes("去看電影") || !crumbs.includes("售票")) throw new Error(crumbs);
await fitDiagram();
await shot("02-replay.png");
await page.locator("[data-testid='pictogram']").screenshot({ path: `${out}after-diagram-replay.png` });
await page.getByRole("button", { name: "對", exact: true }).click();
const nextLine = await page.locator("[data-testid='replay-line']").innerText();
if (!nextLine.includes("選定")) throw new Error(nextLine);

await page.goto(`${base}/w/metropolis/replay?story=M2&n=2`, { waitUntil: "networkidle" });
await waitForDiagram();
await fitDiagram();
await page.locator("[data-testid='pictogram']").screenshot({ path: `${out}after-diagram-metropolis.png` });
await page.goto(`${base}/w/metropolis/replay?story=M2&n=6`, { waitUntil: "networkidle" });
await waitForDiagram();
await fitDiagram();
await page.locator("[data-testid='pictogram']").screenshot({ path: `${out}after-diagram-metropolis-full.png` });
await shot("02b-replay-metropolis.png");

await page.goto(`${base}/w/metropolis/map`, { waitUntil: "networkidle" });
const metroMap = await page.locator("[data-testid='map-screen']").innerText();
if (!metroMap.includes("草案") || !metroMap.includes("去看電影")) throw new Error(metroMap.slice(0, 400));
if (!metroMap.includes("步行骨架") || !metroMap.includes("第二次釋出") || !metroMap.includes("第三次釋出")) {
  throw new Error("map missing skeleton");
}
await shot("03-story-map.png");
await shot("03b-metropolis-map.png");
await page.setViewportSize({ width: 1280, height: 800 });
await resetScroll();
await page.screenshot({ path: `${out}03c-story-map-1280.png` });
await page.setViewportSize({ width: WIDTH, height: MIN_HEIGHT });

await page.goto(`${base}/w/metropolis/examples?story=US-lock`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "開始這一輪" }).click();
await page.locator("[data-testid='rule-card'] button[aria-expanded]").first().click();
const exampleTitle = await page.locator("[aria-label='例子標題']").first().inputValue();
const exampleProse = await page.locator("[aria-label='例子內容']").first().inputValue();
if (!exampleTitle.includes("想買 3 張") || !exampleProse.includes("只剩 2 個位子")) {
  throw new Error(`${exampleTitle}\n${exampleProse}`);
}
await shot("04-example-mapping.png");

await page.goto(`${base}/w/metropolis/scenarios?scenario=SC-EX-3of2`, { waitUntil: "networkidle" });
const prose = await page.locator("[data-testid='scenario-prose']").innerText();
if (!prose.includes("只剩 2 個位子")) throw new Error(prose);
await page.getByRole("button", { name: "打開 Gherkin" }).click();
await page.locator("[data-testid='gherkin']").waitFor();
await shot("05-scenarios.png");

await page.goto(`${base}/w/metropolis/trace?node=sentence:M2-6`, { waitUntil: "networkidle" });
const trace = await page.locator("[data-testid='trace-screen']").innerText();
if (!trace.includes("第 6 句") || !trace.includes("只剩 2 席")) {
  throw new Error(trace.slice(0, 800));
}
await page.locator("[data-testid='trace-node'][data-kind='scenario']").filter({ hasText: "想買 3 張，只剩 2 席" }).click();
await shot("06-trace.png");

await browser.close();
console.log("captured", out);

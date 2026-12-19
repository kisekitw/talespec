// Smoke test for the static GitHub Pages build, run before it is published.
// Serves `out/` under the Pages base path, the way GitHub Pages does, and walks the demo in Chromium.
//
//   STATIC_EXPORT=1 PAGES_BASE_PATH=/talespec npm run build   (with app/api removed)
//   PAGES_BASE_PATH=/talespec node scripts/smoke-static.mjs
//
// Fails on any page error, any missing file under the base path, or a screen that does not render.
// Requests to /api/* are expected to fail: the static site has no server, and the app falls back to demo mode.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const base = (process.env.PAGES_BASE_PATH ?? "").replace(/\/$/, "");
const root = path.resolve("out");
const port = Number(process.env.SMOKE_PORT ?? 4173);
const views = ["story", "sources", "facilitate", "replay", "map", "examples", "scenarios", "trace", "artifacts"];
const workshops = ["metropolis", "alphorn"];

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".txt": "text/plain", ".woff2": "font/woff2", ".json": "application/json" };

function resolveFile(urlPath) {
  if (!urlPath.startsWith(`${base}/`) && urlPath !== base) return null;
  const relative = decodeURIComponent(urlPath.slice(base.length)) || "/";
  const file = path.join(root, relative);
  if (!file.startsWith(root)) return null;
  if (existsSync(file) && statSync(file).isFile()) return file;
  const index = path.join(file, "index.html");
  return existsSync(index) ? index : null;
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const file = resolveFile(url.pathname);
  if (!file) {
    response.writeHead(404, { "content-type": "text/html; charset=utf-8" });
    createReadStream(path.join(root, "404.html")).pipe(response);
    return;
  }
  response.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(response);
});
await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${port}`;

const problems = [];
const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {},
);
const page = await browser.newPage({ locale: "zh-TW", viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
page.on("response", (response) => {
  const { pathname } = new URL(response.url());
  if (response.status() >= 400 && !pathname.startsWith("/api/")) problems.push(`${response.status()} ${pathname}`);
});

async function step(name, run) {
  try {
    await run();
    console.log(`ok   ${name}`);
  } catch (error) {
    problems.push(`${name}: ${error instanceof Error ? error.message.split("\n")[0] : error}`);
    console.log(`FAIL ${name}`);
  }
}

await step("home page lists the sample workshops", async () => {
  await page.goto(`${origin}${base}/`);
  await page.getByRole("link", { name: "打開" }).first().waitFor();
});

await step("opening a workshop lands on its facilitation screen, in demo mode", async () => {
  await page.getByRole("link", { name: "打開" }).first().click();
  await page.waitForURL(`**${base}/w/metropolis/facilitate/`);
  await page.getByTestId("facilitate-screen").waitFor();
  await page.getByText("目前是示範模式，不需要金鑰").waitFor();
});

await step("the demo facilitator answers", async () => {
  await page.getByRole("button", { name: "從頭示範引導" }).click();
  const before = await page.getByTestId("chat-log").locator("p").count();
  await page.getByLabel("跟主持人說").fill("我是收銀員，客人來買票。");
  await page.getByRole("button", { name: "送出", exact: true }).click();
  await page.waitForFunction(
    (count) => document.querySelectorAll('[data-testid="chat-log"] p').length > count + 1,
    before,
    { timeout: 10_000 },
  );
});

for (const workshop of workshops) {
  for (const view of views) {
    await step(`/w/${workshop}/${view}/ renders`, async () => {
      await page.goto(`${origin}${base}/w/${workshop}/${view}/`);
      await page.getByRole("main").waitFor();
      if (await page.getByText("找不到這場工作坊").count()) throw new Error("workshop not found");
    });
  }
}

await browser.close();
server.close();

if (problems.length) {
  console.error(`\nStatic site smoke test failed:\n- ${[...new Set(problems)].join("\n- ")}`);
  process.exit(1);
}
console.log("\nStatic site smoke test passed.");

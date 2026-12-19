---
name: verify-talespec
description: >
  Use when verifying Talespec, the Traditional Chinese requirements-workshop
  Next.js web UI, by driving it in a browser the way a facilitator would.
  Covers demo mode, Playwright journeys, screenshots, traces, and localStorage
  workshop state, including when the dev server, the e2e server, and a
  verification server must run side by side.
---

# Verify Talespec

Talespec is a Next.js app. A facilitator moves through workshop screens; the browser keeps workshops in `localStorage`. Verify by launching the production build in demo mode, confirming that server, driving one journey in `features/`, and keeping the screenshots.

UI copy is Traditional Chinese. Demo mode is the default and needs no API key. Do not point a journey at a live model.

## Launch

From the repo root, build, then start the verification server. The script binds `127.0.0.1`, forces demo mode, and records the pid under `.cursor/skills/verify-talespec/.run/`.

```bash
npm run build
.cursor/skills/verify-talespec/scripts/server.sh launch
```

Port is `VERIFY_PORT`, default **3476**. Ready means the script prints `doctor: ok` and `ready http://127.0.0.1:3476 ...`. Usable means the home document contains the heading 工作區, not merely that the port accepts TCP. The server exits on its own if that does not happen within about 20 seconds, and it stops the pid it just started.

Empty state is a browser with no `talespec-v2` and no `talespec-ui`. The server stores nothing. An empty browser loads the one sample workshop from `features/workshop/domain/catalog.ts`: 大都會電影院 (`metropolis`). Home lists it as an article with a link named 打開. An old `/w/alphorn/...` URL falls back to the cinema workshop.

Three servers can run together because each has its own port:

| Server | Command | Port |
| --- | --- | --- |
| Dev | `npm run dev` (`next dev --turbopack`) | 3000 |
| End-to-end | `npm run test:e2e` (`E2E_PORT`, default 3456, `npx next start -p $E2E_PORT -H 127.0.0.1`, `AI_PROVIDER=demo`) | 3456 |
| Verification | `server.sh launch` | 3476 |

`playwright.config.ts` sets `reuseExistingServer` when not on CI. Do not put the verification server on 3456 while e2e is running, and do not leave one there: a local e2e run would reuse it. If 3476 is already taken, launch refuses and does not name a process to kill. Choose another port (`VERIFY_PORT=3477`). Do not kill the occupant.

Teardown is `server.sh cleanup` in the Cleanup section. A failed launch already stops the pid it started.

## Doctor

One read-only check. It does not start or stop anything.

```bash
.cursor/skills/verify-talespec/scripts/server.sh doctor
```

It passes only when all of these are true. `doctor: ok` is the last summary line.

- `.run/server.pid` is alive.
- Something listening on the recorded port is that pid or a descendant. Any other occupant is not this server. Do not kill it.
- `.next/BUILD_ID` equals the build id written at launch, and the home document starts with `<!DOCTYPE html><!--` that id `-->`. Next.js writes the comment with `escapeBuildId`: the first 24 characters, and every `-` turned into `_`, so a hyphen cannot end the comment. The file on disk keeps the raw id. A search for the raw id misses every build whose id contains `-`. Chunk URLs are content hashes under `/_next/static/chunks/` and do not carry this id.
- `GET /api/ai-status` is JSON with `mode` `demo`. The script prints `mode` and `provider` only. A static export has no `/api` route; doctor fails closed on that, which is correct for this launch. The Pages site is demo-only in the browser and is not this server.
- The home document contains 工作區.

`AI_PROVIDER=demo` and empty `AI_MODEL`, `AI_API_KEY`, and `AI_GATEWAY_API_KEY` are set on the server process so a developer's `.env.local` cannot turn it live. Do not read `.env.local` or print key values. If doctor reports a mode other than `demo`, do not drive.

## Drive

Journeys are in `features/README.md`. Run one:

```bash
node .cursor/skills/verify-talespec/scripts/drive.mjs example-mapping
```

Ids: `domain-story`, `story-map`, `example-mapping`, `scenarios`, `traceability`, `mobile-layout`, `sentence-proposal`, `planning-export`. `domain-story` and `mobile-layout` also check that the 去看電影 pictogram boxes neither overlap nor clip.

The script reads `.run/server.port`, refuses a non-demo `/api/ai-status`, and opens a new browser context:

- locale `zh-TW`, viewport 1440×900, the same as `playwright.config.ts` (`mobile-layout` then sets 390×844)
- `addInitScript` removes `talespec-v2` and `talespec-ui` once per context (a `sessionStorage` flag stops a reload from clearing the save)
- home → the workshop card's 打開 → the header steps in `navigation` named 工作區, or a supporting tool after 輔助工具 is opened

Header steps, in order: 領域故事, 故事地圖, 實例對照, 情境, 成果. Supporting tools in the side panel: 需求資料, 引導, 重述, 追溯. `e2e/support/workshop.ts` `openView` is the same click: the link's `aria-current` becomes `page`.

Prefer `getByRole` / `getByLabel`, then `getByTestId`. Test ids already in the app include `facilitate-screen`, `chat-log`, `suggestion`, `phase-indicator`, `pictogram`, `replay-line`, `map-screen`, `screen-tip`, `example-board`, `rule-card`, `scenario-prose`, `scenario-screen`, `gherkin`, `trace-screen`, `trace-node`. The feature file lists the ones that journey uses.

Chromium comes from Playwright. If launch fails, `npx playwright install chromium`, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (the e2e config reads that variable). If Chrome refuses the sandbox, `VERIFY_CHROME_NO_SANDBOX=1`.

A journey that cannot see its sample precondition throws and leaves `failure.png`. Do not rewrite the expected text, switch workshops, or seed `talespec-v2` to get a green run. The reason belongs in that feature's Gotchas.

## Evidence

`drive.mjs` writes a directory `.cursor/skills/verify-talespec/evidence/<feature>-<timestamp>/`:

| File | What it is |
| --- | --- |
| `notes.json` | Checks, end state, pass or the error |
| `storage.json` | The `talespec-v2` slice the journey read back |
| `trace.zip` | Playwright trace (screenshots and DOM snapshots) |
| `home.png` | Home before the first click |
| `*.png` | The action and the state after it, named in the feature file |
| `failure.png` | Only when the journey throws |

`.gitignore` in this skill ignores `evidence/` and `.run/`. Cleanup does not delete them.

Proof standard:

- The path starts at home and uses the 打開 link and the header steps or the 輔助工具 panel. A deep URL is not the journey.
- Capture the screen before or at the action and again when the resulting state is visible.
- Read `talespec-v2` after the app has had a chance to save. The workshop screen writes that key itself. `page.evaluate` may read it. It may not assign it.
- Demo mode is the only stand-in for a model. Do not fulfill `/api/facilitate` with a fake JSON body. Do not set `AI_API_KEY`.
- `notes.json` `"passed": true` plus the feature's end state is the run's result. A thrown precondition is a failed run; keep the directory.

## Cleanup

Stop only the pid `server.sh launch` recorded. Next rewrites that process's command line to `next-server (v…)` and drops the `-p` argument, so the check is: the command line still contains `next`, and that pid still holds the listen socket on the recorded port.

```bash
.cursor/skills/verify-talespec/scripts/server.sh cleanup
```

The script sends that pid SIGTERM, then SIGKILL to that same pid if it is still alive. It never uses `pkill`, `killall`, or a port-wide kill. If the pid's command line is not the verification server, it refuses. Evidence under `evidence/` stays. A later doctor fails until the next launch, because the pid file is removed.

## Helpers

Both scripts are executable.

```bash
.cursor/skills/verify-talespec/scripts/server.sh launch
.cursor/skills/verify-talespec/scripts/server.sh doctor
.cursor/skills/verify-talespec/scripts/server.sh cleanup
node .cursor/skills/verify-talespec/scripts/drive.mjs <id>
```

`server.sh` finds the repo root from its own path (`scripts` → skill → `skills` → `.cursor` → repo) and can be started from any working directory. Run `drive.mjs` from the repo root so Node resolves `playwright` from this repo's `node_modules`.

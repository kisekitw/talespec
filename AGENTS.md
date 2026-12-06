# AGENTS.md

Instructions for AI coding agents (Claude, Grok Bot, Copilot, and others) and humans working on Talespec. Read this before changing code.

## What Talespec is

A workbench where a facilitator agent runs a requirements workshop with a domain expert and produces traceable artifacts:

requirement sources → domain-story sentences → story map → example mapping → scenarios and Gherkin → trace back to the sentence

The sentence table is the source of truth. Everything else is derived from it and must trace back to it.

## Product rules the code must keep

- The facilitator never writes facts the expert did not say. Anything inferred is a **proposal** and needs the expert's acceptance before it is drawn or stored.
- Every sentence a model proposes passes the grammar check (`lib/domain/grammar.ts`) before it reaches the picture.
- Demo mode (`AI_PROVIDER=demo`, the default) works with no API key. Never make a feature depend on a live model without a demo path.
- The UI language is Traditional Chinese (zh-TW).

## Commands

| Task | Command |
| --- | --- |
| Install | `npm ci` |
| Dev server | `npm run dev` (http://localhost:3000) |
| Unit tests | `npm test` |
| Type check | `npm run typecheck` |
| Lint, including architecture rules | `npm run lint` |
| All fast checks | `npm run check` |
| End-to-end tests | `npm run test:e2e` (builds, then runs Playwright in demo mode) |

Before you push, `npm run check` must pass. If you touched anything a user can see or click, `npm run test:e2e` must pass too. CI runs all of these on every push.

## Architecture

Clean Architecture with DDD. Dependencies point inward only:

```
lib/domain                    entities, value objects, pure rules        (innermost)
lib/facilitation, lib/diagram, lib/voice   application policy, pure functions
lib/ai                        infrastructure: models, file system, external I/O
app (routes), components (UI) delivery                                  (outermost)
```

| Layer | May import | Must not import |
| --- | --- | --- |
| `lib/domain` | itself | React, Next.js, `ai`/`@ai-sdk/*`, Node I/O, any other `lib/*`, `components`, `app` |
| `lib/facilitation`, `lib/diagram`, `lib/voice` | `lib/domain`, pure libraries (`zod`, `yaml`) | React, Next.js, `ai`, Node I/O, `lib/ai`, `components`, `app` |
| `lib/ai` | inner layers, `ai`, Node I/O | React, `components`, `app` |
| `components` | inner layers; **types only** from `lib/ai` | Node I/O; runtime imports from `lib/ai` (call `/api/*` instead) |
| `app` | everything | — |

Import across folders with the `@/` alias (`@/lib/domain/types`), never with a parent path (`../`); parent paths are rejected so the rules can always see where an import points. Inner layers (`lib/domain`, `lib/facilitation`, `lib/diagram`, `lib/voice`) do not use dynamic `import()`, and components may not dynamically load `lib/ai` or model packages.

These rules are enforced by `@typescript-eslint/no-restricted-imports` and `no-restricted-syntax` in `eslint.config.mjs` and proven by `architecture.test.ts`. Test files are exempt so they can wire layers together. If a rule blocks you, move the code to the right layer; do not loosen the rule or silence it with `eslint-disable`.

A feature-driven restructure (`features/<feature>/{domain,application,infrastructure,ui}`) is planned. Until it lands, keep new code in the layer above that matches its job, and keep pure logic separate from I/O so it can move without rewriting.

## Facilitator skills

The live facilitator's method is not in code. It lives in `.github/skills/<name>/SKILL.md`:

- YAML frontmatter: `name` (same as the folder, lowercase-kebab), `description`, and `metadata.phases` (`all`, or a comma list of `scope`, `happy`, `backbone`, `alternatives`, `requirements`, `map`).
- Markdown body: what the facilitator does in those phases.

Every folder under `.github/skills/` is loaded as a facilitator skill, so every one must declare `metadata.phases`. `npm test` fails if a skill is malformed or a phase has no skill. Only the tool contract (how to call `proposeSentence`) stays in code, in `lib/facilitation/skills.ts`. To change how the facilitator behaves, edit the skill, not the code. There is no user-created skill and no skill list in the UI; `.github/skills/` is the single source.

## Testing

- **Unit tests** (vitest) sit next to the code as `*.test.ts`. Pure functions get unit tests; infrastructure gets tests with temp directories or mock models (`ai/test`).
- **End-to-end tests** (Playwright) live in `e2e/`, one spec per feature plus `main-flow.spec.ts` for the whole path. They run against the production build in demo mode and must not call a model.
- Select elements by role and accessible name first (`getByRole`, `getByLabel`). Use `data-testid` for regions and states that have no accessible name. Name test ids in kebab-case after what they show (`chat-log`, `map-progress`), never after styling.
- When you add a user-visible flow, add or extend an e2e spec in the same change.
- Tests must be deterministic: no sleeps (`waitForTimeout`), no dependence on test order. Each Playwright test gets a fresh browser context, so local storage starts empty.
- Use web-first assertions (`await expect(locator).toHaveText(...)`), which wait. Wait for an element before reading it with `count()`, `getAttribute()`, or `innerText()`, which do not.
- Assert on state, not on wording that appears everywhere. Selected, related, and similar states are exposed as `aria-*` or `data-state` attributes so tests can check them.
- Check that a new test can fail: break the behaviour on purpose, watch the test go red, then restore it.

## Known gaps

Do not write tests or features that assume these already work:

- Demo facilitation does not write its sentences back to the workshop, so a demo story does not flow into the map or examples. The e2e main flow continues on the car-rental demo for that reason.
- In live mode the story-map phase still runs the scripted session in `lib/facilitation/story-map.ts`; the `talespec-story-map-workshop` skill is loaded but not reached from the screen.
- `/api/ai-status` reports live mode even when a skill file is broken; `/api/facilitate` then answers 500.

## Working alongside other agents

Several agents commit to `main` at the same time.

- `git pull --rebase` before you start and again before you push.
- Change only what your task needs. Do not reformat, rename, or "clean up" files outside your task.
- Keep commits small and self-contained, with a message that says why.
- Never push with failing checks, and never disable or skip a test to get green.

# AGENTS.md

Instructions for AI coding agents (Claude, Grok Bot, Copilot, and others) and humans working on Talespec. Read this before changing code.

## What Talespec is

A workbench where a facilitator agent runs a requirements workshop with a domain expert and produces traceable artifacts:

requirement sources → domain-story sentences → story map → example mapping → scenarios and Gherkin → trace back to the sentence

The sentence table is the source of truth. Everything else is derived from it and must trace back to it.

## Product rules the code must keep

- The facilitator never writes facts the expert did not say. Anything inferred is a **proposal** and needs the expert's acceptance before it is drawn or stored.
- Uploaded requirement material is a clue, not a fact. A passage is linked to a sentence only when the expert accepts the link.
- Every exported artifact item names the sentences it comes from (`features/artifacts/domain/documents.test.ts` checks this for every demo workshop). Each item carries a status from `features/artifacts/domain/status.ts`; only 已確認 and 已同意 count as agreed, and undecided items are listed as such, never exported as agreed.
- Every sentence a model proposes passes the grammar check (`features/domain-story/domain/grammar.ts`) before it reaches the picture.
- Demo mode (`AI_PROVIDER=demo`, the default) works with no API key. Never make a feature depend on a live model without a demo path.
- The UI language is Traditional Chinese (zh-TW).
- Screens stay quiet: guidance goes in the screen's `ScreenTip` (one line, more on request, can be put away), not in paragraphs of explanation. Facilitation phase tips live with the phases in `features/facilitation/domain/phase.ts`.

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

Feature-driven Clean Architecture with DDD.

```
app/                         composition root: Next.js routes, pages, and app/providers.tsx
features/<feature>/
  domain/                    entities, value objects, pure rules           (innermost)
  application/               use cases and the ports (interfaces) they need
  infrastructure/            adapters that implement ports: models, files, HTTP, browser storage
  ui/                        React screens and components
shared/
  kernel/                    domain types every feature shares
  ui/                        UI primitives (button, badge, brand mark)
  infrastructure/            adapters every feature shares (AI provider config)
e2e/                         Playwright specs
```

Features: `workshop` (the aggregate root, sample workshops, storage, shell), `domain-story` (stories, sentences, drafting, grammar, refinement, pictogram, replay), `story-map`, `example-mapping`, `scenarios`, `traceability`, `requirement-sources` (uploaded Markdown and PowerPoint, passages, links to sentences), `artifacts` (summary, backlog, glossary, Gherkin, trace index, zip export), `facilitation` (phases, skills, proposals, demo host, live facilitator, voice).

Dependencies point inward only:

| Layer | May import | Must not import |
| --- | --- | --- |
| `features/*/domain`, `shared/kernel` | other `domain` folders, `shared/kernel`, pure libraries (`zod`, `yaml`) | React, Next.js, `ai`/`@ai-sdk/*`, Node builtins, `application`, `infrastructure`, `ui`, `app` |
| `features/*/application` | `domain`, other `application` folders | React, Next.js, model SDKs, Node builtins, `infrastructure`, `ui`, `app` |
| `features/*/infrastructure`, `shared/infrastructure` | `domain`, `application`, model SDKs, Node builtins | React, `ui`, `app` |
| `features/*/ui`, `shared/ui` | `domain`, `application`, other `ui`; **types only** from `infrastructure` | model SDKs, Node builtins, `app`, runtime imports from `infrastructure` |
| `app` | everything | — |
| `shared/*` | as its layer above | anything under `features/` |

How I/O is wired:

- The application layer declares a port; infrastructure implements it; `app/` picks the implementation. The full list is in [ADR 0001](docs/adr/0001-feature-driven-clean-architecture.md): `WorkshopStore`, `UiPreferenceStore`, `FacilitatorGateway`, `SpeechToText`, `SourceImporter` (with its `SlideReader`), `ArtifactArchive` on the client; `SkillSource`, `FacilitatorModel`, `WritingModel`, `Transcriber` on the server.
- Client adapters are injected through React providers in `app/providers.tsx`. Server adapters are wired in the route handlers under `app/api/`.
- A new external dependency gets a port in `application` and an adapter in `infrastructure`. Do not call `fetch`, storage, or a model SDK from `domain`, `application`, or `ui`.
- Device input (microphone, `MediaRecorder`, speech recognition) and page APIs (scrolling, downloads) are part of the UI and may stay there.
- `domain` and `application` use no packages except pure ones (`zod`, `yaml`) and touch no runtime globals (`window`, `document`, `navigator`, `process`).
- The `@/` alias is for product code only (`features`, `shared`, `app`); import packages by their package name. Do not alias globals (`const g = globalThis; g.fetch()`) to get around these rules.
- Domain logic does not live in UI files. If a screen needs a rule, put it in `domain` or `application` and test it there.

Import from a layer folder with the `@/` alias (`@/features/domain-story/domain/model`). There are no barrels: nothing lives at a feature root or the `shared/` root, and `@/features/<feature>` alone is not importable. Never use a parent path (`../`); parent paths are rejected so the rules can always see where an import points. `domain` and `application` do not use dynamic `import()`, and the UI may not dynamically load infrastructure, `app`, or model packages, or import a computed path. There are no import cycles.

These rules are enforced in `eslint.config.mjs` (`@typescript-eslint/no-restricted-imports`, `no-restricted-syntax`, `no-restricted-globals`, `no-restricted-properties`, `import/no-cycle`) and cannot be switched off in a comment, blanket or named. `architecture.test.ts` proves each rule fires and checks the folder layout (four layers per feature, no root files, no JSX outside `ui`). Test files are exempt from the import rules so they can wire layers together. If a rule blocks you, move the code to the right layer; do not loosen the rule or silence it.

## Facilitator skills

The live facilitator's method is not in code. It lives in `.github/skills/<name>/SKILL.md`:

- YAML frontmatter: `name` (same as the folder, lowercase-kebab), `description`, and `metadata.phases` (`all`, or a comma list of `scope`, `happy`, `backbone`, `alternatives`, `requirements`, `map`).
- Markdown body: what the facilitator does in those phases.

Every folder under `.github/skills/` is loaded as a facilitator skill, so every one must declare `metadata.phases`. `npm test` fails if a skill is malformed or a phase has no skill. Only the tool contract (how to call `proposeSentence`) stays in code, in `features/facilitation/domain/skill.ts`. To change how the facilitator behaves, edit the skill, not the code. There is no user-created skill and no skill list in the UI; `.github/skills/` is the single source.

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
- In live mode the story-map phase still runs the scripted session in `features/story-map/application/map-facilitation.ts`; the `talespec-story-map-workshop` skill is loaded but not reached from the screen.
- In live mode a sentence the model proposes is drawn as soon as it passes the grammar check. The facilitator reads it back and asks the expert to confirm, but there is no accept or reject control for it yet.
- `/api/ai-status` reports live mode even when a skill file is broken; `/api/facilitate` then answers 500.
- Requirement sources accept only Markdown (UTF-8, UTF-16 with BOM, or Big5) and `.pptx` (slide text, speaker notes, hidden slides marked). The text is kept in the browser with the workshop (no server storage), so sizes are capped (`SOURCE_LIMITS`); a file with too many passages keeps the first ones and says so. The demo facilitator's link suggestion is a simple wording overlap. The live model reads passages, fenced as data, within `FACILITATOR_CONTEXT_LIMITS`, which the API route also enforces; it does not propose links.
- Several domain services take the whole `Workshop` aggregate, which couples features at the domain level (no module cycle). Narrow their inputs when you next change them; see ADR 0001.

## Working alongside other agents

Several agents commit to `main` at the same time.

- `git pull --rebase` before you start and again before you push.
- Change only what your task needs. Do not reformat, rename, or "clean up" files outside your task.
- Keep commits small and self-contained, with a message that says why.
- Never push with failing checks, and never disable or skip a test to get green.

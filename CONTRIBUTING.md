# Contributing

Talespec is a Traditional Chinese workshop desk. The product UI stays in zh-TW. Domain examples may be bilingual.

## Setup

```bash
npm install
npm test
npm run dev
```

Open http://localhost:3000. Demo mode needs no API key.

## Checks

Run these before opening a pull request. They are the same commands as [CI](.github/workflows/ci.yml).

```bash
npm run check      # vitest, tsc, eslint (including the architecture rules)
npx next build
npm run test:e2e   # builds, then Playwright in demo mode
```

The first e2e run needs a browser: `npx playwright install chromium`. Architecture and testing rules are in [AGENTS.md](AGENTS.md).

## What to change

- Keep the sentence table as the source of the diagram, story map, examples, and scenarios.
- Do not add environment variables that the app does not read. The live list is in `shared/infrastructure/ai-provider.ts`.
- Do not put book chapters, grammar codes, or skill names in the product UI. Those belong in code comments, tests, and docs.
- Diagram layout is owned by the ELK adapter. A change there needs the layout tests in `features/domain-story/ui/diagram-layout.test.ts` and `features/domain-story/infrastructure/elk-diagram-layout.test.ts` to pass.

## Pull requests

Describe what a facilitator or domain expert can do differently. Screenshots help when the change is visible.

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
npx vitest run
npx tsc --noEmit
npx eslint components lib app --max-warnings 0
npx next build
```

## What to change

- Keep the sentence table as the source of the diagram, story map, examples, and scenarios.
- Do not add environment variables that the app does not read. The live list is in `lib/ai/provider.ts`.
- Do not put book chapters, grammar codes, or skill names in the product UI. Those belong in code comments, tests, and docs.
- Diagram layout is still being improved. A change there needs the layout tests in `lib/diagram/layout.test.ts` to pass.

## Pull requests

Describe what a facilitator or domain expert can do differently. Screenshots help when the change is visible.

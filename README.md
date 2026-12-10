<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/talespec-logo-dark.svg" />
    <img src="docs/assets/talespec-logo.svg" alt="Talespec" width="280" />
  </picture>
</p>

<p align="center">
  From a domain story to a story map, examples, and a sentence you can trace.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <a href="https://github.com/kisekitw/talespec/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/kisekitw/talespec/ci.yml?label=CI" alt="CI status" /></a>
</p>

<p align="center">
  English | <a href="./README.zh-TW.md">繁體中文</a>
</p>

<p align="center">
  <img src="docs/screenshots/01d-story-map-facilitation.png" alt="Facilitation: phase bar, guide chat, and the live domain-story diagram" width="820" />
</p>

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/02b-replay-alphorn.png" alt="Replay with a nested breadcrumb from the coarse lease story into the offer" />
    </td>
    <td width="50%">
      <img src="docs/screenshots/03-story-map.png" alt="Story map with a left-to-right backbone and release lines" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="docs/screenshots/04-example-mapping.png" alt="Example mapping notes: story, rules, examples, and questions" />
    </td>
    <td>
      <img src="docs/screenshots/05-scenarios.png" alt="A concrete scenario with the developer Gherkin and its sentence trace tag" />
    </td>
  </tr>
</table>

## What is Talespec

Talespec is a workshop desk for domain storytelling. A facilitator and a domain expert tell one story as sentences. Those sentences are the source for everything else:

domain story → story map → example mapping → scenarios and Gherkin → trace back to the sentence

The host can run without an API key. Two seeded workshops, a cinema and a car lease, are included. When `AI_PROVIDER` and `AI_MODEL` are set, the host and the writing helpers can call a model. Proposed sentences still have to pass the grammar check before they are drawn.

## Features

**Requirement sources.** Upload the Markdown notes or PowerPoint decks you already have. Each paragraph, list item, table row, or slide paragraph becomes a passage that remembers its heading and line, or its slide. The facilitator guesses which sentence each passage supports; nothing is linked until the expert accepts. Accepted passages show up in the trace and as `@source:` tags in the Gherkin. In live mode the facilitator also reads them as clues for its questions.

**Facilitation.** One question at a time. Story mapping can start guided, from a paste, or from a labeled best guess.

<img src="docs/screenshots/01-facilitate.png" alt="Facilitation chat beside the domain story diagram" width="720" />

**Replay.** Walk the story sentence by sentence and ask whether it is right. A coarse sentence can open the finer stories under it.

<img src="docs/screenshots/02-replay.png" alt="Replay of a ticket-selling story" width="720" />

**Story map.** Activities run left to right. Stories sit under the activity they refine. Release lines are Walking Skeleton, Release 2, and Release 3.

<img src="docs/screenshots/03-story-map.png" alt="Story map with a backbone and three release lines" width="720" />

**Example mapping.** Only decision-point stories. One at a time, about 25 minutes. Yellow story, blue rules, green examples, red questions. Notes can be edited, moved, and undone. Rules start collapsed with their example count, so a big board still fits on one screen; past five rules the facilitator proposes how to split the story, and the proposal can be kept as a red question.

<img src="docs/screenshots/04-example-mapping.png" alt="Example mapping board" width="720" />

**Scenarios.** A concrete case first. The developer file, with its sentence trace tag, stays behind that view.

<img src="docs/screenshots/05-scenarios.png" alt="A concrete leasing scenario" width="720" />

**Trace.** Requirement passages, sentences, stories, rules, examples, and scenarios link both ways.

**Artifacts.** At the end of the workshop, one click downloads a zip: a one-page summary, a backlog in release order (Markdown and CSV), the glossary of the domain's own words, the Gherkin feature file, and a trace index. Every item names the sentences, and any linked requirement passages, it comes from. Every item carries a status; only 已確認 and 已同意 mean the expert agreed. Anything not yet decided (a draft map, open stories, examples without a result, host proposals, unreviewed passages) is listed before export and in the summary.

<img src="docs/screenshots/06-trace.png" alt="Trace view from a sentence to an example" width="720" />

Voice input and three writing helpers (deepen, plain language, what to say next) live in the facilitation composer. Without a microphone or a transcription model, voice inserts a clearly labeled demo transcript.

Every screen opens with one line of guidance that can say more or be put away; on the facilitation screen it follows the current phase.

## Try it online

**https://kisekitw.github.io/talespec/** runs the demo in your browser: no install, no API key. It is a static build of `main`, published after CI passes, so it is always demo mode (no live model, no voice transcription), and anything you change is kept only in your browser.

## Quick Start

Node.js 20 or newer.

```bash
npm install
npm test
npm run test:e2e   # end-to-end, first run: npx playwright install chromium
npm run dev
```

Open http://localhost:3000.

Demo mode is the default. It does not call a model and does not need an API key.

## Environment variables

Copy `.env.example` to `.env.local`. Names below are the ones `shared/infrastructure/ai-provider.ts` reads.

| Variable | Required | Purpose |
| --- | --- | --- |
| `AI_PROVIDER` | No | `demo` (default), `gateway`, `openai`, or `anthropic`. Anything incomplete stays in demo. |
| `AI_MODEL` | For live mode | Model id. Not hardcoded. |
| `AI_GATEWAY_API_KEY` | When provider is `gateway` | Key for the AI Gateway. |
| `AI_API_KEY` | When provider is `openai` or `anthropic` | Provider API key. |
| `AI_TRANSCRIBE_MODEL` | No | OpenAI transcription model id. Used only when the provider is `openai` and live mode is already on. Otherwise the browser or the labeled demo transcript is used. |

## Architecture

```mermaid
flowchart LR
  talk[Facilitation] --> sentences[Sentence table]
  sentences --> diagram[Pictogram]
  sentences --> map[Story map]
  map --> examples[Example mapping]
  examples --> scenarios[Scenarios and Gherkin]
  scenarios --> trace[Trace]
  sentences --> trace
```

```text
app/                  Next.js routes, and providers.tsx wiring adapters into the screens
  api/facilitate      live facilitator
  api/assist          writing helpers
  api/transcribe      speech to text
  api/ai-status       demo or live
  w/[workshopId]/[view]
features/             one folder per feature: domain, application, infrastructure, ui
  workshop/           the workshop aggregate, sample workshops, storage, shell
  domain-story/       stories, grammar, refinement, pictogram, replay
  story-map/          story map and its facilitation session
  example-mapping/    example mapping board
  scenarios/          scenarios and Gherkin
  traceability/       trace graph and screen
  requirement-sources/ uploaded md and pptx, passages, links to sentences
  artifacts/          summary, backlog, glossary, Gherkin, trace index, zip export
  facilitation/       phases, skills, proposals, demo host, live facilitator, voice
shared/               kernel types, UI primitives, AI provider config
e2e/                  Playwright end-to-end tests
evals/                live-model evaluations of the facilitator skills
docs/screenshots/     product captures
.github/skills/       how the live facilitator runs the workshop
```

The sentence table is the source. The picture, map, examples, and scenarios are derived from it.

### Facilitator skills

In live mode the facilitator's method comes from `.github/skills/`, not from code. Each skill is a folder in the [Agent Skills](https://agentskills.io/specification) format: `SKILL.md` (YAML frontmatter with `name` equal to the folder, `description`, and `metadata.phases`: `all` or a comma list of `scope`, `happy`, `backbone`, `alternatives`, `requirements`, `map`; then an overview with phase checklists), plus `references/` and `assets/` that the facilitator opens only when it needs them.

| Skill | Phases | Based on |
| --- | --- | --- |
| `facilitating-domain-storytelling` | all | *Domain Storytelling* ch. 2, 3, 4, 6, 11; ideas from Dean Peters' `workshop-facilitation` |
| `mapping-user-stories` | map | Jeff Patton's *User Story Mapping*; *Domain Storytelling* ch. 7, 11; ideas from Dean Peters' `user-story-mapping-workshop` |

The skills are written in Talespec's own words. They credit their sources but do not copy them.

For each turn the server sends the `SKILL.md` bodies for the current phase, an index of their files (read with the `readSkillFile` tool), and a short tool contract kept in `features/facilitation/domain/skill.ts`. A sentence the model proposes is checked on the server against the rules one sentence can break on its own; if it breaks one, the model gets the reasons and fixes it before reading it back. Edit the text and the facilitator follows it; development picks it up on the next turn, production on the next deploy. `npm test` fails if a skill is malformed, breaks the authoring rules (under 500 lines, files linked one level deep, long references with a table of contents), or leaves a phase uncovered. `npm run eval:facilitator` runs the scenarios in `evals/facilitator/` against a live model, with the skills and without them.

Current limit: the story-map phase still runs the scripted session in `features/story-map/application/map-facilitation.ts`, even in live mode, so `mapping-user-stories` is loaded by the server but not yet reached from the screen. Editing it changes nothing visible until a later milestone connects that phase to the live facilitator.

Moving between phases in live mode: after a phase summary the facilitator offers the next phase, and the screen shows a 「進入下一階段」 button. The phase changes only when the expert taps it.

## Roadmap

Diagram layout is still being improved. Fit-to-view, reading order, arrow crossings, and whether each verb sits on its arrow are not yet at the quality of the published domain-story figures.

Also still open:

- Voice without a microphone or `AI_TRANSCRIBE_MODEL` uses a labeled demo line.
- In demo mode the host, the story-map questions, and the three helpers are scripted. A model is used only when live mode is fully configured.
- The third release row is shown even when it has no stories.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Acknowledgements

- [Domain Storytelling](https://domainstorytelling.org/) by Stefan Hofer and Henning Schwentner.
- [Example Mapping](https://cucumber.io/blog/bdd/example-mapping-introduction/) by Matt Wynne.
- [User Story Mapping](https://www.jpattonassociates.com/user-story-mapping/) by Jeff Patton.
- Facilitation rhythm inspired by Dean Peters’ [Product Manager Skills](https://github.com/deanpeters/Product-Manager-Skills), in particular the workshop-facilitation and user-story-mapping workshop notes.

## License

[MIT](LICENSE)

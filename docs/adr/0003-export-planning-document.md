# ADR 0003: Export a planning document from the workshop

- Status: proposed
- Date: 2026-12-16

## Context

The owner has to take a planning document from a workshop into a company meeting whose template is strict. The template asks for three parts:

1. A use case, an acceptance criterion, and a test case, each shown as a worked example and then listed in full.
2. Functional requirements and non-functional requirements.
3. Out-of-scope items.

Every item names the sentences it comes from. The sentence table stays the source of truth. The file the meeting pastes is Markdown, because Markdown pastes into chat and converts to Word. Testers also get the `.feature` files the workshop already knows how to build.

This ADR decides the shape. It does not add the export.

The export has to keep working in the browser, including the GitHub Pages build, which has no `/api` (`next.config.ts` lines 4-16). A later Teams or group-chat bot, with workshop state on a server, has to call the same function. The bot is not part of this ADR's build.

## What the code holds today

`Workshop` (`features/workshop/domain/workshop.ts` lines 15-32) is the aggregate. `buildArtifacts` (`features/artifacts/domain/documents.ts` lines 338-341) already turns it into `summary.md`, `backlog.md`, `backlog.csv`, `glossary.md`, `features/<workshop.id>.feature`, and `trace.csv`. The zip is packed in the browser (`features/artifacts/infrastructure/zip-archive.ts` lines 5-10) through the `ArtifactArchive` port (`features/artifacts/application/export-artifacts.ts` lines 5-16). The screen downloads that zip with no request (`features/artifacts/ui/ArtifactsScreen.tsx` lines 12-19 and 48-57).

Only `已確認` and `已同意` mean the expert agreed (`features/artifacts/domain/status.ts` lines 11-17). Anything else is still written out, and it is marked.

### Section to source

| Section | Source in the model | Status already defined | Trace |
| --- | --- | --- | --- |
| Use case | One `DomainStory` (`features/domain-story/domain/model.ts` lines 98-115). The flow is `Sentence.natural` in number order (lines 66-90). | None. A sentence has no agreed flag. | The sentence id on each step. |
| Acceptance criterion | One `EmRule` (`features/example-mapping/domain/model.ts` line 30). Its `ExampleCard` rows (lines 5-28) sit under it. | `ruleStatus`, `exampleStatus` (`features/artifacts/domain/status.ts` lines 34-42). | `ExampleMap.sentenceIds` (model line 37). Rules and examples do not have their own sentence ids. `buildTrace` copies the map's ids onto every rule and example (`features/traceability/domain/trace.ts` lines 94-116). |
| Test case | One `Scenario` (`features/scenarios/domain/model.ts` lines 4-25), rendered by `featureFile` (`features/scenarios/domain/gherkin.ts` lines 42-72). | `scenarioStatus` (`features/artifacts/domain/status.ts` lines 44-50). | `Scenario.sentenceIds`. Tags `@<sentenceId>` are written by `traceTags` (`gherkin.ts` lines 10-13). |
| Functional requirement | A system-supported `MapStep` (`features/story-map/domain/model.ts` lines 18-25) and each `UserStory` under it (lines 5-16). The story text is already 「身為…我想要…以便…」. The recipe in `.github/skills/facilitating-domain-storytelling/assets/requirement-template.md` lines 5-20 is this shape. `workshop-recipe.md` lines 25-33 says a sentence becomes that requirement. | `stepStatus`, `userStoryStatus` (`status.ts` lines 23-32). | `sourceSentenceIds` on the step and on the story. |
| Non-functional requirement | No field, no type, no skill step. | None. | None. |
| Out of scope | No out-of-scope type. The nearest list is `StoryMap.keptWithPeople` (model lines 42-43), shown on the map as 「先留在人身上，不進這張系統骨幹」 (`features/story-map/ui/MapScreen.tsx` lines 153-159). `buildArtifacts` does not read it. | None. The reason is free text. | `keptWithPeople.sentenceId`. |

Worked numbers from the seeded Alphorn workshop, so the meeting can see the mapping on real rows.

- Focus story `A6` (`features/workshop/domain/samples/alphorn.ts` lines 200-207 and 408) is the use-case example. `A6-1` through `A6-4` are all on `systemSupported` steps (lines 467-518). The spoken lines are the flow: 「業務員拿出一份新合約…」, 「業務員依價格、期數和利率，算出這份合約的月付。」, 「業務員把合約報給客戶。」, 「客戶簽名，把合約交回業務員。」 (lines 239, 255, 272, 280).
- The acceptance-criterion example is rule `R-inputs`, 「月付是用價格、租期和利率算出來的。」, with example `EX-midsize` (lines 577-600). The map's only sentence id is `A6-2` (line 574).
- The test-case example is scenario `SC-midsize` (lines 635-660). `buildFeatureFile` already writes it to `features/alphorn.feature` (`documents.ts` lines 275-286).
- The functional-requirement example is user story `US-calc` (lines 479-488), under step `ST-calc`, source sentence `A6-2`. Step `ST-fill` has the same kind of trace and an empty `stories` array (lines 467-472). The step is still a requirement. A supported activity becomes a kite-level requirement and a backbone step (`SKILL.md` lines 61-63). Under that step, the template allows sea level or fish level (`requirement-template.md` line 18). `UserStory` does not store which. `GoalLevel` lives on the picture's scope (`model.ts` lines 14 and 35-42), not on the requirement.
- `EX-midsize` never sets `agreed: true`. `exampleStatus` therefore returns `未標同意`, and `SC-midsize` follows it. A search of `features/` shows `agreed: true` only in tests. The first export will mark that example and that scenario `未標同意`.

### Gaps this ADR confirms

Non-functional requirements have nowhere to live. `Sentence` is an actor, a verb, and a work object (`model.ts` lines 66-90). `sentenceGrammarNotes` refuses a sentence that lacks those parts, and it refuses 「如果」 (`features/domain-story/domain/grammar.ts` lines 91-111). An annotation (`model.ts` lines 81-83) is free text for a premise, a complaint, or a business rule. `emCandidate` sends a rule to example mapping (`workshop-recipe.md` line 47). Nothing in the skills, the model, or the exporters classifies speed, security, or availability.

Out of scope has no settled capture either. Three existing lists are easy to misread as that section:

- `keptWithPeople` is a scope note with a reason. Alphorn uses it for another subdomain and for steps after the quote (`alphorn.ts` lines 556-563). Metropolis uses it both for 「這一輪先不做成系統功能」 and for rows whose reason says the question is still open (`metropolis.ts` lines 573-582, `M3-4` and `M3-5`). The export cannot tell those apart without reading the prose. This design does not parse the prose.
- `openQuestions` and red `EmQuestion` cards are unanswered questions. `DecisionTag` is who decides, `AGENT`, `USER`, or `OPEN` (`shared/kernel/decision-tag.ts` line 2). `openItems` already lists an `OPEN` question as not yet decided (`documents.ts` lines 72-75). `BoardAction` can edit a question, delete it, or turn it into a rule (`features/example-mapping/domain/board.ts` lines 15-24 and 77-84). The screen button is 「改成規則」 (`features/example-mapping/ui/ExampleScreen.tsx` line 316). There is no 「這一輪不做」.
- `splitDecision` records whether the board was split (`example-mapping/domain/model.ts` line 45). It is not a scope decision.
- Release slices from `planWorkshop` (`features/story-map/domain/plan.ts` lines 124-128) are later work that is still in the backlog. They are functional requirements with a release name. They are not out of scope.

Some sentences are on neither a system step nor a scope note. In Alphorn that is `A1-2`, `A1-3`, `A7-1`, `A7-2`, and `A7-3`. In Metropolis the whole of story `M1` is unplaced, and so are `M3-1` and `M3-2`. The map's `sourceStoryIds` are `M2` and `M3` (`metropolis.ts` line 500). A use case still includes those sentences, marked unplaced. Dropping them would hide source-of-truth lines.

A sentence also has no acceptance bit. Live mode can draw a proposed sentence before the expert accepts it (known gap in `AGENTS.md`). The use-case section therefore does not print `已確認` on a story. The status text is `記在句子表`.

Demo facilitation still does not write its chat sentences back onto the workshop (the same known gap). The export reads the aggregate. The seeded workshops export completely. A story that exists only in the demo chat does not.

## Two shapes

### Shape A, the one this ADR proposes

The planning file is a pure reading of the workshop, next to the other artifact builders. New state is added only where the model is actually missing a fact. The story map already owns system scope (`systemSupported`, `keptWithPeople`) and the requirements the recipe stores (`MapStep`, `UserStory`). Qualities and an explicit scope decision join that owner. The sentence, the rule, the example, and the scenario stay where they are. There is one way to read each section, and one place that stores each new fact.

### Shape B, set aside

Tag the sentence and the red card, which is the shortcut the two candidate ideas suggest.

```typescript
// on Sentence
qualityHint?: "speed" | "security" | "availability";

// on EmQuestion
disposition?: "open" | "not-this-time";
```

A keyword or a hint enum on `Sentence` asks the sentence type to hold a quality. The grammar above exists so that a sentence stays an activity. 「安全」 and 「可用性」 also occur in ordinary business speech, so a word list misses paraphrases and marks the wrong sentences. The facilitator is not allowed to infer a fact the expert did not accept.

A disposition on `EmQuestion` makes a question into a scope decision. `keptWithPeople` is already that decision's list, and it carries the sentence id. A second list would give the exporter two ways to say the system will not do a sentence. Setting the flag on an open card would present that card as a closed exclusion. The seeded cards, such as 「客戶已經有一份合約時，怎麼算？」 (`alphorn.ts` lines 602-605), are unanswered. They are not out of scope.

A third variant, a stored copy of every use case and requirement inside a new `planning` feature, was set aside for the same ownership reason. The copy and the sentence table would drift.

## Decision

1. Add `planning.md` to the artifact set. Keep every current file. Markdown is the meeting file. `features/<workshop.id>.feature` stays the downloadable Gherkin, one file for the workshop, still produced only by `buildFeatureFile`. The planning file points at that path. It does not invent a second Gherkin rendering.

2. Put the builder in the artifacts domain. It takes a `Workshop` and returns data plus Markdown. It uses the same escaping as the other files: `oneLine` and `cell` for Markdown, and the formula guard in `csvField` if a later slice adds a CSV (`features/artifacts/domain/format.ts` lines 4-28).

```typescript
export type PlanningStatus =
  | ItemStatus
  | "記在句子表"
  | "範圍註記"
  | "已排除"
  | "尚未決定";

export type PlanningItem = {
  id: string;
  parentId?: string;
  heading: string;
  lines: string[];
  status: PlanningStatus;
  sentenceIds: string[];
  level?: "風箏" | "海平面";
  release?: string;
};

export type PlanningDocument = {
  useCases: PlanningItem[];
  acceptanceCriteria: PlanningItem[];
  testCases: PlanningItem[];
  functionalRequirements: PlanningItem[];
  nonFunctionalRequirements: PlanningItem[];
  outOfScope: PlanningItem[];
};

export type StepPlace = "system" | "people" | "unplaced" | "conflict";

export function placeOfSentence(workshop: Workshop, sentenceId: string): StepPlace;

export function planningDocument(workshop: Workshop): PlanningDocument;

export function renderPlanningMarkdown(
  planning: PlanningDocument,
  workshop: Workshop,
  now: Date,
): string;

export function buildPlanningDocument(workshop: Workshop, now: Date): ArtifactFile;
```

`buildArtifacts` returns `summary.md`, then `planning.md`, then the files it returns today. The screen still opens the summary, because `files[0]` is what `ArtifactsScreen` shows first. The planning file is the next row, titled 規劃文件.

3. Fill the sections from the sources in the table above.

- **Use case.** One item per `DomainStory`. The focus story is rendered first, under the heading 例. Alphorn's focus is `A6`. Each step line is the sentence id, `natural`, and the place from `placeOfSentence`. `system` means the id is on a `systemSupported` step. `people` means it is in `keptWithPeople`, or on a step with `systemSupported: false`. `unplaced` means neither. `conflict` means both, and the same id is also listed under out of scope so the clash is visible. Seeded data has no conflict. Status is `記在句子表`. Another story linked by `RefinementLink` or `referenceStoryId` is named. It is not copied in, because that story is its own use case. The recipe points at a use-case diagram as a different picture (`workshop-recipe.md` line 48). This file does not draw that diagram.
- **Acceptance criterion.** One item per rule that is not rejected. Status is `ruleStatus`. Child items are the examples, status `exampleStatus`, with `given`, `when`, and `then` as the lines. Sentence ids are the map's `sentenceIds`. An empty `then` stays `結果未定`.
- **Test case.** One item per scenario. The lines are `given`, `when`, and `then`. Status is `scenarioStatus`. The first scenario whose sentences meet the focus story is the worked example. The section names `features/<workshop.id>.feature`.
- **Functional requirement.** One item per `systemSupported` step, level `風箏`, status `stepStatus`, parent of its stories. One child per `UserStory`, level `海平面`, status `userStoryStatus`. `release` is the slice name from `planWorkshop` (`步行骨架`, `第二次釋出`, `第三次釋出`). A step with no stories is still a requirement. A step with `systemSupported: false` is not a functional requirement.
- **Non-functional requirement.** The array is empty until a quality exists. The Markdown still has the heading, and one sentence: 這場還沒有記下非功能需求。 The file does not scan sentence text for 速度, 安全, or 可用性.
- **Out of scope.** One item per `keptWithPeople` row whose sentence exists, plus each sentence on a `systemSupported: false` step. While `decision` is absent, status is `範圍註記`. The heading is 不在範圍內. The intro says a `範圍註記` row is the map's scope note and is not a closed exclusion. Release-2 and release-3 stories stay in the functional section. `OPEN` questions stay out of this section.

The level words `風箏` and `海平面` are the recipe's names for where the item sits on the map. The file says that in one line. The expert did not set a separate level field.

4. Store the two missing facts on `StoryMap`, and only when a later slice needs them. Old saved workshops omit the fields. `JSON.parse` in `features/workshop/infrastructure/browser-workshop-store.ts` lines 12-17 keeps unknown JSON and leaves missing fields undefined, so readers treat them as absent.

```typescript
export type ScopeDecision = "with-people" | "not-this-round" | "undecided";

export type ScopeNote = {
  sentenceId: string;
  reason: string;
  decision?: ScopeDecision;
  questionId?: string;
};

export type QualityRequirement = {
  id: string;
  sentenceIds: string[];
  statement: string;
  proposed?: boolean;
};

// StoryMap gains:
//   keptWithPeople: ScopeNote[];   // today's { sentenceId, reason } plus optional decision
//   qualities?: QualityRequirement[];

export function decideScope(
  map: StoryMap,
  note: { sentenceId: string; decision: ScopeDecision; reason: string; questionId?: string },
): StoryMap;

export function excludeMappedQuestion(
  map: StoryMap,
  sentenceIds: readonly string[],
  note: { questionId: string; decision: "with-people" | "not-this-round"; reason: string },
): StoryMap;

export function recordQuality(map: StoryMap, quality: QualityRequirement): StoryMap;

export function acceptQuality(map: StoryMap, qualityId: string): StoryMap;
```

`decideScope` and `recordQuality` live in `features/story-map/domain/scope.ts`. The UI and the demo host call those functions. They do not write the fields themselves.

After `decision` exists, the planning file maps it as follows. `with-people` and `not-this-round` print `已排除`, with the decision in the line so the meeting can tell 「留在人身上」 from 「這一輪不做」. `undecided` prints `尚未決定` and moves to the open list, the same idea as `openItems`. Absent `decision` stays `範圍註記`, including every seeded row until a slice sets the field. `已排除` is not added to `SETTLED`. It is a settled exclusion, and it is not an agreed requirement.

A quality prints `主持人提議` while `proposed` is set, and `已確認` after `acceptQuality`. There is no speed, security, or availability enum. The statement is the expert's words. `sentenceIds` has at least one id.

5. Capture those facts as answers, not as a form, and not during the telling of the story.

The backbone phase already asks, once per activity, whether the new system does this (`SKILL.md` lines 61-63, phase tip in `features/facilitation/domain/phase.ts` line 10). That question gains four icon answers, using the `lucide-react` icons the UI already uses. Each icon is a button with a `title` tooltip and an `aria-label`. The button has no visible text. The labels are 「新系統要做這一件」, 「這一件留在人身上」, 「這一輪不做」, and 「這一件還沒決定」. The expert is answering the question already on screen. The expert does not need the pictogram grammar.

A quality the expert mentions mid-story is written as an annotation, which is the parking-lot move the skill already uses. The requirements phase already asks which notes become requirements (`SKILL.md` lines 70-73). There, the facilitator reads one note back and asks whether it is a quality the system must guarantee. Accept and dismiss are two icons, with tooltips 「記成非功能需求」 and 「先不記」. The statement is the words just read back. The expert does not pick a category and does not type a template.

A red card grows two extra answers beside the existing 「改成規則」 path: 「這一輪不做」 and 「留在人身上」. `applyBoard` only removes the question. `excludeMappedQuestion` writes one scope note per sentence id the caller passes, with `questionId` set. The caller is `excludeQuestion` in `features/example-mapping/application`, which passes that map's `sentenceIds`. A map with no sentence ids keeps the question. The card does not become out of scope because it exists. It becomes out of scope because the expert tapped the answer. Seeded open questions are left untouched. `example-mapping` does not import `story-map` from the board. `story-map` does not import `example-mapping`.

The live skill text changes in the same slice as the icons, so the model asks the question the buttons answer. Demo mode scripts the same question in the demo host. The export does not call `/api`.

6. Keep secrets out of the file. `planningDocument` and `renderPlanningMarkdown` may read the fields named in the section table, `map.statusNote`, `map.goal`, story scope, and the passage labels already returned by `sourcesFor` (`documents.ts` lines 54-57). They do not read `workshop.transcript` (`workshop.ts` lines 28-29). They do not read passage body text. They do not read environment variables, tokens, or model configuration. A test plants a unique token in the transcript and in a passage body and asserts that `planning.md` does not contain it.

7. Stay on the client, and stay callable from a future bot. The functions above import domain modules only. `ArtifactsScreen` calls them the same way it calls `buildArtifacts`. No new route, so `generateStaticParams` does not grow. No new port, and no new API route. A bot that holds a `Workshop` through some future `WorkshopStore` adapter (`features/workshop/application/workshop-store.ts` lines 3-10) calls `renderPlanningMarkdown` and posts the string. It uses `ArtifactArchive` only when the chat can take a zip.

Module map for the slices that follow:

| Path | Change |
| --- | --- |
| `features/artifacts/domain/planning.ts` | The types and functions in decision 2. |
| `features/artifacts/domain/documents.ts` | `buildArtifacts` includes `planning.md`. |
| `features/story-map/domain/model.ts` | `ScopeNote.decision`, `questionId`, `qualities`. |
| `features/story-map/domain/scope.ts` | `decideScope`, `excludeMappedQuestion`, `recordQuality`, `acceptQuality`. |
| `features/story-map/ui` and `features/example-mapping/ui` | Icon answers. |
| `features/facilitation` | Demo host and skill wording for the same questions. |
| `features/example-mapping/domain/board.ts` | `exclude-question` removes the question from the board. |
| `features/example-mapping/application/exclude-question.ts` | Passes the map's sentence ids to `excludeMappedQuestion`. |

`story-map` does not import `artifacts`. The planning file does not become a second store.

## Slices

Each slice is one change, verifiable on its own. Slice 1 is the only slice that reads data the workshop already stores. Calls 1, 2, and 3 below change what that file is allowed to claim, so they are answered before slice 1 merges. Slices 2 to 4 wait on the decisions above.

### Slice 1. Planning file from data the workshop already stores

`planning.ts` plus one line in `buildArtifacts`. No new fields. The non-functional section is the empty sentence. Out-of-scope rows are `範圍註記`.

Tests in `planning.test.ts`, on both seeded workshops:

- Every sentence id on every item exists on a story.
- Alphorn's worked use case is `A6`, and `A6-2` is place `system`.
- `A1-2` is place `unplaced` and still appears in the `A1` use case.
- `R-inputs` is an acceptance criterion traced only to `A6-2`. `EX-midsize` is `未標同意`.
- `SC-midsize` is a test case traced to `A6-2`, and the Markdown names `features/alphorn.feature`.
- `US-calc` is a `海平面` requirement under `ST-calc`. `ST-fill` is present even though `stories` is empty.
- A Metropolis user story tagged `OPEN` is `待確認`. A `USER` story on that draft map is `草案`, because `userStoryStatus` checks the tag before the draft flag (`status.ts` lines 23-26) and the map status is `awaiting-confirmation` (`metropolis.ts` line 501).
- `keptWithPeople` rows appear as `範圍註記`. No release-2 title appears in the out-of-scope section.
- The non-functional array is empty, and the Markdown contains the empty-section sentence.
- The planted transcript token and passage-body token are absent.
- A `natural` value that starts with `=` or contains a pipe is escaped.

Update `features/artifacts/domain/documents.test.ts` lines 46-54 so the path list includes `planning.md` second. Update `e2e/artifacts.spec.ts` line 13 from six files to seven, and assert the downloaded `planning.md` contains `A6-2`. The default preview stays the summary.

Confirm the new test can fail by breaking one assertion on purpose, then restore it.

### Slice 2. Explicit scope decision

Add `ScopeNote.decision` and `decideScope`. Do not reclassify the seeded notes by reading their reasons. Those notes stay without `decision`, and the file keeps printing `範圍註記`, until the owner sets each one. Icon answers sit on the backbone question. The demo host records an answer without `/api`.

Tests build a small map in the test. A `not-this-round` note renders `已排除` and is absent from the functional list. An `undecided` note renders `尚未決定` and is absent from the `已排除` list. The icon button's accessible name is the `aria-label`. A workshop object with no `decision` still renders `範圍註記`.

### Slice 3. Qualities the expert accepted

Add `QualityRequirement`, `recordQuality`, and `acceptQuality`. The requirements-phase question and the two icons. A proposed quality is `主持人提議` and is not `已確認`. After accept, the non-functional section shows the statement and the sentence ids. Demo host has one scripted proposal so Pages mode can show the path. No keyword scan.

Tests: accepting a statement moves it to `已確認`. Dismissing writes nothing. A quality with an empty `sentenceIds` is rejected by `recordQuality`. The Markdown contains no sentence the expert did not accept.

### Slice 4. An answered red card can exclude work

The new board action, the two icons, `excludeQuestion`, and `questionId` on the scope note. Existing `OPEN` cards stay open.

Tests: tapping the answer removes the question from `openItems` and adds one scope note per sentence id on that map. A map with an empty `sentenceIds` keeps the question and writes no note. Loading the seeded Alphorn board does not exclude anything by itself.

## Open calls

These are the choices this ADR does not lock. The recommendation is the default a later slice will use if the meeting does not overturn it.

1. Does 「不在範圍內」 in the company template mean 「the system will not do this」, or 「not in this release」? This ADR uses the first meaning. Later releases stay functional requirements, with the release name on the row. If the template means the second, slice 1's out-of-scope section is the wrong list, and the slice should not merge until this is settled.

2. May a `範圍註記` row, including Metropolis `M3-4` and `M3-5`, appear under the heading 不在範圍內 before anyone marks it `已排除`? This ADR keeps the row, with that status and an intro sentence, so the note is not lost and is not presented as closed. A meeting that treats every row under the heading as a commitment should wait for slice 2, or drop those two Metropolis rows from the section in slice 1.

3. Is an empty 非功能需求 section acceptable in the first file? This ADR prints the heading and the sentence that no quality has been recorded. A template that forbids an empty section has to wait for slice 3, and the expert has to accept at least one quality.

4. 「這一輪不做」 is out of scope for this document, and it does not become a release slice. Say if those items should instead be functional requirements on `第三次釋出`.

5. Must every quality name at least one sentence? This ADR says yes. A workshop-wide quality would name the sentences it constrains. There is no quality with zero sentences.

6. The seeded Alphorn example `EX-midsize`, and scenario `SC-midsize`, will export as `未標同意` until someone sets `agreed`. Say if the sample data should be updated so a demo of the file shows `已同意`. That update is a data change, separate from the builder.

7. The file is Traditional Chinese, and the headings carry the template tokens, as in 用例（UC）. Say if the meeting needs English headings instead.

Slice 1 can merge with calls 4, 5, 6, and 7 left at the defaults. Calls 1, 2, and 3 change what slice 1 is allowed to claim. They should be answered before that slice merges.

## Consequences

- The meeting can take `planning.md` from a seeded workshop as soon as slice 1 exists, with the status column doing the work that missing fields cannot do.
- Functional requirements, acceptance criteria, and test cases stay derived. Editing a sentence, a rule, or a scenario changes the file on the next render. There is no second copy to update.
- Slice 2 adds an optional `decision` on the scope notes the map already stores. Slice 3 adds an optional `qualities` list. The map screen does not have to draw qualities on the backbone. The planning file is where they are read.
- `已排除` must stay out of `SETTLED`, or an exclusion will read as an agreed requirement in the summary and the backlog.
- Pages and a future bot share the builder. A bot-only endpoint would break the static demo, so the builder does not move behind `/api`.
- The known sentence-acceptance gap remains. Use cases stay `記在句子表` until a sentence has its own agreed flag. This ADR does not add that flag.

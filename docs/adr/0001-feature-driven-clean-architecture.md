# ADR 0001: Feature-driven Clean Architecture

- Status: accepted
- Date: 2026-12-06

## Context

Talespec started with code grouped by kind (`lib/domain`, `lib/ai`, `components`). The project's principles call for Clean Architecture, Domain-Driven Design, and a feature-driven layout, and several AI agents change the code at the same time, so the rules have to be checked by tools rather than remembered.

## Decision

1. **One folder per feature, four layers inside.** `features/<feature>/{domain,application,infrastructure,ui}`. `shared/{kernel,ui,infrastructure}` sits below every feature. `app/` is the composition root.
2. **Features.** `workshop`, `domain-story`, `story-map`, `example-mapping`, `scenarios`, `traceability`, `requirement-sources`, `artifacts`, `facilitation`. The aggregate is called `workshop`, matching the `Workshop` type and the `/w/[workshopId]` URLs; the UI labels the workshop picker 工作區. Uploaded requirement sources belong to the workshop they inform, because passage ids and traces only have meaning inside one workshop. A container above workshops would be a new aggregate, not a rename.
3. **Models per feature, one aggregate root.** Each feature's `domain/model.ts` holds its own types and imports no `Workshop`. `workshop/domain/workshop.ts` composes them into the `Workshop` aggregate. `DecisionTag`, used by several features, lives in `shared/kernel`.
4. **Ports and adapters for every external call.** The application layer declares the port; infrastructure implements it; `app/` chooses the adapter.

   | Port | Adapter | Wired in |
   | --- | --- | --- |
   | `WorkshopStore` | browser local storage | `app/providers.tsx` |
   | `UiPreferenceStore` | browser local storage (hidden tips) | `app/providers.tsx` |
   | `FacilitatorGateway` | HTTP to `/api/ai-status`, `/api/facilitate` (reply, proposals, optional next-phase offer) | `app/providers.tsx` |
   | `SpeechToText` | HTTP to `/api/transcribe` | `app/providers.tsx` |
   | `SourceImporter` with `SlideReader` | `.pptx` reader (fflate, in the browser) | `app/providers.tsx` |
   | `ArtifactArchive` | zip (fflate, in the browser) | `app/providers.tsx` |
   | `SkillSource` | `.github/skills` on disk (`SKILL.md` plus `references/` and `assets/`) | `app/api/facilitate` |
   | `FacilitatorModel` | AI SDK agent with the `proposeSentence` (grammar-checked), `proposeNextPhase` (an offer the expert accepts on screen) and `readSkillFile` tools | `app/api/facilitate` |
   | `WritingModel` | AI SDK text generation | `app/api/assist` |
   | `Transcriber` | AI SDK transcription | `app/api/transcribe` |

5. **Device input stays in the UI.** Microphone capture, `MediaRecorder`, and browser speech recognition are part of the screen's interaction, like pointer events, so they live in `facilitation/ui`. Network, storage, and models never do.
6. **Enforced, not advised.** `eslint.config.mjs` encodes the layer rules, a package allow-list for inner layers (`zod`, `yaml`), bans on network and storage globals outside infrastructure, layer-folder-only imports (no barrels), no parent paths, no import cycles, and no disabling of these rules in comments. `architecture.test.ts` proves each rule fires and checks the folder layout.

## Consequences

- A change usually stays inside one feature folder, which suits several agents working at once.
- Adding an external service means a port, an adapter, and a line in a composition root. That is more files than a direct call, by design.
- **Known coupling.** Several domain services take the whole `Workshop` (`story-map/domain/plan.ts`, `traceability/domain/trace.ts`, `example-mapping/domain/board.ts`, `domain-story/domain/hierarchy.ts`, `requirement-sources/domain/review.ts`), while `Workshop` is built from those features' models. There is no module cycle, but the features cannot evolve fully independently. When one of these services next changes, give it a narrow input type (only the parts of the workshop it reads) instead of `Workshop`.

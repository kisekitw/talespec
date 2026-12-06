import type { DomainStory, RefinementLink } from "@/features/domain-story/domain/model";
import type { ExampleMap } from "@/features/example-mapping/domain/model";
import type { RequirementSource } from "@/features/requirement-sources/domain/model";
import type { Scenario } from "@/features/scenarios/domain/model";
import type { StoryMap } from "@/features/story-map/domain/model";

/** The workshop aggregate: everything one workshop produced, all traceable to its sentences. */

export type ChatMessage = {
  id: string;
  role: "moderator" | "expert";
  text: string;
};

export type Workshop = {
  id: string;
  title: string;
  titleEn: string;
  blurb: string;
  persona: string;
  goal: string;
  focusStoryId: string;
  stories: DomainStory[];
  map: StoryMap;
  exampleMaps: ExampleMap[];
  scenarios: Scenario[];
  refinements: RefinementLink[];
  /** Transcript of the finished demo session. */
  transcript: ChatMessage[];
  /** Requirement material the provider uploaded. Absent in workshops saved before uploads existed. */
  sources?: RequirementSource[];
};

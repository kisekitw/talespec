import type { ExampleCard, ExampleMap, EmQuestion, EmRule } from "@/features/example-mapping/domain/model";
import type { Scenario } from "@/features/scenarios/domain/model";
import type { Workshop } from "@/features/workshop/domain/workshop";

export type BoardAction =
  | { type: "edit-story"; story: string; storyDetail: string }
  | { type: "add-rule"; rule: EmRule }
  | { type: "edit-rule"; id: string; text: string }
  | { type: "delete-rule"; id: string }
  | { type: "reorder-rules"; ids: string[] }
  | { type: "add-example"; example: ExampleCard }
  | { type: "edit-example"; id: string; patch: Partial<ExampleCard> }
  | { type: "delete-example"; id: string }
  | { type: "move-example"; id: string; ruleId: string }
  | { type: "add-question"; question: EmQuestion }
  | { type: "edit-question"; id: string; text: string }
  | { type: "delete-question"; id: string }
  | { type: "question-to-rule"; id: string; ruleId: string }
  | { type: "agree-example"; id: string; agreed: boolean }
  | { type: "accept"; id: string }
  | { type: "reject"; id: string };

export function applyBoard(map: ExampleMap, action: BoardAction): ExampleMap {
  switch (action.type) {
    case "edit-story":
      return { ...map, story: action.story, storyDetail: action.storyDetail };
    case "add-rule":
      return { ...map, rules: [...map.rules, action.rule] };
    case "edit-rule":
      return { ...map, rules: map.rules.map((rule) => (rule.id === action.id ? { ...rule, text: action.text } : rule)) };
    case "delete-rule":
      return {
        ...map,
        rules: map.rules.filter((rule) => rule.id !== action.id),
        examples: map.examples.filter((example) => example.ruleId !== action.id),
      };
    case "reorder-rules": {
      const byId = new Map(map.rules.map((rule) => [rule.id, rule]));
      const next = action.ids.map((id) => byId.get(id)).filter((rule): rule is EmRule => Boolean(rule));
      const rest = map.rules.filter((rule) => !action.ids.includes(rule.id));
      return { ...map, rules: [...next, ...rest] };
    }
    case "add-example":
      return { ...map, examples: [...map.examples, action.example] };
    case "edit-example":
      return {
        ...map,
        examples: map.examples.map((example) => (example.id === action.id ? { ...example, ...action.patch, id: example.id } : example)),
      };
    case "delete-example":
      return { ...map, examples: map.examples.filter((example) => example.id !== action.id) };
    case "move-example":
      return {
        ...map,
        examples: map.examples.map((example) => (example.id === action.id ? { ...example, ruleId: action.ruleId } : example)),
      };
    case "add-question":
      return { ...map, questions: [...map.questions, action.question] };
    case "edit-question":
      return {
        ...map,
        questions: map.questions.map((question) => (question.id === action.id ? { ...question, text: action.text } : question)),
      };
    case "delete-question":
      return { ...map, questions: map.questions.filter((question) => question.id !== action.id) };
    case "question-to-rule": {
      const question = map.questions.find((item) => item.id === action.id);
      if (!question) return map;
      return {
        ...map,
        questions: map.questions.filter((item) => item.id !== action.id),
        rules: [...map.rules, { id: action.ruleId, text: question.text, proposed: false }],
      };
    }
    case "agree-example":
      return {
        ...map,
        examples: map.examples.map((example) => (example.id === action.id ? { ...example, agreed: action.agreed } : example)),
      };
    case "accept":
      return {
        ...map,
        rules: map.rules.map((rule) => (rule.id === action.id ? { ...rule, proposed: false } : rule)),
        examples: map.examples.map((example) => (example.id === action.id ? { ...example, proposed: false } : example)),
        questions: map.questions.map((question) => (question.id === action.id ? { ...question, proposed: false } : question)),
      };
    case "reject":
      return {
        ...map,
        rules: map.rules.filter((rule) => !(rule.id === action.id && rule.proposed)),
        examples: map.examples.filter((example) => !(example.id === action.id && example.proposed)),
        questions: map.questions.filter((question) => !(question.id === action.id && question.proposed)),
      };
    default:
      return map;
  }
}

export type BoardHistory = { past: ExampleMap[]; present: ExampleMap };

export function pushBoard(history: BoardHistory, action: BoardAction): BoardHistory {
  return { past: [...history.past, history.present], present: applyBoard(history.present, action) };
}

export function undoBoard(history: BoardHistory): BoardHistory {
  const previous = history.past.at(-1);
  if (!previous) return history;
  return { past: history.past.slice(0, -1), present: previous };
}

/** A facilitator suggestion stays visually distinct until a person accepts it. */
export function proposeNote(map: ExampleMap, id: string): BoardAction {
  return {
    type: "add-question",
    question: {
      id,
      tag: "AGENT",
      proposed: true,
      text: "主持人暫記：這個例子若和規則不合，先留在紅卡，等領域專家說了再改成規則。",
    },
  };
}

export function syncScenarios(scenarios: Scenario[], maps: ExampleMap[]): Scenario[] {
  const examples = new Map(maps.flatMap((map) => map.examples.map((example) => [example.id, example] as const)));
  return scenarios.flatMap((scenario) => {
    if (!scenario.exampleId) return [scenario];
    const example = examples.get(scenario.exampleId);
    if (!example) return [];
    return [
      {
        ...scenario,
        title: example.title,
        prose: example.prose,
        headers: example.headers,
        rows: example.row ? [example.row] : undefined,
        given: example.given,
        when: example.when,
        then: example.then,
        concrete: example.concrete ?? scenario.concrete,
        ruleIds: [example.ruleId],
      },
    ];
  });
}

export function applyBoardToWorkshop(workshop: Workshop, mapId: string, action: BoardAction): Workshop {
  const exampleMaps = workshop.exampleMaps.map((map) => (map.id === mapId ? applyBoard(map, action) : map));
  return { ...workshop, exampleMaps, scenarios: syncScenarios(workshop.scenarios, exampleMaps) };
}

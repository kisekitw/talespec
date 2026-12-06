import { describe, expect, it } from "vitest";
import { diagramTitle, reviewGrammar } from "@/features/domain-story/domain/grammar";
import { boxesOverlap, labelClearsNames, layoutDiagram } from "@/features/domain-story/ui/diagram-layout";
import { workshops } from "@/features/workshop/domain/catalog";
import { guideOpening, guideReply } from "@/features/facilitation/application/demo-host";
import { FACILITATION_PHASES } from "@/features/facilitation/domain/phase";

describe("pictographic grammar on the laid-out diagram", () => {
  it("gives every demo story one actor node, numbered activities, and unnumbered receiver arrows", async () => {
    for (const workshop of workshops) {
      for (const story of workshop.stories) {
        const notes = reviewGrammar(story);
        expect(notes.filter((note) => note.severity === "attention"), story.id).toEqual([]);
        expect(diagramTitle(story)).toContain(story.scope.pointInTime);
        expect(diagramTitle(story)).toContain(story.scope.purity);
        expect(diagramTitle(story)).toContain(story.scope.granularityLabel);
        if (story.sentences.some((sentence) => sentence.differs)) expect(story.colorLegend).toBeTruthy();

        const diagram = await layoutDiagram(story);
        const actors = diagram.nodes.filter((node) => node.kind === "actor");
        expect(actors).toHaveLength(story.actors.length);
        expect(new Set(actors.map((node) => node.id)).size).toBe(actors.length);

        for (let i = 0; i < diagram.nodes.length; i += 1) {
          for (let j = i + 1; j < diagram.nodes.length; j += 1) {
            expect(boxesOverlap(diagram.nodes[i]!, diagram.nodes[j]!), `${story.id} ${diagram.nodes[i]!.id} overlaps ${diagram.nodes[j]!.id}`).toBe(false);
          }
        }
        for (const edge of diagram.edges) {
          for (const node of diagram.nodes) {
            expect(labelClearsNames(edge, node), `${story.id} ${edge.label} on ${node.name}`).toBe(true);
          }
          if (edge.label) {
            expect(edge.labelX, story.id).toBeGreaterThanOrEqual(0);
            expect(edge.labelY, story.id).toBeGreaterThanOrEqual(0);
            expect(edge.labelX + edge.labelW, `${story.id} ${edge.label}`).toBeLessThanOrEqual(diagram.width);
            expect(edge.labelY + edge.labelH, `${story.id} ${edge.label}`).toBeLessThanOrEqual(diagram.height);
          }
        }

        for (const sentence of story.sentences) {
          const activity = diagram.edges.find((edge) => edge.id === `${sentence.id}-verb`);
          expect(activity?.number, sentence.id).toBe(sentence.number);
          expect(activity?.label, sentence.id).toBe(sentence.verb);
          if (sentence.receiverId) {
            const receiver = diagram.edges.find((edge) => edge.id === `${sentence.id}-to`);
            expect(receiver?.number, sentence.id).toBeUndefined();
            expect(receiver?.label, sentence.id).toBe(sentence.receiverPrep ?? "給");
          }
          if (sentence.annotation) {
            expect(diagram.nodes.some((node) => node.id === `note:${sentence.id}`)).toBe(true);
          }
          const actorNode = diagram.nodes.find((node) => node.id === sentence.actorId);
          const objectNode = diagram.nodes.find((node) => node.id === sentence.objectId);
          expect(actorNode && objectNode).toBeTruthy();
          if (actorNode && objectNode) {
            const distance = Math.hypot(
              actorNode.x + actorNode.width / 2 - (objectNode.x + objectNode.width / 2),
              actorNode.y + 30 - (objectNode.y + 30),
            );
            expect(distance, `${sentence.id} chain`).toBeLessThan(380);
          }
          expect(sentence.verb).not.toMatch(/如果|若是|假如/);
        }
      }
    }
  });
});

describe("facilitation follows the book recipe", () => {
  it("walks scope and all five recipe steps for both workshops", () => {
    for (const workshop of workshops) {
      const full = workshop.stories.find((story) => story.id === workshop.focusStoryId)!;
      const seen = new Set<string>([guideOpening(workshop.id).phase]);
      const order = FACILITATION_PHASES.map((phase) => phase.id);
      let cursor = 0;
      let step = 0;
      let suggestions = guideOpening(workshop.id).suggestions;
      for (let guard = 0; guard < 40; guard += 1) {
        const label = suggestions[0]?.label;
        if (!label) break;
        const reply = guideReply(workshop, step, label, full);
        expect(reply.held, `${workshop.id} ${label}`).toBe(false);
        const index = order.indexOf(reply.phase);
        expect(index, `${workshop.id} ${reply.phase}`).toBeGreaterThanOrEqual(cursor);
        cursor = index;
        seen.add(reply.phase);
        step = reply.step;
        suggestions = reply.suggestions;
        if (reply.enterStoryMap || reply.done) break;
      }
      for (const phase of FACILITATION_PHASES) expect(seen.has(phase.id), `${workshop.id} ${phase.id}`).toBe(true);
    }
  });
});

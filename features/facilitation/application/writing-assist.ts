import type { FacilitationPhase } from "@/features/facilitation/domain/phase";
import {
  helpPhrase,
  plainLanguage,
  sharpen,
  type HelpResult,
  type SharpenResult,
} from "@/features/facilitation/application/writing-helpers";

export type WritingHelpKind = "sharpen" | "plain" | "help";
export type WritingHelpRequest = { kind: WritingHelpKind; phase: FacilitationPhase; text: string };

/** A model that helps the expert say something more clearly. */
export interface WritingModel {
  rewrite(request: WritingHelpRequest): Promise<string>;
}

export type WritingHelp = (SharpenResult | HelpResult | { text: string }) &
  ({ mode: "demo" } | { mode: "live"; modelText: string });

/**
 * The scripted helpers always answer; a live model, when there is one, adds
 * its own wording on top. A model failure falls back to the scripted answer.
 */
export async function assistWriting(deps: { model: WritingModel | null }, request: WritingHelpRequest): Promise<WritingHelp> {
  const local =
    request.kind === "sharpen"
      ? sharpen(request.text)
      : request.kind === "plain"
        ? { text: plainLanguage(request.text) }
        : helpPhrase(request.phase, request.text);
  if (!deps.model) return { mode: "demo", ...local };
  try {
    return { mode: "live", ...local, modelText: await deps.model.rewrite(request) };
  } catch {
    return { mode: "demo", ...local };
  }
}

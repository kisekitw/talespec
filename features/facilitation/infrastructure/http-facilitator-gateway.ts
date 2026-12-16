import type { FacilitatorGateway } from "@/features/facilitation/application/facilitator-gateway";
import type { FacilitatorTurn } from "@/features/facilitation/application/facilitator-turn";
import { isFacilitationPhase } from "@/features/facilitation/domain/phase";
import { proposedSentenceSchema } from "@/features/facilitation/domain/proposal";

/** Talks to this app's own /api routes. */
export function createHttpFacilitatorGateway(fetcher: typeof fetch = (...args) => fetch(...args)): FacilitatorGateway {
  return {
    async liveAvailable() {
      try {
        const response = await fetcher("/api/ai-status");
        const status = (await response.json()) as { mode?: string };
        return status.mode === "live";
      } catch {
        return false;
      }
    },
    async facilitate(input) {
      try {
        const response = await fetcher("/api/facilitate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(input),
        });
        if (!response.ok) return null;
        const payload = (await response.json()) as Partial<FacilitatorTurn> & { proposals?: unknown };
        const proposals = Array.isArray(payload.proposals)
          ? payload.proposals.flatMap((item) => {
              const parsed = proposedSentenceSchema.safeParse(item);
              return parsed.success ? [parsed.data] : [];
            })
          : [];
        const turn: FacilitatorTurn = { say: payload.say ?? "", proposals };
        return isFacilitationPhase(payload.advance) ? { ...turn, advance: payload.advance } : turn;
      } catch {
        return null;
      }
    },
  };
}

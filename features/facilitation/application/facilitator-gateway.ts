import type { FacilitatorTurn, FacilitatorTurnInput } from "@/features/facilitation/application/facilitator-turn";

/**
 * What the facilitation screen needs from the server. Every call degrades to
 * the demo host: a null result means "use the scripted facilitator instead".
 */
export interface FacilitatorGateway {
  /** True when a live model is configured. */
  liveAvailable(): Promise<boolean>;
  /** One live facilitator turn, or null when the server cannot run one. */
  facilitate(input: FacilitatorTurnInput): Promise<FacilitatorTurn | null>;
}

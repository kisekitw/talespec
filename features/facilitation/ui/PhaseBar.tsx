import { FACILITATION_PHASES, type FacilitationPhase } from "@/features/facilitation/domain/phase";

export function PhaseBar({ phase }: { phase: FacilitationPhase }) {
  const current = FACILITATION_PHASES.findIndex((item) => item.id === phase);
  return (
    <ol data-testid="phase-indicator" className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
      {FACILITATION_PHASES.map((item, index) => {
        const state = index < current ? "done" : index === current ? "current" : "later";
        return (
          <li
            key={item.id}
            aria-current={state === "current" ? "step" : undefined}
            data-state={state}
            className={`rounded-md border px-2 py-1.5 text-sm leading-6 ${
              state === "current"
                ? "border-[#10069F] bg-[#E9EBFA] font-semibold text-[#10069F]"
                : state === "done"
                  ? "border-[#DBDAF1] bg-[#F6F8F9] text-[#2B2A3E]"
                  : "border-[#DBDAF1] bg-white text-[#555464]"
            }`}
          >
            <span className="font-medium">{index + 1}. {item.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

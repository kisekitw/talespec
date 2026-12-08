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
            className={`rounded-md border px-2 py-1.5 text-xs ${
              state === "current"
                ? "border-[#1570EF] bg-blue-50 text-[#175CD3]"
                : state === "done"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-500"
            }`}
          >
            <span className="font-medium">{index + 1}. {item.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

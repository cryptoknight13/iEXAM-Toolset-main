import type { M1StepState } from "@/modes/acg/lib/api";

const STEPS = ["solutions", "validation", "explanations", "cves"] as const;
type StepName = (typeof STEPS)[number];

interface Props {
  steps: Record<StepName, M1StepState>;
}

export function AnalysisProgress({ steps }: Props) {
  return (
    <ul className="space-y-2">
      {STEPS.map((name) => {
        const step = steps[name];
        const icon =
          step.status === "completed"
            ? "✓"
            : step.status === "started"
              ? "…"
              : step.status === "error"
                ? "✗"
                : "○";
        const colorClass =
          step.status === "error"
            ? "text-destructive"
            : step.status === "completed"
              ? "text-primary"
              : "text-muted-foreground";
        return (
          <li key={name} className="flex flex-col gap-1">
            <div className={`flex items-center gap-2 text-sm ${colorClass}`}>
              <span aria-hidden="true">{icon}</span>
              <span className="font-medium">{name}</span>
            </div>
            {step.status === "error" && step.stderr_tail && (
              <pre className="text-xs bg-destructive/10 text-destructive rounded p-2 whitespace-pre-wrap">
                {step.stderr_tail}
              </pre>
            )}
          </li>
        );
      })}
    </ul>
  );
}

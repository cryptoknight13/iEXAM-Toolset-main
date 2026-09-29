import type { M2StepState } from "@/modes/acg/lib/api";

interface Props<S extends string> {
  steps: Record<S, M2StepState>;
  stepOrder: readonly S[];
  title?: string;
}

export function AnalysisProgress<S extends string>({
  steps,
  stepOrder,
  title,
}: Props<S>) {
  return (
    <section className="space-y-2">
      {title && <h3 className="text-sm font-semibold">{title}</h3>}
      <ul className="space-y-2">
        {stepOrder.map((name) => {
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
    </section>
  );
}

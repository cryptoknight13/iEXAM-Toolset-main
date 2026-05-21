import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import type { M2InitialPlanData, M2PlanStep } from "@/modes/acg/lib/api";

interface Props {
  data: M2InitialPlanData | undefined;
  isLoading: boolean;
  error: { message: string } | null;
  explanation: string | null;
  explanationLoading: boolean;
  explanationError: string | null;
  onExplain: () => void;
  onContinue: () => void;
}

export function InitialPlanReview({
  data,
  isLoading,
  error,
  explanation,
  explanationLoading,
  explanationError,
  onExplain,
  onContinue,
}: Props) {
  if (isLoading) {
    return (
      <p className="text-sm text-muted-foreground inline-flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading initial plan…
      </p>
    );
  }
  if (error) {
    return (
      <p className="text-sm text-destructive">
        Failed to load initial plan: {error.message}
      </p>
    );
  }
  if (!data) return null;

  const steps: M2PlanStep[] = data.steps;
  return (
    <div className="space-y-4">
      <section className="rounded-md border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Initial Plan</h2>
        {steps.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Planner produced no actions.
          </p>
        ) : (
          <ol className="rounded border bg-muted/30 p-3 text-[11px] leading-relaxed space-y-1 list-decimal list-inside">
            {steps.map((s, idx) => (
              <li key={s.index ?? idx} className="font-mono break-all">
                {s.action}
              </li>
            ))}
          </ol>
        )}
        {typeof data.cost === "number" && (
          <div className="border-t pt-2 text-xs font-mono">
            <span className="text-muted-foreground">Cost:</span>{" "}
            <span className="font-semibold">{data.cost}</span>
            <span className="text-muted-foreground"> · Steps:</span>{" "}
            <span className="font-semibold">{steps.length}</span>
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          The graph above highlights this initial plan&apos;s path.
        </p>
      </section>

      <section className="rounded-md border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Plan explanation</h3>
          <button
            type="button"
            onClick={onExplain}
            disabled={explanationLoading || steps.length === 0}
            className="inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
          >
            {explanationLoading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Sparkles className="h-3 w-3" />
            )}
            {explanation ? "Regenerate" : "Generate explanation"}
          </button>
        </div>
        {explanationError && (
          <p className="text-xs text-destructive">{explanationError}</p>
        )}
        {explanation ? (
          <pre className="text-sm whitespace-pre-wrap bg-muted/30 rounded-md p-3">
            {explanation}
          </pre>
        ) : (
          <p className="text-xs text-muted-foreground">
            Optional — generates an LLM walk-through of the plan.
          </p>
        )}
      </section>

      <section className="flex items-center gap-3">
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Continue to heuristic selection
          <ArrowRight className="h-3 w-3" />
        </button>
      </section>
    </div>
  );
}

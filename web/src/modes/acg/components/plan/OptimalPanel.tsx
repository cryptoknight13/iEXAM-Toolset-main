import { Loader2, PlayCircle, Sparkles } from "lucide-react";
import {
  useCachedExplanation,
  useGenerateExplanation,
  useOptimalPlan,
  useRunOptimalPlan,
} from "@/modes/acg/lib/api";
import type { PlanResult } from "@/modes/acg/lib/schemas";

export interface OptimalPanelProps {
  pddlReady: boolean;
  currentGoal: string | null;
}

export function OptimalPanel({ pddlReady, currentGoal }: OptimalPanelProps) {
  const lastPlan = useOptimalPlan(pddlReady);
  const runPlan = useRunOptimalPlan();
  const cachedExplanation = useCachedExplanation(pddlReady);
  const generateExplanation = useGenerateExplanation();

  const planReady = lastPlan.data !== undefined && !lastPlan.isError;
  const planMatchesGoal = planReady && lastPlan.data!.goal === currentGoal;

  return (
    <div className="space-y-6">
      <section className="rounded-md border bg-card p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PlayCircle className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Optimal plan</h2>
          </div>
          <button
            type="button"
            disabled={!currentGoal || runPlan.isPending}
            onClick={() => runPlan.mutate()}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {runPlan.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
            {planMatchesGoal ? "Re-run planner" : "Run planner"}
          </button>
        </div>
        {!currentGoal && (
          <p className="text-xs text-muted-foreground">
            Set a goal above before running the planner.
          </p>
        )}
        {runPlan.error && (
          <p className="text-xs text-destructive">{runPlan.error.message}</p>
        )}
        {planReady && (
          <PlanView
            plan={lastPlan.data!}
            stale={!planMatchesGoal && currentGoal !== null}
            currentGoal={currentGoal}
          />
        )}
      </section>

      {planMatchesGoal && (
        <section className="rounded-md border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold">LLM explanation</h2>
            </div>
            <button
              type="button"
              disabled={generateExplanation.isPending}
              onClick={() => generateExplanation.mutate()}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {generateExplanation.isPending && (
                <Loader2 className="h-3 w-3 animate-spin" />
              )}
              {cachedExplanation.data ? "Regenerate" : "Generate explanation"}
            </button>
          </div>
          <ExplanationView
            text={generateExplanation.data?.text ?? cachedExplanation.data?.text ?? null}
            model={
              generateExplanation.data?.model ?? cachedExplanation.data?.model ?? null
            }
            error={generateExplanation.error?.message ?? null}
            loading={generateExplanation.isPending}
          />
        </section>
      )}
    </div>
  );
}

function PlanView({
  plan,
  stale,
  currentGoal,
}: {
  plan: PlanResult;
  stale: boolean;
  currentGoal: string | null;
}) {
  return (
    <div className="space-y-3">
      {stale && (
        <div className="rounded border border-amber-400 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
          This plan was generated for{" "}
          <span className="font-mono">{plan.goal}</span>; current goal is{" "}
          <span className="font-mono">{currentGoal}</span>. Re-run the planner.
        </div>
      )}
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <Stat label="Goal" value={plan.goal ?? "—"} mono />
        <Stat label="Steps" value={String(plan.step_count)} />
        <Stat label="Cost" value={plan.cost === null ? "—" : String(plan.cost)} />
        <Stat label="Nodes touched" value={String(plan.highlights.node_ids.length)} />
        <Stat label="CVEs used" value={String(plan.highlights.cve_ids.length)} />
      </div>
      <ol className="rounded border bg-muted/30 p-3 text-[11px] leading-relaxed space-y-1 list-decimal list-inside">
        {plan.steps.map((s, i) => (
          <li key={i} className="font-mono break-all">
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}

function ExplanationView({
  text,
  model,
  error,
  loading,
}: {
  text: string | null;
  model: string | null;
  error: string | null;
  loading: boolean;
}) {
  if (loading) {
    return (
      <p className="text-xs text-muted-foreground inline-flex items-center gap-2">
        <Loader2 className="h-3 w-3 animate-spin" /> Asking the LLM…
      </p>
    );
  }
  if (error) {
    return (
      <div className="rounded border border-amber-400 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
        {error}
      </div>
    );
  }
  if (!text) {
    return (
      <p className="text-xs text-muted-foreground">
        Click <strong>Generate explanation</strong> to ask the LLM to narrate
        the plan. Requires <code>NVIDIA_API_KEY</code> (or{" "}
        <code>OPENAI_API_KEY</code>) in the server env.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <div className="rounded border bg-muted/30 p-3 text-sm leading-relaxed whitespace-pre-wrap">
        {text}
      </div>
      {model && <p className="text-[10px] text-muted-foreground">model: {model}</p>}
    </div>
  );
}

function Stat({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className={mono ? "font-mono text-sm" : "text-sm"}>{value}</div>
    </div>
  );
}

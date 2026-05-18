import { useEffect, useState } from "react";
import { ListOrdered, Loader2, PlayCircle, Sparkles } from "lucide-react";
import {
  useGenerateTopKExplanation,
  useRunTopK,
  useTopK,
  useTopKExplanation,
} from "@/modes/acg/lib/api";
import type { TopKPlan } from "@/modes/acg/lib/schemas";

const K_DEFAULT = 2;
const K_MIN = 1;
const K_MAX = 10;

export interface TopKPanelProps {
  pddlReady: boolean;
  currentGoal: string | null;
  selectedIndex: number;
  onSelectedIndexChange: (index: number) => void;
}

export function TopKPanel({
  pddlReady,
  currentGoal,
  selectedIndex,
  onSelectedIndexChange,
}: TopKPanelProps) {
  const [k, setK] = useState<number>(K_DEFAULT);
  const topk = useTopK(pddlReady);
  const runTopK = useRunTopK();

  const result = topk.data;
  const stale = result !== undefined && result.goal !== currentGoal;
  const plans: TopKPlan[] = result?.plans ?? [];

  // Reset selection when the plan set changes.
  useEffect(() => {
    if (plans.length === 0) return;
    if (selectedIndex >= plans.length) onSelectedIndexChange(0);
  }, [plans.length, selectedIndex, onSelectedIndexChange]);

  return (
    <div className="space-y-4">
      <section className="rounded-md border bg-card p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ListOrdered className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Top-K plans</h2>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-muted-foreground">K</label>
            <input
              type="number"
              min={K_MIN}
              max={K_MAX}
              value={k}
              onChange={(e) => {
                const next = Number(e.target.value);
                if (Number.isFinite(next)) {
                  setK(Math.min(K_MAX, Math.max(K_MIN, Math.floor(next))));
                }
              }}
              className="w-16 rounded-md border bg-background px-2 py-1 text-sm"
            />
            <button
              type="button"
              disabled={!currentGoal || runTopK.isPending}
              onClick={() => runTopK.mutate(k)}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {runTopK.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
              Run Top-K
            </button>
          </div>
        </div>
        {!currentGoal && (
          <p className="text-xs text-muted-foreground">
            Set a goal above first, then click <strong>Run Top-K</strong>.
          </p>
        )}
        {runTopK.error && (
          <p className="text-xs text-destructive">{runTopK.error.message}</p>
        )}
        {stale && (
          <div className="rounded border border-amber-400 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
            These plans were generated for{" "}
            <span className="font-mono">{result?.goal}</span>; current goal is{" "}
            <span className="font-mono">{currentGoal ?? "—"}</span>. Re-run.
          </div>
        )}
        {result && result.k_returned < result.k_requested && !stale && (
          <p className="text-xs text-muted-foreground">
            Only {result.k_returned} distinct plan
            {result.k_returned === 1 ? "" : "s"} exist for this goal (requested{" "}
            {result.k_requested}).
          </p>
        )}
      </section>

      {plans.length > 0 && !stale && (
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4">
          <PlanList
            plans={plans}
            selectedIndex={selectedIndex}
            onSelect={onSelectedIndexChange}
          />
          <PlanDetail
            plan={plans[Math.min(selectedIndex, plans.length - 1)]}
          />
        </div>
      )}
    </div>
  );
}

function PlanList({
  plans,
  selectedIndex,
  onSelect,
}: {
  plans: TopKPlan[];
  selectedIndex: number;
  onSelect: (i: number) => void;
}) {
  return (
    <ul className="space-y-2">
      {plans.map((p) => {
        const active = p.index === selectedIndex;
        return (
          <li key={p.index}>
            <button
              type="button"
              onClick={() => onSelect(p.index)}
              className={`w-full text-left rounded-md border px-3 py-2 text-xs transition ${
                active
                  ? "border-primary bg-primary/5"
                  : "border-border hover:bg-muted/40"
              }`}
            >
              <div className="font-medium">Plan #{p.index}</div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                <span>cost {p.cost ?? "—"}</span>
                <span>{p.step_count} steps</span>
                <span>{p.highlights.cve_ids.length} CVEs</span>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function PlanDetail({ plan }: { plan: TopKPlan }) {
  const cached = useTopKExplanation(plan.index, true);
  const generate = useGenerateTopKExplanation();

  return (
    <div className="space-y-4">
      <section className="rounded-md border bg-card p-4 space-y-3">
        <div className="flex items-center gap-2">
          <PlayCircle className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Plan #{plan.index} steps</h3>
        </div>
        <ol className="rounded border bg-muted/30 p-3 text-[11px] leading-relaxed space-y-1 list-decimal list-inside">
          {plan.steps.map((s, i) => (
            <li key={i} className="font-mono break-all">
              {s}
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-md border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">LLM explanation</h3>
          </div>
          <button
            type="button"
            disabled={generate.isPending}
            onClick={() => generate.mutate(plan.index)}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {generate.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
            {cached.data ? "Regenerate" : "Explain plan"}
          </button>
        </div>
        <ExplanationBody
          text={generate.data?.text ?? cached.data?.text ?? null}
          model={generate.data?.model ?? cached.data?.model ?? null}
          error={generate.error?.message ?? null}
          loading={generate.isPending}
        />
      </section>
    </div>
  );
}

function ExplanationBody({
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
        Click <strong>Explain plan</strong> to ask the LLM to narrate this
        attack path.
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

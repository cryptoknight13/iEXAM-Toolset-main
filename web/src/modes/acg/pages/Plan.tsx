import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  PlayCircle,
  Sparkles,
  Target,
} from "lucide-react";
import { GraphPreview } from "@/modes/acg/components/start/GraphPreview";
import {
  useCachedExplanation,
  useDataset,
  useGenerateExplanation,
  useGoals,
  useGraph,
  useOptimalPlan,
  useRunOptimalPlan,
  useSetGoal,
} from "@/modes/acg/lib/api";
import type { PlanResult } from "@/modes/acg/lib/schemas";

export default function PlanPage() {
  const dataset = useDataset();
  const pddlReady = dataset.data?.pddl_ready ?? false;
  const goals = useGoals(pddlReady);
  const setGoal = useSetGoal();
  const lastPlan = useOptimalPlan(pddlReady);
  const runPlan = useRunOptimalPlan();
  const graph = useGraph(pddlReady);
  const cachedExplanation = useCachedExplanation(pddlReady);
  const generateExplanation = useGenerateExplanation();

  const [selected, setSelected] = useState<string>("");

  useEffect(() => {
    if (goals.data?.current && !selected) {
      setSelected(goals.data.current);
    }
  }, [goals.data?.current, selected]);

  const items = goals.data?.items ?? [];
  const currentGoal = goals.data?.current ?? null;
  const planReady = lastPlan.data !== undefined && !lastPlan.isError;
  const planMatchesGoal = planReady && lastPlan.data!.goal === currentGoal;

  const goalNodeId = useMemo(() => {
    if (!currentGoal || !graph.data) return null;
    return (
      graph.data.nodes.find((n) => n.label === currentGoal)?.id ?? null
    );
  }, [currentGoal, graph.data]);

  const highlights = useMemo(() => {
    if (planMatchesGoal && lastPlan.data) {
      return {
        nodeIds: lastPlan.data.highlights.node_ids,
        edgeIds: lastPlan.data.highlights.edge_ids,
        cveIds: lastPlan.data.highlights.cve_ids,
        goalNodeId: lastPlan.data.highlights.goal_node_id ?? goalNodeId,
      };
    }
    return { goalNodeId };
  }, [planMatchesGoal, lastPlan.data, goalNodeId]);

  if (!pddlReady) {
    return (
      <div className="max-w-6xl mx-auto space-y-4">
        <Header />
        <div className="rounded-md border border-amber-400 bg-amber-50/70 p-4 text-sm text-amber-900 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div>
            PDDL has not been generated yet. Go back to{" "}
            <Link to="/acg" className="font-medium underline">
              Start
            </Link>{" "}
            and click <strong>Generate PDDL</strong> first.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <Header />

      <section className="rounded-md border bg-card p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">Pick a goal</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          The planner finds the optimal way for the attacker to compromise the
          selected node. The goal is highlighted in blue on the graph.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            disabled={goals.isLoading || setGoal.isPending}
            className="rounded-md border bg-background px-3 py-2 text-sm"
          >
            <option value="" disabled>
              {goals.isLoading ? "Loading goals…" : "Select a target node…"}
            </option>
            {items.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!selected || setGoal.isPending || selected === currentGoal}
            onClick={() => setGoal.mutate(selected)}
            className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {setGoal.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
            {selected === currentGoal && currentGoal ? "Goal set" : "Set goal"}
          </button>
          {currentGoal && (
            <span className="text-xs text-muted-foreground">
              Current: <span className="font-mono">{currentGoal}</span>
            </span>
          )}
        </div>
        {setGoal.error && (
          <p className="text-xs text-destructive">{setGoal.error.message}</p>
        )}
      </section>

      <GraphPreview enabled highlights={highlights} heightClass="h-[560px]" />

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

function Header() {
  return (
    <header className="space-y-1">
      <Link
        to="/acg"
        className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
      >
        <ArrowLeft className="h-3 w-3" />
        Back to Start
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Plan</h1>
      <p className="text-sm text-muted-foreground">
        Run Fast Downward against the generated PDDL to find the optimal attack
        path. The attack path is highlighted on the network preview.
      </p>
    </header>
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
        <Stat
          label="Nodes touched"
          value={String(plan.highlights.node_ids.length)}
        />
        <Stat
          label="CVEs used"
          value={String(plan.highlights.cve_ids.length)}
        />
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
        the plan. Requires <code>OPENAI_API_KEY</code> in the server env.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <div className="rounded border bg-muted/30 p-3 text-sm leading-relaxed whitespace-pre-wrap">
        {text}
      </div>
      {model && (
        <p className="text-[10px] text-muted-foreground">model: {model}</p>
      )}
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

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, BarChart3, GaugeCircle, Loader2, Target } from "lucide-react";
import { GraphPreview } from "@/modes/acg/components/start/GraphPreview";
import { OptimalPanel } from "@/modes/acg/components/plan/OptimalPanel";
import { TopKPanel } from "@/modes/acg/components/plan/TopKPanel";
import {
  useDataset,
  useGoals,
  useGraph,
  useOptimalPlan,
  useSetGoal,
  useTopK,
} from "@/modes/acg/lib/api";

type Tab = "optimal" | "topk";

export default function PlanPage() {
  const dataset = useDataset();
  const pddlReady = dataset.data?.pddl_ready ?? false;
  const goals = useGoals(pddlReady);
  const setGoal = useSetGoal();
  const graph = useGraph(pddlReady);
  const optimal = useOptimalPlan(pddlReady);
  const topk = useTopK(pddlReady);

  const [selected, setSelected] = useState<string>("");
  const [tab, setTab] = useState<Tab>("optimal");
  const [topkSelectedIndex, setTopkSelectedIndex] = useState<number>(0);

  useEffect(() => {
    if (goals.data?.current && !selected) {
      setSelected(goals.data.current);
    }
  }, [goals.data?.current, selected]);

  const items = goals.data?.items ?? [];
  const currentGoal = goals.data?.current ?? null;

  const goalNodeId = useMemo(() => {
    if (!currentGoal || !graph.data) return null;
    return graph.data.nodes.find((n) => n.label === currentGoal)?.id ?? null;
  }, [currentGoal, graph.data]);

  const highlights = useMemo(() => {
    if (tab === "optimal") {
      const plan = optimal.data;
      const ready = plan !== undefined && !optimal.isError && plan.goal === currentGoal;
      if (ready) {
        return {
          nodeIds: plan!.highlights.node_ids,
          edgeIds: plan!.highlights.edge_ids,
          cveIds: plan!.highlights.cve_ids,
          goalNodeId: plan!.highlights.goal_node_id ?? goalNodeId,
        };
      }
      return { goalNodeId };
    }
    const result = topk.data;
    const ready =
      result !== undefined &&
      !topk.isError &&
      result.goal === currentGoal &&
      result.plans.length > 0;
    if (ready) {
      const idx = Math.min(topkSelectedIndex, result!.plans.length - 1);
      const plan = result!.plans[idx];
      return {
        nodeIds: plan.highlights.node_ids,
        edgeIds: plan.highlights.edge_ids,
        cveIds: plan.highlights.cve_ids,
        goalNodeId: plan.highlights.goal_node_id ?? goalNodeId,
      };
    }
    return { goalNodeId };
  }, [tab, optimal.data, optimal.isError, topk.data, topk.isError, topkSelectedIndex, currentGoal, goalNodeId]);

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
          The planner finds attack paths that compromise the selected node. The
          goal is highlighted in blue on the graph.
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

      <div className="border-b border-border">
        <nav className="flex gap-2" role="tablist">
          <TabButton active={tab === "optimal"} onClick={() => setTab("optimal")}>
            Optimal
          </TabButton>
          <TabButton active={tab === "topk"} onClick={() => setTab("topk")}>
            Top-K
          </TabButton>
        </nav>
      </div>

      {tab === "optimal" ? (
        <OptimalPanel pddlReady={pddlReady} currentGoal={currentGoal} />
      ) : (
        <TopKPanel
          pddlReady={pddlReady}
          currentGoal={currentGoal}
          selectedIndex={topkSelectedIndex}
          onSelectedIndexChange={setTopkSelectedIndex}
        />
      )}

      <MetricNav
        metric1Disabled={
          !currentGoal
            ? "Pick a goal first"
            : (optimal.data?.steps?.length ?? 0) === 0
              ? "Generate an optimal plan first"
              : undefined
        }
      />
    </div>
  );
}

function MetricNav({ metric1Disabled }: { metric1Disabled?: string }) {
  return (
    <section className="rounded-md border bg-card p-4 space-y-3">
      <h2 className="text-sm font-semibold">Next: evaluate security metrics</h2>
      <div className="flex flex-wrap gap-3">
        <MetricLink
          to="/acg/metric1"
          label="Metric 1"
          icon={GaugeCircle}
          disabledReason={metric1Disabled}
        />
        <MetricLink
          to="/acg/metric2"
          label="Metric 2"
          icon={BarChart3}
          disabledReason="Metric 2 not yet available"
        />
      </div>
    </section>
  );
}

function MetricLink({
  to,
  label,
  icon: Icon,
  disabledReason,
}: {
  to: string;
  label: string;
  icon: typeof GaugeCircle;
  disabledReason?: string;
}) {
  if (disabledReason) {
    return (
      <div
        role="link"
        aria-disabled="true"
        title={disabledReason}
        className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium text-muted-foreground opacity-60 cursor-not-allowed"
      >
        <Icon className="h-4 w-4" />
        <span>{label}</span>
        <ArrowRight className="h-3 w-3" />
      </div>
    );
  }
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium hover:bg-muted"
    >
      <Icon className="h-4 w-4" />
      <span>{label}</span>
      <ArrowRight className="h-3 w-3" />
    </Link>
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
        Run Fast Downward for the single optimal plan, or ForbidIterative for
        Top-K alternative attack paths. The selected path is highlighted on the
        network preview.
      </p>
    </header>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition ${
        active
          ? "border-primary text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

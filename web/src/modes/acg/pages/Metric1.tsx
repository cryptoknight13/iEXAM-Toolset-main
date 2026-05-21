import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import {
  useCachedExplanation,
  useDataset,
  useGenerateM1Options,
  useGoals,
  useGraph,
  useM1AnalysisStream,
  useM1Results,
  useOptimalPlan,
  usePrepareM1,
  useSetHeuristicM1,
  useSetM1Option,
} from "@/modes/acg/lib/api";
import { GraphPreview } from "@/modes/acg/components/start/GraphPreview";
import { PrepareGate } from "@/modes/acg/components/metric1/PrepareGate";
import { HeuristicPicker } from "@/modes/acg/components/metric1/HeuristicPicker";
import { OptionsList } from "@/modes/acg/components/metric1/OptionsList";
import { ResultsView } from "@/modes/acg/components/metric1/ResultsView";
import { WorkingAnimation } from "@/modes/acg/components/shared/WorkingAnimation";
import { NoOptionsAvailable } from "@/modes/acg/components/shared/NoOptionsAvailable";
import { PrereqGate } from "@/modes/acg/components/shared/PrereqGate";

type Phase =
  | "review"
  | "preparing"
  | "heuristic"
  | "generating_options"
  | "options"
  | "saving_option"
  | "analyzing"
  | "results";

export default function Metric1Page() {
  const [phase, setPhase] = useState<Phase>("review");
  const dataset = useDataset();
  const pddlReady = dataset.data?.pddl_ready ?? false;
  const goals = useGoals(pddlReady);
  const graph = useGraph(pddlReady);
  const optimal = useOptimalPlan(pddlReady);
  const explanation = useCachedExplanation(pddlReady);

  const prepare = usePrepareM1();
  const setHeuristic = useSetHeuristicM1();
  const generateOptions = useGenerateM1Options();
  const setOption = useSetM1Option();
  const stream = useM1AnalysisStream();
  const results = useM1Results(phase === "results");

  const currentGoal = goals.data?.current ?? null;
  const plan = optimal.data;
  const planMatchesGoal = plan !== undefined && plan.goal === currentGoal;

  const goalNodeId = useMemo(() => {
    if (!currentGoal || !graph.data) return null;
    return graph.data.nodes.find((n) => n.label === currentGoal)?.id ?? null;
  }, [currentGoal, graph.data]);

  const failureCveIds = useMemo(() => {
    if (phase !== "results" || !results.data) return [];
    if (!graph.data) return results.data.cves;
    const valid = new Set(Object.keys(graph.data.cves));
    return results.data.cves.filter((c) => valid.has(c));
  }, [phase, results.data, graph.data]);

  const highlights = useMemo(() => {
    if (planMatchesGoal && plan) {
      const isResults = phase === "results";
      return {
        nodeIds: plan.highlights.node_ids,
        edgeIds: plan.highlights.edge_ids,
        cveIds: plan.highlights.cve_ids,
        failureCveIds: isResults ? failureCveIds : [],
        goalNodeId: plan.highlights.goal_node_id ?? goalNodeId,
      };
    }
    return { goalNodeId };
  }, [planMatchesGoal, plan, goalNodeId, failureCveIds, phase]);

  useEffect(() => {
    if (phase === "analyzing" && stream.done) setPhase("results");
  }, [phase, stream.done]);

  const analyzeError = useMemo(() => {
    if (phase !== "analyzing") return null;
    if (stream.done) return null;
    const failed = Object.entries(stream.steps).find(
      ([, s]) => s.status === "error",
    );
    if (!failed) return null;
    const [step, info] = failed;
    return {
      step,
      message:
        info.stderr_tail?.trim() ||
        info.error ||
        (info.returncode != null
          ? `Step exited with code ${info.returncode}`
          : "Analysis step failed"),
    };
  }, [phase, stream.done, stream.steps]);

  const startWhatIf = () => {
    setPhase("preparing");
    prepare.mutate(undefined, {
      onSuccess: () => setPhase("heuristic"),
      onError: () => setPhase("review"),
    });
  };

  // Sequential-flow guards: Start → Plan → Metric 1
  if (!pddlReady) {
    return (
      <PrereqGate
        title="Metric 1 — Impenetrability"
        message="PDDL has not been generated yet."
        to="/acg"
        label="Go to Start"
      />
    );
  }
  if (!currentGoal) {
    return (
      <PrereqGate
        title="Metric 1 — Impenetrability"
        message="No goal selected on the Plan page yet."
        to="/acg/plan"
        label="Go to Plan"
      />
    );
  }
  if (!planMatchesGoal || (plan?.steps?.length ?? 0) === 0) {
    return (
      <PrereqGate
        title="Metric 1 — Impenetrability"
        message="No optimal plan available for the current goal."
        to="/acg/plan"
        label="Go to Plan"
      />
    );
  }

  return (
    <div className="w-full space-y-6">
      <h1 className="text-xl font-semibold">Metric 1 — Impenetrability</h1>

      <section className="rounded-md border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Attack path on the network</h2>
        <p className="text-xs text-muted-foreground">
          Goal: <span className="font-mono">{currentGoal ?? "—"}</span>
          {planMatchesGoal && plan?.cost !== null && plan?.cost !== undefined && (
            <>
              {" "}· Cost: <span className="font-mono">{plan.cost}</span>
            </>
          )}{" "}
          · Steps:{" "}
          <span className="font-mono">
            {planMatchesGoal ? plan!.steps.length : 0}
          </span>
        </p>
        <GraphPreview
          enabled={pddlReady}
          highlights={highlights}
          heightClass="h-[920px]"
        />
        <GraphLegend showFailure={phase === "results"} />
      </section>

      {phase === "review" && (
        <ReviewPanel
          planSteps={planMatchesGoal ? plan!.steps : []}
          explanationText={explanation.data?.text ?? null}
          explanationModel={explanation.data?.model ?? null}
          onContinue={startWhatIf}
          prepareError={prepare.error?.message ?? null}
        />
      )}

      {phase === "preparing" && <PrepareGate />}

      {phase === "heuristic" && (
        <>
          <HeuristicPicker
            nodeCount={graph.data?.nodes.length}
            disabled={setHeuristic.isPending || generateOptions.isPending}
            onRun={(choice) => {
              setPhase("generating_options");
              setHeuristic.mutate(choice, {
                onSuccess: () =>
                  generateOptions.mutate(undefined, {
                    onSuccess: () => setPhase("options"),
                    onError: () => setPhase("options"),
                  }),
                onError: () => setPhase("options"),
              });
            }}
          />
          {(setHeuristic.error || generateOptions.error) && (
            <NoOptionsAvailable
              errorMessage={
                generateOptions.error?.message ?? setHeuristic.error?.message ?? null
              }
              onRetry={() => {
                setHeuristic.reset();
                generateOptions.reset();
              }}
            />
          )}
        </>
      )}

      {phase === "generating_options" && (
        <WorkingAnimation
          compact
          title="Generating options"
          phrases={[
            "Analyzing the failing attack path…",
            "Searching for blocking configurations…",
            "Ranking candidate fixes with the chosen heuristic…",
            "Almost there — preparing options…",
          ]}
        />
      )}

      {phase === "options" && generateOptions.isError && (
        <NoOptionsAvailable
          errorMessage={generateOptions.error?.message ?? null}
          onRetry={() => {
            generateOptions.reset();
            setPhase("heuristic");
          }}
        />
      )}

      {phase === "options" && generateOptions.data &&
        generateOptions.data.options.length === 0 && (
          <NoOptionsAvailable
            onRetry={() => {
              generateOptions.reset();
              setPhase("heuristic");
            }}
          />
        )}

      {phase === "options" && generateOptions.data &&
        generateOptions.data.options.length > 0 && (
        <OptionsList
          options={generateOptions.data.options}
          onSelect={(raw) => {
            setPhase("saving_option");
            setOption.mutate(raw, {
              onSuccess: () => {
                setPhase("analyzing");
                stream.start();
              },
              onError: () => setPhase("options"),
            });
          }}
        />
      )}

      {phase === "saving_option" && (
        <WorkingAnimation
          compact
          title="Applying selected option"
          phrases={[
            "Saving option to PDDL problem…",
            "Preparing analysis pipeline…",
          ]}
        />
      )}

      {phase === "analyzing" && !analyzeError && (
        <WorkingAnimation
          compact
          title="Computing final result"
          phrases={[
            "Re-running planner with selected option…",
            "Validating candidate solutions…",
            "Generating natural-language explanation…",
            "Mapping failures back to CVEs…",
            "Wrapping up — finalizing results…",
          ]}
        />
      )}

      {phase === "analyzing" && analyzeError && (
        <div className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <div className="font-medium">
            Analysis failed at step: {analyzeError.step}
          </div>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs">
            {analyzeError.message}
          </pre>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setPhase("heuristic")}
              className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-900 hover:bg-red-100"
            >
              Pick different heuristic / option
            </button>
            <button
              type="button"
              onClick={() => {
                stream.start();
              }}
              className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
            >
              Retry analyze
            </button>
          </div>
        </div>
      )}

      {phase === "results" && results.data && (
        <>
          <ResultsView
            explanation={results.data.explanation}
            cves={results.data.cves}
            failures={results.data.failures}
          />
          <div className="flex justify-end">
            <Link
              to="/acg/metric2"
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Continue to Metric 2
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

interface ReviewPanelProps {
  planSteps: string[];
  explanationText: string | null;
  explanationModel: string | null;
  onContinue: () => void;
  prepareError: string | null;
}

function ReviewPanel({
  planSteps,
  explanationText,
  explanationModel,
  onContinue,
  prepareError,
}: ReviewPanelProps) {
  return (
    <div className="space-y-6">
      <section className="rounded-md border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">PDDL plan</h2>
        {planSteps.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No optimal plan available for the current goal. Return to the Plan
            page and run the planner first.
          </p>
        ) : (
          <ol className="rounded border bg-muted/30 p-3 text-[11px] leading-relaxed space-y-1 list-decimal list-inside">
            {planSteps.map((s, i) => (
              <li key={i} className="font-mono break-all">
                {s}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="rounded-md border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Plan explanation</h2>
        {explanationText ? (
          <>
            <div className="rounded border bg-muted/30 p-3 text-sm leading-relaxed whitespace-pre-wrap">
              {explanationText}
            </div>
            {explanationModel && (
              <p className="text-[10px] text-muted-foreground">
                model: {explanationModel}
              </p>
            )}
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            No cached explanation. Generate one on the Plan page if you want
            context before continuing.
          </p>
        )}
      </section>

      <section className="rounded-md border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">
          Perform what-if analysis using the Impenetrability Metric?
        </h2>
        <p className="text-xs text-muted-foreground">
          Metric 1 generates configuration changes (option sets) that block the
          current attack path and re-validates the plan against each. The next
          step lets you choose whether to run the planner with or without a
          heuristic.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={planSteps.length === 0}
            onClick={onContinue}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Continue
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
        {prepareError && (
          <p className="text-xs text-destructive">
            Failed to prepare files: {prepareError}
          </p>
        )}
      </section>
    </div>
  );
}

function GraphLegend({ showFailure: _showFailure }: { showFailure: boolean }) {
  return (
    <div className="flex flex-wrap gap-4 text-[11px] text-muted-foreground pt-1">
      <LegendDot color="#22c55e" label="Optimal attack path" />
      <LegendDot color="#3b82f6" label="Goal node" />
      <LegendDot color="#ef4444" label="Exploited CVEs" />
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-block h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  );
}

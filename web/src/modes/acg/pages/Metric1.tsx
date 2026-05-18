import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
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
import { AnalysisProgress } from "@/modes/acg/components/metric1/AnalysisProgress";
import { ResultsView } from "@/modes/acg/components/metric1/ResultsView";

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

  const highlights = useMemo(() => {
    if (planMatchesGoal && plan) {
      return {
        nodeIds: plan.highlights.node_ids,
        edgeIds: plan.highlights.edge_ids,
        cveIds: plan.highlights.cve_ids,
        goalNodeId: plan.highlights.goal_node_id ?? goalNodeId,
      };
    }
    return { goalNodeId };
  }, [planMatchesGoal, plan, goalNodeId]);

  useEffect(() => {
    if (phase === "analyzing" && stream.done) setPhase("results");
  }, [phase, stream.done]);

  const startWhatIf = () => {
    setPhase("preparing");
    prepare.mutate(undefined, {
      onSuccess: () => setPhase("heuristic"),
      onError: () => setPhase("review"),
    });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <h1 className="text-xl font-semibold">Metric 1 — Impenetrability</h1>

      {phase === "review" && (
        <ReviewPanel
          pddlReady={pddlReady}
          currentGoal={currentGoal}
          planSteps={planMatchesGoal ? plan!.steps : []}
          planCost={planMatchesGoal ? plan!.cost : null}
          explanationText={explanation.data?.text ?? null}
          explanationModel={explanation.data?.model ?? null}
          highlights={highlights}
          onContinue={startWhatIf}
          prepareError={prepare.error?.message ?? null}
        />
      )}

      {phase === "preparing" && <PrepareGate />}

      {phase === "heuristic" && (
        <HeuristicPicker
          disabled={setHeuristic.isPending || generateOptions.isPending}
          onRun={(choice) => {
            setPhase("generating_options");
            setHeuristic.mutate(choice, {
              onSuccess: () =>
                generateOptions.mutate(undefined, {
                  onSuccess: () => setPhase("options"),
                  onError: () => setPhase("heuristic"),
                }),
              onError: () => setPhase("heuristic"),
            });
          }}
        />
      )}

      {phase === "generating_options" && (
        <p className="text-sm text-muted-foreground inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Generating options...
        </p>
      )}

      {phase === "options" && generateOptions.data && (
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

      {phase === "analyzing" && <AnalysisProgress steps={stream.steps} />}

      {phase === "results" && results.data && (
        <ResultsView
          explanation={results.data.explanation}
          cves={results.data.cves}
        />
      )}
    </div>
  );
}

interface ReviewPanelProps {
  pddlReady: boolean;
  currentGoal: string | null;
  planSteps: string[];
  planCost: number | null;
  explanationText: string | null;
  explanationModel: string | null;
  highlights: {
    nodeIds?: string[];
    edgeIds?: string[];
    cveIds?: string[];
    goalNodeId: string | null;
  };
  onContinue: () => void;
  prepareError: string | null;
}

function ReviewPanel({
  pddlReady,
  currentGoal,
  planSteps,
  planCost,
  explanationText,
  explanationModel,
  highlights,
  onContinue,
  prepareError,
}: ReviewPanelProps) {
  return (
    <div className="space-y-6">
      <section className="rounded-md border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Attack path on the network</h2>
        <p className="text-xs text-muted-foreground">
          Goal: <span className="font-mono">{currentGoal ?? "—"}</span>
          {planCost !== null && (
            <>
              {" "}· Cost: <span className="font-mono">{planCost}</span>
            </>
          )}{" "}
          · Steps: <span className="font-mono">{planSteps.length}</span>
        </p>
        <GraphPreview
          enabled={pddlReady}
          highlights={highlights}
          heightClass="h-[460px]"
        />
      </section>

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

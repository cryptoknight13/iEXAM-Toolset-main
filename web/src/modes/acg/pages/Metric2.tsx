import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import {
  useCachedExplanation,
  useDataset,
  useExplainM2InitialPlan,
  useGoals,
  useGraph,
  useM2AnalyzeStream,
  useM2Candidates,
  useM2ContinueStream,
  useM2Graph,
  useM2InitialPlan,
  useM2Options,
  useM2Results,
  useOptimalPlan,
  useSetHeuristicM2,
  useSetM2InitialState,
  useSetM2Option,
} from "@/modes/acg/lib/api";
import { GraphPreview } from "@/modes/acg/components/start/GraphPreview";
import { WorkingAnimation } from "@/modes/acg/components/shared/WorkingAnimation";
import { NoOptionsAvailable } from "@/modes/acg/components/shared/NoOptionsAvailable";
import { PrereqGate } from "@/modes/acg/components/shared/PrereqGate";
import { HeuristicPicker } from "@/modes/acg/components/metric1/HeuristicPicker";
import { OptionsList } from "@/modes/acg/components/metric1/OptionsList";
import { InitialStatePicker } from "@/modes/acg/components/metric2/InitialStatePicker";
import { InitialPlanReview } from "@/modes/acg/components/metric2/InitialPlanReview";
import { ResultsView } from "@/modes/acg/components/metric2/ResultsView";

type Phase =
  | "review"
  | "candidates"
  | "saving_initial"
  | "initial_plan_review"
  | "heuristic"
  | "analyzing"
  | "options"
  | "saving_option"
  | "continuing"
  | "results";


export default function Metric2Page() {
  const [phase, setPhase] = useState<Phase>("review");

  const dataset = useDataset();
  const pddlReady = dataset.data?.pddl_ready ?? false;
  const goals = useGoals(pddlReady);
  const graph = useGraph(pddlReady);
  const optimal = useOptimalPlan(pddlReady);
  const explanation = useCachedExplanation(pddlReady);

  const candidates = useM2Candidates(phase === "candidates");
  const setInitial = useSetM2InitialState();
  const setHeuristic = useSetHeuristicM2();
  const analyze = useM2AnalyzeStream();
  const options = useM2Options(phase === "options");
  const setOption = useSetM2Option();
  const continueStream = useM2ContinueStream();
  const results = useM2Results(phase === "results");
  const initialPlan = useM2InitialPlan(
    phase === "initial_plan_review" ||
      phase === "heuristic" ||
      phase === "analyzing" ||
      phase === "options" ||
      phase === "saving_option" ||
      phase === "continuing" ||
      phase === "results",
  );
  const explainInitial = useExplainM2InitialPlan();
  const [initialExplanation, setInitialExplanation] = useState<string | null>(null);

  const usingM2Graph = phase !== "review" && phase !== "candidates";
  const m2Graph = useM2Graph(usingM2Graph);

  const currentGoal = goals.data?.current ?? null;
  const plan = optimal.data;
  const planMatchesGoal = plan !== undefined && plan.goal === currentGoal;

  const activeGraph = usingM2Graph ? m2Graph.data : graph.data;
  const goalNodeId = useMemo(() => {
    if (!currentGoal || !activeGraph) return null;
    return activeGraph.nodes.find((n) => n.label === currentGoal)?.id ?? null;
  }, [currentGoal, activeGraph]);

  const highlights = useMemo(() => {
    if (planMatchesGoal && plan && phase === "review") {
      return {
        nodeIds: plan.highlights.node_ids,
        edgeIds: plan.highlights.edge_ids,
        cveIds: plan.highlights.cve_ids,
        goalNodeId: plan.highlights.goal_node_id ?? goalNodeId,
      };
    }
    if (phase === "results" && results.data) {
      return {
        nodeIds: results.data.final_highlights?.node_ids ?? [],
        edgeIds: results.data.final_highlights?.edge_ids ?? [],
        cveIds: results.data.final_highlights?.cve_ids ?? [],
        goalNodeId,
      };
    }
    if (
      (phase === "initial_plan_review" ||
        phase === "heuristic" ||
        phase === "analyzing" ||
        phase === "options" ||
        phase === "saving_option" ||
        phase === "continuing") &&
      initialPlan.data
    ) {
      return {
        nodeIds: initialPlan.data.highlights.node_ids,
        edgeIds: initialPlan.data.highlights.edge_ids,
        cveIds: initialPlan.data.highlights.cve_ids,
        goalNodeId,
      };
    }
    return { goalNodeId };
  }, [planMatchesGoal, plan, goalNodeId, phase, results.data, initialPlan.data]);

  useEffect(() => {
    if (phase === "analyzing" && analyze.done) setPhase("options");
  }, [phase, analyze.done]);

  useEffect(() => {
    if (phase === "continuing" && continueStream.done) setPhase("results");
  }, [phase, continueStream.done]);

  const startWhatIf = () => setPhase("candidates");

  // Sequential-flow guards: Start → Plan → Metric 2
  if (!pddlReady) {
    return (
      <PrereqGate
        title="Metric 2 - Attack Difficulty"
        message="PDDL has not been generated yet."
        to="/acg"
        label="Go to Start"
      />
    );
  }
  if (!currentGoal) {
    return (
      <PrereqGate
        title="Metric 2 - Attack Difficulty"
        message="No goal selected on the Plan page yet."
        to="/acg/plan"
        label="Go to Plan"
      />
    );
  }
  if (!planMatchesGoal || (plan?.steps?.length ?? 0) === 0) {
    return (
      <PrereqGate
        title="Metric 2 - Attack Difficulty"
        message="No optimal plan available for the current goal."
        to="/acg/plan"
        label="Go to Plan"
      />
    );
  }

  return (
    <div className="w-full space-y-6">
      <h1 className="text-xl font-semibold">Metric 2 - Attack Difficulty</h1>

      <section className="rounded-md border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Network</h2>
        <p className="text-xs text-muted-foreground">
          Goal: <span className="font-mono">{currentGoal ?? "—"}</span>
          {planMatchesGoal && plan?.cost !== null && plan?.cost !== undefined && (
            <>
              {" "}· Optimal cost:{" "}
              <span className="font-mono">{plan.cost}</span>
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
          dataOverride={usingM2Graph ? (m2Graph.data ?? null) : undefined}
          overrideLoading={usingM2Graph && m2Graph.isLoading}
          overrideError={usingM2Graph ? m2Graph.error : undefined}
        />
        {usingM2Graph && (
          <p className="text-[11px] text-muted-foreground">
            Showing Metric 2 graph snapshot (regenerated after initial-state
            save).
          </p>
        )}
      </section>

      {phase === "review" && (
        <ReviewPanel
          planSteps={planMatchesGoal ? plan!.steps : []}
          explanationText={explanation.data?.text ?? null}
          explanationModel={explanation.data?.model ?? null}
          onContinue={startWhatIf}
          cost={planMatchesGoal ? plan!.cost : null}
        />
      )}

      {phase === "candidates" && (
        <CandidatesPanel
          isLoading={candidates.isLoading}
          isError={!!candidates.error}
          errorMsg={candidates.error?.message ?? null}
          nodes={candidates.data?.nodes ?? []}
          goal={candidates.data?.goal ?? null}
          saving={setInitial.isPending}
          saveError={setInitial.error?.message ?? null}
          onSave={(selected) => {
            setPhase("saving_initial");
            setInitialExplanation(null);
            setInitial.mutate(selected, {
              onSuccess: () => setPhase("initial_plan_review"),
              onError: () => setPhase("candidates"),
            });
          }}
        />
      )}

      {phase === "saving_initial" && (
        <WorkingAnimation
          compact
          title="Building Metric 2 files"
          phrases={[
            "Generating PDDL domain and problem files…",
            "Resolving connectivity edges…",
            "Computing initial plan…",
            "Almost there…",
          ]}
        />
      )}

      {phase === "initial_plan_review" && (
        <InitialPlanReview
          data={initialPlan.data}
          isLoading={initialPlan.isLoading}
          error={initialPlan.error}
          explanation={initialExplanation}
          explanationLoading={explainInitial.isPending}
          explanationError={explainInitial.error?.message ?? null}
          onExplain={() =>
            explainInitial.mutate(undefined, {
              onSuccess: (data) => setInitialExplanation(data.explanation),
            })
          }
          onContinue={() => setPhase("heuristic")}
        />
      )}

      {phase === "heuristic" && (
        <HeuristicPicker
          nodeCount={(usingM2Graph ? m2Graph.data : graph.data)?.nodes.length}
          disabled={setHeuristic.isPending}
          onRun={(choice) => {
            setHeuristic.mutate(choice, {
              onSuccess: () => {
                setPhase("analyzing");
                analyze.start();
              },
            });
          }}
        />
      )}

      {phase === "analyzing" && (
        <WorkingAnimation
          compact
          title="Generating options"
          phrases={[
            "Searching for blocking configuration changes…",
            "Running heuristic over candidate options…",
            "Normalizing option set…",
            "This can take a moment — hang tight…",
          ]}
        />
      )}

      {phase === "options" && options.data && options.data.options.length > 0 && (
        <OptionsList
          options={options.data.options}
          onSelect={(raw) => {
            setPhase("saving_option");
            setOption.mutate(raw, {
              onSuccess: () => {
                setPhase("continuing");
                continueStream.start();
              },
              onError: () => setPhase("options"),
            });
          }}
        />
      )}

      {phase === "options" && options.isLoading && (
        <Spinner label="Loading options..." />
      )}

      {phase === "options" && (options.error ||
        (options.data && options.data.options.length === 0)) && (
        <NoOptionsAvailable
          errorMessage={options.error?.message ?? null}
          onRetry={() => {
            options.refetch();
            setPhase("heuristic");
          }}
        />
      )}

      {phase === "saving_option" && (
        <WorkingAnimation
          compact
          title="Applying selected option"
          phrases={[
            "Saving option to PDDL problem…",
            "Preparing recovery pipeline…",
          ]}
        />
      )}

      {phase === "continuing" && (
        <WorkingAnimation
          compact
          title="Computing final result"
          phrases={[
            "Searching solution space…",
            "Validating candidate plans…",
            "Generating natural-language explanation…",
            "Wrapping up — finalizing results…",
          ]}
        />
      )}

      {phase === "results" && results.data && (
        <ResultsView
          explanation={results.data.explanation}
          initialPlan={results.data.initial_plan}
          finalPlan={results.data.final_plan}
          initialCost={results.data.initial_cost}
          finalCost={results.data.final_cost}
        />
      )}
    </div>
  );
}

function Spinner({ label }: { label: string }) {
  return (
    <p className="text-sm text-muted-foreground inline-flex items-center gap-2">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </p>
  );
}

interface ReviewPanelProps {
  planSteps: string[];
  explanationText: string | null;
  explanationModel: string | null;
  onContinue: () => void;
  cost: number | null;
}

function ReviewPanel({
  planSteps,
  explanationText,
  explanationModel,
  onContinue,
  cost,
}: ReviewPanelProps) {
  return (
    <div className="space-y-6">
      <section className="rounded-md border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Optimal plan (from Plan page)</h2>
        {planSteps.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No optimal plan available. Return to the Plan page and run the
            planner first.
          </p>
        ) : (
          <>
            {cost !== null && (
              <p className="text-xs text-muted-foreground">
                Cost: <span className="font-mono">{cost}</span>
              </p>
            )}
            <ol className="rounded border bg-muted/30 p-3 text-[11px] leading-relaxed space-y-1 list-decimal list-inside">
              {planSteps.map((s, i) => (
                <li key={i} className="font-mono break-all">
                  {s}
                </li>
              ))}
            </ol>
          </>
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
            No cached explanation. Generate it on the Plan page first.
          </p>
        )}
      </section>

      <section className="rounded-md border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">
          Perform what-if analysis using the Attack Difficulty Metric?
        </h2>
        <p className="text-xs text-muted-foreground">
          Metric 2 lets you select which network nodes have already been
          compromised. The planner then computes solution for a new optimal
          plan from that initial state, and we look for configuration changes
          that increase its cost.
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
      </section>
    </div>
  );
}

interface CandidatesPanelProps {
  isLoading: boolean;
  isError: boolean;
  errorMsg: string | null;
  nodes: string[];
  goal: string | null;
  saving: boolean;
  saveError: string | null;
  onSave: (nodes: string[]) => void;
}

function CandidatesPanel({
  isLoading,
  isError,
  errorMsg,
  nodes,
  goal,
  saving,
  saveError,
  onSave,
}: CandidatesPanelProps) {
  if (isLoading) return <Spinner label="Loading candidate nodes..." />;
  if (isError)
    return (
      <p className="text-sm text-destructive">
        Failed to load candidates: {errorMsg}
      </p>
    );
  if (nodes.length === 0)
    return (
      <p className="text-sm text-muted-foreground">No candidate nodes found.</p>
    );
  return (
    <>
      <InitialStatePicker
        nodes={nodes}
        goal={goal}
        disabled={saving}
        onSave={onSave}
      />
      {saveError && (
        <p className="text-xs text-destructive">
          Failed to save initial state: {saveError}
        </p>
      )}
    </>
  );
}

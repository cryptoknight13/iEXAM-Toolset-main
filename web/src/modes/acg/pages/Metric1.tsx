import { useEffect, useState } from "react";
import {
  useGenerateM1Options,
  useM1AnalysisStream,
  useM1Results,
  usePrepareM1,
  useSetHeuristicM1,
  useSetM1Option,
} from "@/modes/acg/lib/api";
import { PrepareGate } from "@/modes/acg/components/metric1/PrepareGate";
import { HeuristicPicker } from "@/modes/acg/components/metric1/HeuristicPicker";
import { OptionsList } from "@/modes/acg/components/metric1/OptionsList";
import { AnalysisProgress } from "@/modes/acg/components/metric1/AnalysisProgress";
import { ResultsView } from "@/modes/acg/components/metric1/ResultsView";

type Phase =
  | "preparing"
  | "heuristic"
  | "generating_options"
  | "options"
  | "saving_option"
  | "analyzing"
  | "results";

export default function Metric1Page() {
  const [phase, setPhase] = useState<Phase>("preparing");
  const prepare = usePrepareM1();
  const setHeuristic = useSetHeuristicM1();
  const generateOptions = useGenerateM1Options();
  const setOption = useSetM1Option();
  const stream = useM1AnalysisStream();
  const results = useM1Results(phase === "results");

  useEffect(() => {
    prepare.mutate(undefined, {
      onSuccess: () => setPhase("heuristic"),
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase === "analyzing" && stream.done) setPhase("results");
  }, [phase, stream.done]);

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-xl font-semibold">Metric 1</h1>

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
        <p className="text-sm text-muted-foreground">Generating options...</p>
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

      {prepare.error && (
        <p className="text-sm text-destructive">
          Failed to prepare files: {prepare.error.message}
        </p>
      )}
    </div>
  );
}

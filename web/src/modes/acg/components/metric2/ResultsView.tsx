import type { M2PlanStep } from "@/modes/acg/lib/api";

const EXPLANATION_MODEL = "nvidia/llama-3.3-nemotron-super-49b-v1.5";

function stripExplanationPrefix(text: string): string {
  return text.replace(
    /^\s*(?:generated\s+explanation|explanation)\s*:\s*/i,
    "",
  );
}

interface Props {
  explanation: string;
  initialPlan: M2PlanStep[];
  finalPlan: M2PlanStep[];
  initialCost: number | null;
  finalCost: number | null;
}

export function ResultsView({
  explanation,
  initialPlan,
  finalPlan,
  initialCost,
  finalCost,
}: Props) {
  const costDelta =
    typeof initialCost === "number" && typeof finalCost === "number"
      ? finalCost - initialCost
      : null;
  const costDeltaPct =
    typeof initialCost === "number" &&
    typeof finalCost === "number" &&
    initialCost !== 0
      ? ((finalCost - initialCost) / initialCost) * 100
      : null;

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <PlanBox title="Initial plan" steps={initialPlan} cost={initialCost} />
        <PlanBox
          title="Final plan (after implementing hardening options)"
          steps={finalPlan}
          cost={finalCost}
        />
      </section>

      {(costDelta !== null || costDeltaPct !== null) && (
        <section className="rounded-md border bg-card p-3 text-sm">
          <span className="font-semibold">Cost change:</span>{" "}
          <span
            className={`font-mono ${
              costDelta !== null && costDelta > 0
                ? "text-amber-600 font-semibold"
                : ""
            }`}
          >
            {costDelta === null ? "—" : (costDelta > 0 ? `+${costDelta}` : `${costDelta}`)}
            {costDeltaPct !== null && (
              <> ({costDeltaPct > 0 ? "+" : ""}{costDeltaPct.toFixed(1)}%)</>
            )}
          </span>
        </section>
      )}

      <section>
        <div className="flex items-baseline justify-between mb-2 gap-3">
          <h3 className="text-sm font-semibold">
            Why the cost changed?
          </h3>
          <span className="text-[10px] text-muted-foreground font-mono truncate">
            {EXPLANATION_MODEL} generated explanation
          </span>
        </div>
        <pre className="text-sm whitespace-pre-wrap bg-muted/30 rounded-md p-3">
          {explanation
            ? stripExplanationPrefix(explanation)
            : "No explanation generated."}
        </pre>
      </section>
    </div>
  );
}

function PlanBox({
  title,
  steps,
  cost,
}: {
  title: string;
  steps: M2PlanStep[];
  cost: number | null;
}) {
  return (
    <div className="rounded-md border bg-card p-3 space-y-2">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h4>
      {steps.length === 0 ? (
        <p className="text-xs text-muted-foreground">No plan available</p>
      ) : (
        <ol className="space-y-1 text-xs font-mono">
          {steps.map((s, idx) => (
            <li key={s.index ?? idx} className="break-all">
              <span className="text-muted-foreground">{idx + 1}.</span>{" "}
              {s.action}
            </li>
          ))}
        </ol>
      )}
      <div className="border-t pt-2 text-xs font-mono">
        <span className="text-muted-foreground">Cost:</span>{" "}
        <span className="font-semibold">{cost === null ? "—" : cost}</span>
      </div>
    </div>
  );
}

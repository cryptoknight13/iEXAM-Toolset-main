import { useState } from "react";
import { Info } from "lucide-react";

interface Props {
  onRun: (choice: "with" | "without") => void;
  disabled?: boolean;
  /** Total node count — used to surface a recommendation. */
  nodeCount?: number;
}

export function HeuristicPicker({ onRun, disabled, nodeCount }: Props) {
  const [choice, setChoice] = useState<"with" | "without">("without");
  const recommended: "with" | "without" | null =
    nodeCount === undefined ? null : nodeCount > 15 ? "with" : "without";
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">Heuristic</p>
      <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-xs text-foreground flex items-start gap-2">
        <Info className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
        <div className="space-y-1">
          <p className="font-medium">Recommendation</p>
          <p className="text-muted-foreground">
            Use <span className="font-medium text-foreground">without heuristic</span>{" "}
            on smaller networks (fewer than 15 nodes) — search space is tractable
            and the planner returns an optimal solution quickly.
          </p>
          <p className="text-muted-foreground">
            Use <span className="font-medium text-foreground">with heuristic</span>{" "}
            on larger networks — guided search avoids the combinatorial blow-up
            and finishes in reasonable time, at the cost of optimality.
          </p>
          {nodeCount !== undefined && recommended && (
            <p className="pt-1">
              Current network has{" "}
              <span className="font-mono">{nodeCount}</span> nodes — suggested:{" "}
              <span className="font-medium text-primary">
                {recommended === "with" ? "with heuristic" : "without heuristic"}
              </span>
              .
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="m1-heuristic"
            value="without"
            checked={choice === "without"}
            onChange={() => setChoice("without")}
            disabled={disabled}
          />
          <span>Without heuristic</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="m1-heuristic"
            value="with"
            checked={choice === "with"}
            onChange={() => setChoice("with")}
            disabled={disabled}
          />
          <span>With heuristic</span>
        </label>
      </div>
      <button
        type="button"
        className="px-3 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
        disabled={disabled}
        onClick={() => onRun(choice)}
      >
        Generate options
      </button>
    </div>
  );
}

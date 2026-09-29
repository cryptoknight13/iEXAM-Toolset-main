import { AlertTriangle, RotateCcw, ArrowLeft } from "lucide-react";

interface Props {
  /** Optional raw error text to surface for debugging. */
  errorMessage?: string | null;
  /** When provided, renders a "Try again" button that calls this. */
  onRetry?: () => void;
  /** When provided, renders a "Back" button that calls this. */
  onBack?: () => void;
  /** Heading override. */
  title?: string;
  /** Extra reason bullets to append beneath the defaults. */
  extraReasons?: string[];
}

const DEFAULT_REASONS = [
  "No blocking configuration exists for the chosen initial state and goal under the current network topology.",
  "The planner timed out while searching the option space (large networks can exceed the time budget).",
  "The selected heuristic could not prune the search enough — try the other heuristic mode.",
  "PDDL generation produced an unsolvable problem (initial state already satisfies the goal, or no attack path exists).",
  "Backend planner subprocess crashed or returned an unexpected exit code.",
  "OpenAI explanation service failed or rate-limited (only affects explanation, not options).",
  "Disk / file system error while writing intermediate PDDL artifacts.",
];

export function NoOptionsAvailable({
  errorMessage,
  onRetry,
  onBack,
  title = "No options available",
  extraReasons,
}: Props) {
  const reasons = extraReasons ? [...DEFAULT_REASONS, ...extraReasons] : DEFAULT_REASONS;
  return (
    <section className="rounded-md border border-amber-400/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3">
      <header className="flex items-start gap-2">
        <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">
            Sorry — for the current initial state and goal state, no option
            solutions could be generated. This can happen for any of the
            following reasons:
          </p>
        </div>
      </header>
      <ul className="list-disc list-inside text-xs text-foreground/80 space-y-1 pl-1">
        {reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {errorMessage && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
            Show technical details
          </summary>
          <pre className="mt-2 rounded bg-background/60 border p-2 whitespace-pre-wrap break-all text-[11px]">
            {errorMessage}
          </pre>
        </details>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <RotateCcw className="h-3 w-3" /> Try again
          </button>
        )}
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <ArrowLeft className="h-3 w-3" /> Back
          </button>
        )}
      </div>
    </section>
  );
}

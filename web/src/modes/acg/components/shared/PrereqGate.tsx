import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight } from "lucide-react";

interface Props {
  /** Page heading (e.g. "Metric 1 — Impenetrability"). */
  title: string;
  /** What's missing. Short sentence ending with a period. */
  message: string;
  /** Where to send the user to satisfy the prerequisite. */
  to: string;
  /** Button label (e.g. "Go to Plan"). */
  label: string;
}

/**
 * Blocking gate shown when a page's prerequisites are not met.
 * Used to enforce sequential flow: Start → Plan → Metric 1 → Metric 2.
 */
export function PrereqGate({ title, message, to, label }: Props) {
  return (
    <div className="w-full space-y-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      <div className="rounded-md border border-amber-400 bg-amber-50/70 dark:bg-amber-950/30 p-4 text-sm flex items-start gap-2">
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-3">
          <p>{message} Complete the previous step before continuing.</p>
          <Link
            to={to}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            {label}
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}

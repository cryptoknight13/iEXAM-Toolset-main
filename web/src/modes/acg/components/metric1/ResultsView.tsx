interface Failure {
  action: string;
  predicate: string;
}

interface Props {
  explanation: string;
  cves: string[];
  failures?: Failure[];
}

const EXPLANATION_MODEL = "nvidia/llama-3.3-nemotron-super-49b-v1.5";

function stripExplanationPrefix(text: string): string {
  return text.replace(
    /^\s*(?:generated\s+explanation|explanation)\s*:\s*/i,
    "",
  );
}

export function ResultsView({ explanation, cves, failures = [] }: Props) {
  return (
    <div className="space-y-4">
      {failures.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold mb-2">Plan failures</h3>
          <ul className="space-y-2">
            {failures.map((f, i) => (
              <li
                key={i}
                className="rounded-md border border-amber-400 bg-amber-50/70 p-3 text-xs text-amber-900 space-y-1"
              >
                <div>
                  <span className="font-semibold">Failing action: </span>
                  <span className="font-mono break-all">{f.action}</span>
                </div>
                <div>
                  <span className="font-semibold">Unsatisfied predicate: </span>
                  <span className="font-mono break-all">{f.predicate}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <div className="flex items-baseline justify-between mb-2 gap-3">
          <h3 className="text-sm font-semibold">
            Why no path or plan exists for target?
          </h3>
          <span className="text-[10px] text-muted-foreground font-mono truncate">
            {EXPLANATION_MODEL} generated explanation
          </span>
        </div>
        <pre className="text-sm whitespace-pre-wrap bg-muted/30 rounded-md p-3">
          {stripExplanationPrefix(explanation)}
        </pre>
      </section>
      <section>
        <h3 className="text-sm font-semibold mb-2">CVEs</h3>
        {cves.length === 0 ? (
          <p className="text-sm text-muted-foreground">No CVEs identified.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {cves.map((cve) => (
              <li
                key={cve}
                className="text-xs bg-muted px-2 py-1 rounded-md font-mono"
              >
                {cve}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

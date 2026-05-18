interface Props {
  explanation: string;
  cves: string[];
}

export function ResultsView({ explanation, cves }: Props) {
  return (
    <div className="space-y-4">
      <section>
        <h3 className="text-sm font-semibold mb-2">Explanation</h3>
        <pre className="text-sm whitespace-pre-wrap bg-muted/30 rounded-md p-3">
          {explanation}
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

import { useState } from "react";
import { Download, FileCode2, Loader2 } from "lucide-react";
import {
  pddlDownloadUrl,
  useGeneratePddl,
  usePddlFile,
} from "@/modes/acg/lib/api";
import type { PddlKind } from "@/modes/acg/lib/schemas";

interface Props {
  pddlReady: boolean;
  canGenerate: boolean;
}

export function PddlPanel({ pddlReady, canGenerate }: Props) {
  const [activeKind, setActiveKind] = useState<PddlKind>("domain");
  const generate = useGeneratePddl();
  const domain = usePddlFile("domain", pddlReady);
  const problem = usePddlFile("problem", pddlReady);

  const active = activeKind === "domain" ? domain : problem;

  return (
    <section className="space-y-3">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileCode2 className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">PDDL</h3>
        </div>
        <button
          type="button"
          onClick={() => generate.mutate()}
          disabled={!canGenerate || generate.isPending}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {generate.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
          {pddlReady ? "Regenerate PDDL" : "Generate PDDL"}
        </button>
      </header>

      {!canGenerate && (
        <p className="text-xs text-muted-foreground">
          Load all four files and pass consistency checks to enable generation.
        </p>
      )}

      {generate.error && (
        <p className="text-xs text-destructive">
          {generate.error.message ?? "Generation failed"}
        </p>
      )}

      {pddlReady && (
        <div className="rounded-md border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <div className="flex gap-1">
              {(["domain", "problem"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setActiveKind(k)}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    activeKind === k
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {k === "domain" ? "NetDomain.pddl" : "NetProblem.pddl"}
                </button>
              ))}
            </div>
            <a
              href={pddlDownloadUrl(activeKind)}
              download
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <Download className="h-3 w-3" />
              Download
            </a>
          </div>
          <pre className="max-h-72 overflow-auto bg-muted/30 p-3 text-[11px] leading-relaxed">
            {active.isLoading
              ? "Loading…"
              : active.error
                ? "Failed to load file"
                : (active.data?.content ?? "")}
          </pre>
        </div>
      )}
    </section>
  );
}

import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModeSelector } from "@/modes/acg/components/start/ModeSelector";
import { SourcePicker, type DataSource } from "@/modes/acg/components/start/SourcePicker";

/**
 * ACG Start page.
 *
 * Slice 3 scope: Mode selector + Source picker UI only. Selecting a source
 * shows a placeholder explaining that the next slice (Plan 2) wires up the
 * actual upload / example loaders.
 */
export default function StartPage() {
  const [source, setSource] = useState<DataSource | null>(null);

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Start</h1>
        <p className="text-sm text-muted-foreground">
          Pick a mode and a data source to begin a new analysis.
        </p>
      </header>

      <ModeSelector selected="acg" />

      {source === null ? (
        <SourcePicker selected={source} onSelect={setSource} />
      ) : (
        <NextStepPlaceholder source={source} onChangeSource={() => setSource(null)} />
      )}
    </div>
  );
}

function NextStepPlaceholder({
  source,
  onChangeSource,
}: {
  source: DataSource;
  onChangeSource: () => void;
}) {
  const label = source === "new" ? "New Network Data" : "Use Example Data";
  return (
    <section className="rounded-lg border bg-card p-6 space-y-3">
      <button
        type="button"
        onClick={onChangeSource}
        className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
      >
        <ArrowLeft className="h-3 w-3" />
        Change source
      </button>
      <h3 className="text-base font-medium">Selected: {label}</h3>
      <p className="text-sm text-muted-foreground">
        The upload and example-loader UI lands in the next plan (functional
        Start page). The picker on this page is hooked up; everything
        downstream is intentionally a placeholder for now.
      </p>
      <Button disabled variant="outline">
        Continue (disabled — coming in Plan 2)
      </Button>
    </section>
  );
}

import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { ModeSelector } from "@/modes/acg/components/start/ModeSelector";
import { SourcePicker, type DataSource } from "@/modes/acg/components/start/SourcePicker";
import { FileDropZone } from "@/modes/acg/components/start/FileDropZone";
import { DatasetSummary } from "@/modes/acg/components/start/DatasetSummary";
import { useDataset } from "@/modes/acg/lib/api";
import { SLOT_NAMES } from "@/modes/acg/lib/schemas";

export default function StartPage() {
  const [source, setSource] = useState<DataSource | null>(null);
  const dataset = useDataset();

  const allFilled =
    dataset.data !== undefined &&
    SLOT_NAMES.every((s) => dataset.data!.slots[s].filled);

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
      ) : source === "new" ? (
        <SectionWithChangeBack onChangeSource={() => setSource(null)}>
          <FileDropZone />
        </SectionWithChangeBack>
      ) : (
        <SectionWithChangeBack onChangeSource={() => setSource(null)}>
          <ExamplePlaceholder />
        </SectionWithChangeBack>
      )}

      {allFilled && dataset.data && <DatasetSummary status={dataset.data} />}
    </div>
  );
}

function SectionWithChangeBack({
  children,
  onChangeSource,
}: {
  children: React.ReactNode;
  onChangeSource: () => void;
}) {
  return (
    <section className="space-y-4">
      <button
        type="button"
        onClick={onChangeSource}
        className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
      >
        <ArrowLeft className="h-3 w-3" />
        Change source
      </button>
      {children}
    </section>
  );
}

function ExamplePlaceholder() {
  return (
    <div className="rounded-lg border bg-card p-6 space-y-2">
      <h3 className="text-base font-medium">Use Example Data</h3>
      <p className="text-sm text-muted-foreground">
        The bundled-example loader lands in Slice 5 of this plan.
      </p>
    </div>
  );
}

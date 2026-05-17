import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { ModeSelector } from "@/modes/acg/components/start/ModeSelector";
import { SourcePicker, type DataSource } from "@/modes/acg/components/start/SourcePicker";
import { FileDropZone } from "@/modes/acg/components/start/FileDropZone";
import { DatasetSummary } from "@/modes/acg/components/start/DatasetSummary";
import { ExampleList } from "@/modes/acg/components/start/ExampleList";
import { GraphPreview } from "@/modes/acg/components/start/GraphPreview";
import { PddlPanel } from "@/modes/acg/components/start/PddlPanel";
import { useDataset } from "@/modes/acg/lib/api";
import { SLOT_NAMES } from "@/modes/acg/lib/schemas";

export default function StartPage() {
  const [source, setSource] = useState<DataSource | null>(null);
  const [engaged, setEngaged] = useState(false);
  const dataset = useDataset();

  function changeSource() {
    setSource(null);
    setEngaged(false);
  }

  const allFilled =
    dataset.data !== undefined &&
    SLOT_NAMES.every((s) => dataset.data!.slots[s].filled);

  const consistencyOk = dataset.data?.consistency?.ok ?? false;
  const canGenerate = allFilled && consistencyOk;
  const pddlReady = dataset.data?.pddl_ready ?? false;

  return (
    <div className="max-w-6xl mx-auto space-y-8">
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
        <SectionWithChangeBack onChangeSource={changeSource}>
          <FileDropZone onLoaded={() => setEngaged(true)} />
        </SectionWithChangeBack>
      ) : (
        <SectionWithChangeBack onChangeSource={changeSource}>
          <ExampleList onLoaded={() => setEngaged(true)} />
        </SectionWithChangeBack>
      )}

      {engaged && allFilled && dataset.data && (
        <DatasetSummary status={dataset.data} />
      )}

      {engaged && allFilled && <GraphPreview enabled={allFilled} />}

      {engaged && allFilled && (
        <PddlPanel pddlReady={pddlReady} canGenerate={canGenerate} />
      )}

      {engaged && pddlReady && (
        <div className="flex justify-end">
          <Link
            to="/acg/plan"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Continue to Plan
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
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

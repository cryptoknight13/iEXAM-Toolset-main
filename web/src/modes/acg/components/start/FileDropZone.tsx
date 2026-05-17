import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDataset, useResetDataset } from "@/modes/acg/lib/api";
import { SLOT_NAMES, type SlotName } from "@/modes/acg/lib/schemas";
import { FileSlot } from "./FileSlot";
import { ConsistencyResult } from "./ConsistencyResult";

interface Props {
  onLoaded?: () => void;
}

export function FileDropZone({ onLoaded }: Props = {}) {
  const dataset = useDataset();
  const reset = useResetDataset();

  if (dataset.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading dataset state...
      </div>
    );
  }
  if (dataset.error) {
    return (
      <div className="rounded-lg border border-destructive bg-card p-4 text-sm text-destructive">
        Failed to load dataset state: {dataset.error.message}
      </div>
    );
  }

  const status = dataset.data!;
  const anyFilled = SLOT_NAMES.some((slot) => status.slots[slot].filled);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Upload network data</h3>
        {anyFilled && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => reset.mutate()}
            disabled={reset.isPending}
          >
            <RefreshCw className="h-3 w-3 mr-1" />
            Reset all
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {SLOT_NAMES.map((slot: SlotName) => (
          <FileSlot
            key={slot}
            slot={slot}
            state={status.slots[slot]}
            onLoaded={onLoaded}
          />
        ))}
      </div>

      <ConsistencyResult result={status.consistency} />
    </div>
  );
}

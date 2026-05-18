import { Loader2 } from "lucide-react";

export function PrepareGate() {
  return (
    <div className="flex items-center gap-2 text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>Preparing Metric 1 files...</span>
    </div>
  );
}

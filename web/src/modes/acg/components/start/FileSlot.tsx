import { useRef, useState } from "react";
import { CheckCircle2, FileWarning, Upload, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import {
  CANONICAL_FILENAME,
  SLOT_LABEL,
  type SlotName,
  type SlotState,
  validateSlotPayload,
} from "@/modes/acg/lib/schemas";
import { useUploadSlot } from "@/modes/acg/lib/api";

interface Props {
  slot: SlotName;
  state: SlotState;
  onLoaded?: () => void;
}

type LocalState =
  | { kind: "idle" }
  | { kind: "validating"; filename: string }
  | { kind: "schema-error"; filename: string; message: string }
  | { kind: "uploading"; filename: string }
  | { kind: "server-error"; filename: string; message: string }
  | { kind: "uploaded"; filename: string; count: number };

export function FileSlot({ slot, state, onLoaded }: Props) {
  const [local, setLocal] = useState<LocalState>({ kind: "idle" });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadSlot();

  function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setLocal({ kind: "validating", filename: file.name });
    file.text().then((text) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch (err) {
        setLocal({
          kind: "schema-error",
          filename: file.name,
          message: `Not valid JSON: ${(err as Error).message}`,
        });
        return;
      }
      const outcome = validateSlotPayload(slot, parsed);
      if (!outcome.ok) {
        setLocal({
          kind: "schema-error",
          filename: file.name,
          message: outcome.message ?? "Schema validation failed",
        });
        return;
      }
      setLocal({ kind: "uploading", filename: file.name });
      upload.mutate(
        { slot, file },
        {
          onSuccess: (resp) => {
            setLocal({ kind: "uploaded", filename: file.name, count: resp.stats.count });
            onLoaded?.();
          },
          onError: (err) =>
            setLocal({
              kind: "server-error",
              filename: file.name,
              message: extractServerMessage(err),
            }),
        },
      );
    });
  }

  const filledFromServer = state.filled && state.stats !== null;
  const showCommitted =
    filledFromServer &&
    (local.kind === "idle" || local.kind === "uploaded");

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        handleFiles(e.dataTransfer.files);
      }}
      className={cn(
        "rounded-lg border bg-card p-4 space-y-3 transition-colors",
        local.kind === "schema-error" || local.kind === "server-error"
          ? "border-destructive"
          : showCommitted
          ? "border-primary"
          : "border-border hover:border-primary/50",
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{SLOT_LABEL[slot]}</p>
          <p className="text-xs text-muted-foreground font-mono">
            saved as {CANONICAL_FILENAME[slot]}
          </p>
        </div>
        <SlotStatusIcon local={local} committed={showCommitted} />
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={local.kind === "validating" || local.kind === "uploading"}
        >
          <Upload className="h-3 w-3 mr-1" />
          Choose file
        </Button>
        <span className="text-xs text-muted-foreground truncate">
          or drag a file here
        </span>
      </div>

      <SlotMessage local={local} state={state} />
    </div>
  );
}

function SlotStatusIcon({
  local,
  committed,
}: {
  local: LocalState;
  committed: boolean;
}) {
  if (local.kind === "schema-error" || local.kind === "server-error") {
    return <XCircle className="h-4 w-4 text-destructive" aria-label="Error" />;
  }
  if (local.kind === "validating" || local.kind === "uploading") {
    return <FileWarning className="h-4 w-4 text-muted-foreground animate-pulse" />;
  }
  if (local.kind === "uploaded" || committed) {
    return <CheckCircle2 className="h-4 w-4 text-primary" aria-label="OK" />;
  }
  return null;
}

function SlotMessage({ local, state }: { local: LocalState; state: SlotState }) {
  switch (local.kind) {
    case "idle":
      if (state.filled && state.stats) {
        return (
          <p className="text-xs text-muted-foreground">
            <span className="text-primary">✓ Loaded</span> · {state.stats.count} entries
          </p>
        );
      }
      return <p className="text-xs text-muted-foreground">— empty —</p>;
    case "validating":
      return <p className="text-xs text-muted-foreground">Validating {local.filename}...</p>;
    case "schema-error":
      return (
        <p className="text-xs text-destructive break-words">
          {local.filename}: {local.message}
        </p>
      );
    case "uploading":
      return <p className="text-xs text-muted-foreground">Uploading {local.filename}...</p>;
    case "server-error":
      return (
        <p className="text-xs text-destructive break-words">
          {local.filename}: {local.message}
        </p>
      );
    case "uploaded":
      return (
        <p className="text-xs">
          <span className="text-primary">✓ Uploaded</span> {local.filename} · {local.count} entries
        </p>
      );
  }
}

function extractServerMessage(err: unknown): string {
  if (err && typeof err === "object" && "body" in err) {
    const body = (err as { body: unknown }).body;
    if (body && typeof body === "object" && "error" in body) {
      const inner = (body as { error: { message?: string } }).error;
      if (inner?.message) return inner.message;
    }
  }
  return err instanceof Error ? err.message : "Upload failed";
}

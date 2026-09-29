import { useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LogPayload {
  path: string;
  exists: boolean;
  bytes: number;
  lines_returned: number;
  text: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
}

const POLL_MS = 2000;

/** Slide-over panel that streams `Logs/log.txt` from the api via polling. */
export function LogsDrawer({ open, onClose }: Props) {
  const [payload, setPayload] = useState<LogPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const preRef = useRef<HTMLPreElement | null>(null);

  async function fetchLogs(signal?: AbortSignal) {
    setLoading(true);
    try {
      const res = await fetch("/api/logs?tail=1000", { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as LogPayload;
      setPayload(data);
      setError(null);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  // Poll while drawer is open.
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    fetchLogs(controller.signal);
    const id = setInterval(() => fetchLogs(controller.signal), POLL_MS);
    return () => {
      controller.abort();
      clearInterval(id);
    };
  }, [open]);

  // Auto-scroll to bottom on new content.
  useEffect(() => {
    if (!autoScroll || !preRef.current) return;
    preRef.current.scrollTop = preRef.current.scrollHeight;
  }, [payload?.text, autoScroll]);

  // Close on Escape.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="flex-1 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="w-full max-w-2xl h-full bg-card border-l shadow-xl flex flex-col">
        <header className="flex items-center justify-between px-4 py-3 border-b">
          <div>
            <h2 className="text-sm font-semibold">Backend logs</h2>
            <p className="text-xs text-muted-foreground">
              {payload?.exists
                ? `${payload.lines_returned} lines · ${(payload.bytes / 1024).toFixed(1)} KB`
                : payload && !payload.exists
                  ? "Log file does not exist yet"
                  : "Loading..."}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => fetchLogs()}
              disabled={loading}
              aria-label="Refresh"
              title="Refresh"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
            <label className="text-xs text-muted-foreground flex items-center gap-1 px-2">
              <input
                type="checkbox"
                checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
              />
              Auto-scroll
            </label>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <div className="flex-1 overflow-hidden">
          {error ? (
            <div className="p-4 text-sm text-destructive">
              Failed to load logs: {error}
            </div>
          ) : (
            <pre
              ref={preRef}
              className="h-full overflow-auto px-4 py-3 text-xs font-mono whitespace-pre-wrap break-words bg-muted/30"
            >
              {payload?.text ?? ""}
            </pre>
          )}
        </div>

        <footer className="px-4 py-2 border-t text-xs text-muted-foreground truncate">
          {payload?.path ?? "/Logs/log.txt"}
        </footer>
      </aside>
    </div>
  );
}

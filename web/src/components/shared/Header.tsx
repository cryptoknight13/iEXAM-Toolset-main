import { useState } from "react";
import { FileText, HelpCircle, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModeBadge } from "./ModeBadge";
import { ThemeToggle } from "./ThemeToggle";
import { LogsDrawer } from "./LogsDrawer";

/** Top app header. Brand on the left, global actions on the right. */
export function Header() {
  const [logsOpen, setLogsOpen] = useState(false);

  return (
    <header className="h-14 border-b bg-card flex items-center justify-between px-4 shrink-0">
      <div className="flex items-center gap-3">
        <span className="text-lg font-semibold tracking-tight">
          i-<span className="text-primary">EXAM</span>
        </span>
        <ModeBadge />
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="gap-2"
          aria-label="View logs"
          title="View logs"
          onClick={() => setLogsOpen(true)}
        >
          <FileText className="h-4 w-4" />
          <span className="hidden sm:inline">Logs</span>
        </Button>
        <ThemeToggle />
        <Button variant="ghost" size="icon" aria-label="Help">
          <HelpCircle className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Settings">
          <Settings className="h-4 w-4" />
        </Button>
      </div>

      <LogsDrawer open={logsOpen} onClose={() => setLogsOpen(false)} />
    </header>
  );
}

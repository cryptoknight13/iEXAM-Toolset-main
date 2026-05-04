import { Badge } from "@/components/ui/badge";
import { useMode } from "@/app/ModeProvider";
import { MODE_LABELS, MODE_SHORT } from "@/lib/types/modes";

/** Header badge showing the active mode (later: opens a switcher dropdown). */
export function ModeBadge() {
  const mode = useMode();
  return (
    <Badge
      variant="secondary"
      title={MODE_LABELS[mode]}
      className="font-mono uppercase tracking-wider"
    >
      {MODE_SHORT[mode]} mode
    </Badge>
  );
}

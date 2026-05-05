import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { ENABLED_MODES, MODE_LABELS, MODE_SHORT, MODES, type Mode } from "@/lib/types/modes";

interface Props {
  selected: Mode;
}

/**
 * Mode selector with three cards. Only modes in `ENABLED_MODES` are clickable.
 * For now ACG is the only enabled mode; the control exists to establish the
 * visual pattern for when RG/SG come online.
 */
export function ModeSelector({ selected }: Props) {
  return (
    <section aria-labelledby="mode-selector-title">
      <h2 id="mode-selector-title" className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
        Mode
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {MODES.map((mode) => (
          <ModeCard
            key={mode}
            mode={mode}
            selected={mode === selected}
            enabled={ENABLED_MODES.includes(mode)}
          />
        ))}
      </div>
    </section>
  );
}

function ModeCard({
  mode,
  selected,
  enabled,
}: {
  mode: Mode;
  selected: boolean;
  enabled: boolean;
}) {
  return (
    <Card
      aria-disabled={!enabled}
      aria-pressed={selected}
      className={cn(
        "transition-colors",
        enabled
          ? selected
            ? "border-primary ring-1 ring-primary"
            : "hover:border-primary/50 cursor-pointer"
          : "opacity-60 cursor-not-allowed",
      )}
    >
      <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-mono uppercase tracking-wider">
          {MODE_SHORT[mode]}
        </CardTitle>
        {!enabled && <Badge variant="secondary">Coming soon</Badge>}
        {selected && enabled && <Badge>Active</Badge>}
      </CardHeader>
      <CardContent>
        <p className="text-sm text-foreground">{MODE_LABELS[mode]}</p>
      </CardContent>
    </Card>
  );
}

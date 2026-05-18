import { NavLink } from "react-router-dom";
import {
  Activity,
  BarChart3,
  GaugeCircle,
  PlayCircle,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useMode } from "@/app/ModeProvider";
import { MODE_LABELS } from "@/lib/types/modes";
import { useDataset, useGoals, useOptimalPlan } from "@/modes/acg/lib/api";

interface NavItem {
  to: string;
  label: string;
  icon: typeof Upload;
  /** When defined and false, the item is rendered disabled with this tooltip. */
  disabledReason?: string;
}

/** Left navigation. Items adapt to the active mode; disabled items show a tooltip. */
export function Sidebar() {
  const mode = useMode();
  const dataset = useDataset();
  const pddlReady = dataset.data?.pddl_ready ?? false;
  const goals = useGoals(pddlReady);
  const optimal = useOptimalPlan(pddlReady);
  const currentGoal = goals.data?.current ?? null;
  const optimalReady = (optimal.data?.steps?.length ?? 0) > 0;

  const metric1DisabledReason = !pddlReady
    ? "Available after PDDL is generated on Start"
    : !currentGoal
      ? "Pick a goal on the Plan page first"
      : !optimalReady
        ? "Generate an optimal plan first"
        : undefined;

  const items: NavItem[] = [
    { to: `/${mode}`, label: "Start", icon: Upload },
    {
      to: `/${mode}/plan`,
      label: "Plan",
      icon: PlayCircle,
      disabledReason: pddlReady
        ? undefined
        : "Available after PDDL is generated on Start",
    },
    {
      to: `/${mode}/metric1`,
      label: "Metric 1",
      icon: GaugeCircle,
      disabledReason: metric1DisabledReason,
    },
    {
      to: `/${mode}/metric2`,
      label: "Metric 2",
      icon: BarChart3,
      disabledReason: "Available after a plan exists",
    },
  ];

  return (
    <aside className="w-56 shrink-0 border-r bg-card flex flex-col">
      <div className="px-4 py-3 border-b">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          Mode
        </p>
        <p className="text-sm font-medium">{MODE_LABELS[mode]}</p>
      </div>

      <nav className="flex-1 p-2 space-y-1">
        {items.map((item) =>
          item.disabledReason ? (
            <DisabledNavItem key={item.to} item={item} />
          ) : (
            <ActiveNavItem key={item.to} item={item} />
          ),
        )}
      </nav>

      <DatasetFooter />
    </aside>
  );
}

function DatasetFooter() {
  const dataset = useDataset();
  return (
    <div className="px-3 py-3 border-t text-xs text-muted-foreground">
      <p className="uppercase tracking-wider mb-1">Dataset</p>
      <DatasetFooterBody />
    </div>
  );

  function DatasetFooterBody() {
    if (dataset.isLoading) return <p>Loading...</p>;
    if (dataset.error) return <p className="text-destructive">Unavailable</p>;
    const status = dataset.data!;
    const filled = (Object.values(status.slots) as { filled: boolean }[]).filter(
      (s) => s.filled,
    ).length;
    if (filled === 0) return <p>No dataset loaded</p>;
    if (filled < 4) return <p>{filled} of 4 files loaded</p>;
    return (
      <>
        <p className="text-primary">All 4 files loaded</p>
        {status.consistency && !status.consistency.ok && (
          <p className="text-destructive">Consistency: failing</p>
        )}
      </>
    );
  }
}

function ActiveNavItem({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors",
          isActive
            ? "bg-primary/10 text-primary"
            : "text-foreground hover:bg-muted",
        )
      }
    >
      <Icon className="h-4 w-4" />
      <span>{item.label}</span>
    </NavLink>
  );
}

function DisabledNavItem({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <div
      role="link"
      aria-disabled="true"
      title={item.disabledReason}
      className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium text-muted-foreground cursor-not-allowed opacity-60"
    >
      <Icon className="h-4 w-4" />
      <span>{item.label}</span>
      <Activity className="h-3 w-3 ml-auto" aria-hidden="true" />
    </div>
  );
}

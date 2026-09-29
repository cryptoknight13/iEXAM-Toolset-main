import { useState } from "react";

interface Props {
  nodes: string[];
  goal: string | null;
  disabled?: boolean;
  onSave: (nodes: string[]) => void;
}

export function InitialStatePicker({ nodes, goal, disabled, onSave }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (node: string) => {
    if (goal && node === goal) return; // goal is locked
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(node)) next.delete(node);
      else next.add(node);
      return next;
    });
  };

  // Always show the goal in the list, but lock it (unselectable).
  const allNodes = goal && !nodes.includes(goal) ? [goal, ...nodes] : nodes;
  const mid = Math.ceil(allNodes.length / 2);
  const left = allNodes.slice(0, mid);
  const right = allNodes.slice(mid);
  const list = Array.from(selected);

  return (
    <div className="rounded-md border bg-card p-4 space-y-3">
      <header className="space-y-1">
        <h2 className="text-sm font-semibold">
          Select initially compromised nodes
        </h2>
        <p className="text-xs text-muted-foreground">
          Pick one or more nodes the attacker has already compromised. Goal node
          {goal ? <> (<span className="font-mono">{goal}</span>)</> : null} is
          shown but locked — you cannot mark the goal as compromised.
        </p>
      </header>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Column items={left} selected={selected} onToggle={toggle} disabled={disabled} goal={goal} />
        <Column items={right} selected={selected} onToggle={toggle} disabled={disabled} goal={goal} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {list.length === 0
            ? "Nothing selected"
            : `Selected: ${list.join(", ")}`}
        </p>
        <button
          type="button"
          disabled={disabled || list.length === 0}
          onClick={() => onSave(list)}
          className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Save initial state
        </button>
      </div>
    </div>
  );
}

function Column({
  items,
  selected,
  onToggle,
  disabled,
  goal,
}: {
  items: string[];
  selected: Set<string>;
  onToggle: (n: string) => void;
  disabled?: boolean;
  goal: string | null;
}) {
  return (
    <ul className="space-y-1">
      {items.map((node) => {
        const isGoal = goal !== null && node === goal;
        const checked = selected.has(node);
        const locked = isGoal || disabled;
        return (
          <li key={node}>
            <label
              title={isGoal ? "Goal node — cannot be marked as compromised" : undefined}
              className={`flex items-center gap-2 rounded-md px-2 py-1 text-sm transition-colors ${
                checked ? "bg-primary/10" : isGoal ? "bg-muted/60" : "hover:bg-muted/40"
              } ${locked ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={locked}
                onChange={() => onToggle(node)}
                className="accent-primary"
              />
              <span className="font-mono">{node}</span>
              {isGoal && (
                <span className="ml-auto text-[10px] uppercase tracking-wider text-muted-foreground">
                  goal · locked
                </span>
              )}
            </label>
          </li>
        );
      })}
    </ul>
  );
}

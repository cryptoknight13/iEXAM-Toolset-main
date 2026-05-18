import { useState } from "react";

interface Props {
  onRun: (choice: "with" | "without") => void;
  disabled?: boolean;
}

export function HeuristicPicker({ onRun, disabled }: Props) {
  const [choice, setChoice] = useState<"with" | "without">("without");
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">Heuristic</p>
      <div className="flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="m1-heuristic"
            value="without"
            checked={choice === "without"}
            onChange={() => setChoice("without")}
            disabled={disabled}
          />
          <span>Without heuristic</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="m1-heuristic"
            value="with"
            checked={choice === "with"}
            onChange={() => setChoice("with")}
            disabled={disabled}
          />
          <span>With heuristic</span>
        </label>
      </div>
      <button
        type="button"
        className="px-3 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
        disabled={disabled}
        onClick={() => onRun(choice)}
      >
        Generate options
      </button>
    </div>
  );
}

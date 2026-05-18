import { useState } from "react";

interface Option {
  label: string;
  raw: string;
}

interface Props {
  options: Option[];
  onSelect: (raw: string) => void;
}

export function OptionsList({ options, onSelect }: Props) {
  return (
    <ul className="space-y-2">
      {options.map((opt) => (
        <Row key={opt.raw} option={opt} onSelect={onSelect} />
      ))}
    </ul>
  );
}

function Row({ option, onSelect }: { option: Option; onSelect: (raw: string) => void }) {
  const [showRaw, setShowRaw] = useState(false);
  return (
    <li className="border rounded-md p-3 hover:bg-muted/40">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className="flex-1 text-left text-sm font-medium"
          onClick={() => onSelect(option.raw)}
        >
          {option.label}
        </button>
        <button
          type="button"
          aria-label="Show raw"
          className="text-xs text-muted-foreground underline"
          onClick={() => setShowRaw((s) => !s)}
        >
          {showRaw ? "Hide raw" : "Show raw"}
        </button>
      </div>
      {showRaw && (
        <pre className="mt-2 text-xs text-muted-foreground whitespace-pre-wrap">
          {option.raw}
        </pre>
      )}
    </li>
  );
}

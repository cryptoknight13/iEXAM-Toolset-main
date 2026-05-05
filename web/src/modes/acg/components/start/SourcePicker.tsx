import { FilePlus2, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type DataSource = "new" | "example";

interface Props {
  selected: DataSource | null;
  onSelect: (source: DataSource) => void;
}

/** Two-card picker: upload custom data or load a bundled example. */
export function SourcePicker({ selected, onSelect }: Props) {
  return (
    <section aria-labelledby="source-picker-title">
      <h2
        id="source-picker-title"
        className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3"
      >
        Data source
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <SourceCard
          icon={<FilePlus2 className="h-5 w-5 text-primary" />}
          title="New Network Data"
          description="Upload your own 4 JSON files (nodes, edges, CVEs, CVE-in-node)."
          ctaLabel="Choose"
          isSelected={selected === "new"}
          onClick={() => onSelect("new")}
        />
        <SourceCard
          icon={<Package className="h-5 w-5 text-primary" />}
          title="Use Example Data"
          description="Load a bundled sample network — perfect for testing and demos."
          ctaLabel="Choose"
          isSelected={selected === "example"}
          onClick={() => onSelect("example")}
        />
      </div>
    </section>
  );
}

function SourceCard({
  icon,
  title,
  description,
  ctaLabel,
  isSelected,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  ctaLabel: string;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <Card
      className={`transition-colors ${
        isSelected ? "border-primary ring-1 ring-primary" : "hover:border-primary/50"
      }`}
    >
      <CardHeader className="flex-row items-center gap-3 space-y-0">
        {icon}
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{description}</p>
        <Button onClick={onClick} variant={isSelected ? "default" : "outline"}>
          {ctaLabel}
        </Button>
      </CardContent>
    </Card>
  );
}

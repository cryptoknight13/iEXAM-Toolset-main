import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DatasetStatus } from "@/modes/acg/lib/schemas";

interface Props {
  status: DatasetStatus;
}

export function DatasetSummary({ status }: Props) {
  const totals = {
    nodes: status.slots.nodes.stats?.count ?? 0,
    edges: status.slots.edges.stats?.count ?? 0,
    cves: status.slots.cves.stats?.count ?? 0,
    cve_in_node: status.slots.cve_in_node.stats?.count ?? 0,
  };
  return (
    <Card className="border-primary">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-primary" />
          Dataset loaded
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <Stat label="Nodes" value={totals.nodes} />
          <Stat label="Edges" value={totals.edges} />
          <Stat label="CVEs" value={totals.cves} />
          <Stat label="CVE links" value={totals.cve_in_node} />
        </dl>
        <p className="text-xs text-muted-foreground">
          Graph preview and PDDL generation are added in the next slice.
        </p>
        <Button disabled variant="outline">
          Continue (disabled — coming in Plan 2b)
        </Button>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

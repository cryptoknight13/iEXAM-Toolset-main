import { useEffect, useRef } from "react";
import cytoscape, { type Core, type ElementDefinition } from "cytoscape";
import { useGraph } from "@/modes/acg/lib/api";

interface Props {
  enabled: boolean;
}

export function GraphPreview({ enabled }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const { data, isLoading, error } = useGraph(enabled);

  useEffect(() => {
    if (!containerRef.current || !data) return;
    const elements: ElementDefinition[] = [
      ...data.nodes.map((n) => ({
        data: {
          id: n.id,
          label: `${n.label}${n.cve_count > 0 ? ` (${n.cve_count})` : ""}`,
          attacker: n.is_attacker,
          cves: n.cve_count,
        },
      })),
      ...data.edges.map((e) => ({
        data: { id: e.id, source: e.source, target: e.target },
      })),
    ];

    cyRef.current?.destroy();
    cyRef.current = cytoscape({
      container: containerRef.current,
      elements,
      layout: { name: "cose", animate: false, padding: 24 },
      style: [
        {
          selector: "node",
          style: {
            "background-color": "#2563eb",
            label: "data(label)",
            color: "#1e293b",
            "font-size": "10px",
            "text-valign": "bottom",
            "text-margin-y": 6,
            width: 28,
            height: 28,
            "border-width": 1,
            "border-color": "#1e40af",
          },
        },
        {
          selector: "node[?attacker]",
          style: {
            "background-color": "#dc2626",
            "border-color": "#991b1b",
            width: 36,
            height: 36,
            shape: "diamond",
          },
        },
        {
          selector: "node[cves > 0]",
          style: { "background-color": "#f59e0b", "border-color": "#b45309" },
        },
        {
          selector: "edge",
          style: {
            width: 1.5,
            "line-color": "#94a3b8",
            "target-arrow-color": "#94a3b8",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
          },
        },
      ],
    });
    return () => {
      cyRef.current?.destroy();
      cyRef.current = null;
    };
  }, [data]);

  if (!enabled) return null;

  return (
    <section className="space-y-2">
      <header className="flex items-baseline justify-between">
        <h3 className="text-sm font-medium">Network preview</h3>
        {data && (
          <span className="text-xs text-muted-foreground">
            {data.nodes.length} nodes · {data.edges.length} edges
          </span>
        )}
      </header>
      <div className="rounded-md border bg-card overflow-hidden">
        {isLoading && (
          <div className="h-80 grid place-items-center text-sm text-muted-foreground">
            Loading graph…
          </div>
        )}
        {error && (
          <div className="h-80 grid place-items-center text-sm text-destructive">
            Failed to load graph
          </div>
        )}
        <div
          ref={containerRef}
          className="h-80 w-full"
          style={{ display: data ? "block" : "none" }}
        />
      </div>
    </section>
  );
}

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import cytoscape, { type Core, type ElementDefinition } from "cytoscape";
import dagre from "cytoscape-dagre";
import { X } from "lucide-react";
import { useGraph } from "@/modes/acg/lib/api";
import type { GraphNode } from "@/modes/acg/lib/schemas";

cytoscape.use(dagre);

interface Highlights {
  nodeIds?: string[];
  edgeIds?: string[];
  cveIds?: string[];
  goalNodeId?: string | null;
}

interface Props {
  enabled: boolean;
  highlights?: Highlights;
  heightClass?: string;
}

type Selection =
  | { kind: "node"; node: GraphNode }
  | { kind: "cvebox"; edgeLabel: string; cveIds: string[] }
  | null;

const ICON_MAP: Array<[RegExp, string]> = [
  [/attacker/i, "🛡️"],
  [/web/i, "🌐"],
  [/dns/i, "📡"],
  [/mail/i, "✉️"],
  [/ftp/i, "📁"],
  [/admin/i, "👑"],
  [/database|db /i, "🗄️"],
];

function iconFor(name: string, isAttacker: boolean): string {
  if (isAttacker) return "🛡️";
  for (const [re, icon] of ICON_MAP) {
    if (re.test(name)) return icon;
  }
  return "🖥️";
}

export function GraphPreview({
  enabled,
  highlights,
  heightClass = "h-[640px]",
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const { data, isLoading, error } = useGraph(enabled);
  const [selection, setSelection] = useState<Selection>(null);

  const highlightedNodes = useMemo(
    () => new Set(highlights?.nodeIds ?? []),
    [highlights?.nodeIds],
  );
  const highlightedEdges = useMemo(
    () => new Set(highlights?.edgeIds ?? []),
    [highlights?.edgeIds],
  );
  const highlightedCves = useMemo(
    () => new Set(highlights?.cveIds ?? []),
    [highlights?.cveIds],
  );
  const goalNodeId = highlights?.goalNodeId ?? null;

  const elements = useMemo<ElementDefinition[]>(() => {
    if (!data) return [];
    const out: ElementDefinition[] = [];
    const nodeById = new Map(data.nodes.map((n) => [n.id, n]));

    for (const n of data.nodes) {
      out.push({
        data: {
          id: n.id,
          kind: "node",
          label: `${iconFor(n.label, n.is_attacker)}  ${n.label}`,
          attacker: n.is_attacker,
          cves: n.cve_count,
          highlighted: highlightedNodes.has(n.id),
          goal: n.id === goalNodeId,
          payload: n,
        },
      });
    }

    for (const e of data.edges) {
      const tgt = nodeById.get(e.target);
      const tgtCves = tgt?.cve_ids ?? [];
      const isEdgeHighlighted = highlightedEdges.has(e.id);
      if (tgtCves.length === 0) {
        out.push({
          data: {
            id: `e::${e.id}`,
            source: e.source,
            target: e.target,
            kind: "plain",
            highlighted: isEdgeHighlighted,
          },
        });
      } else {
        const boxId = `cvebox::${e.id}`;
        const srcLabel = nodeById.get(e.source)?.label ?? e.source;
        const tgtLabel = tgt?.label ?? e.target;
        const usedCves = tgtCves.filter((c) => highlightedCves.has(c));
        const boxHighlighted = isEdgeHighlighted && usedCves.length > 0;
        out.push({
          data: {
            id: boxId,
            kind: "cvebox",
            label: `🐞 ${tgtCves.length} CVE${tgtCves.length > 1 ? "s" : ""}`,
            cveIds: tgtCves,
            edgeLabel: `${srcLabel} → ${tgtLabel}`,
            highlighted: boxHighlighted,
          },
        });
        out.push({
          data: {
            id: `e::${e.id}::pre`,
            source: e.source,
            target: boxId,
            kind: "attack",
            highlighted: boxHighlighted,
          },
        });
        out.push({
          data: {
            id: `e::${e.id}::post`,
            source: boxId,
            target: e.target,
            kind: "attack",
            highlighted: boxHighlighted,
          },
        });
      }
    }
    return out;
  }, [data, highlightedNodes, highlightedEdges, highlightedCves, goalNodeId]);

  useEffect(() => {
    if (!containerRef.current || elements.length === 0) return;

    cyRef.current?.destroy();
    cyRef.current = cytoscape({
      container: containerRef.current,
      elements,
      wheelSensitivity: 0.2,
      layout: {
        name: "dagre",
        // @ts-expect-error: dagre options are not typed in cytoscape core
        rankDir: "LR",
        nodeSep: 40,
        edgeSep: 20,
        rankSep: 110,
        padding: 24,
      },
      style: [
        {
          selector: "node[kind = 'node']",
          style: {
            "background-color": "#1e293b",
            shape: "round-rectangle",
            label: "data(label)",
            color: "#f8fafc",
            "font-size": "12px",
            "text-valign": "center",
            "text-halign": "center",
            "text-wrap": "wrap",
            "text-max-width": "120px",
            width: 130,
            height: 44,
            padding: "8px",
            "border-width": 1,
            "border-color": "#334155",
          },
        },
        {
          selector: "node[?attacker]",
          style: {
            "background-color": "#7f1d1d",
            "border-color": "#dc2626",
            color: "#fef2f2",
          },
        },
        {
          selector: "node[cves > 0]",
          style: { "border-color": "#f59e0b", "border-width": 2 },
        },
        {
          selector: "node[kind = 'cvebox']",
          style: {
            shape: "round-rectangle",
            "background-color": "#fef3c7",
            "border-color": "#b45309",
            "border-width": 1,
            label: "data(label)",
            color: "#7c2d12",
            "font-size": "10px",
            "font-weight": "bold",
            "text-valign": "center",
            "text-halign": "center",
            width: 78,
            height: 26,
          },
        },
        {
          selector: "edge[kind = 'plain']",
          style: {
            width: 1.5,
            "line-color": "#94a3b8",
            "target-arrow-color": "#94a3b8",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
          },
        },
        {
          selector: "edge[kind = 'attack']",
          style: {
            width: 1.5,
            "line-color": "#dc2626",
            "line-style": "dashed",
            "target-arrow-color": "#dc2626",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
          },
        },
        {
          selector: ":selected",
          style: { "overlay-color": "#3b82f6", "overlay-opacity": 0.2 },
        },
        {
          selector: "node[?highlighted][kind = 'node']",
          style: {
            "border-color": "#22c55e",
            "border-width": 3,
            "background-color": "#14532d",
            color: "#ecfccb",
          },
        },
        {
          selector: "node[?highlighted][kind = 'cvebox']",
          style: {
            "background-color": "#ef4444",
            "border-color": "#7f1d1d",
            color: "#ffffff",
            "border-width": 2,
          },
        },
        {
          selector: "node[?goal]",
          style: {
            "border-color": "#3b82f6",
            "border-width": 4,
            "background-color": "#1e3a8a",
            color: "#dbeafe",
          },
        },
        {
          selector: "edge[?highlighted]",
          style: {
            width: 3,
            "line-color": "#22c55e",
            "target-arrow-color": "#22c55e",
            "line-style": "solid",
          },
        },
        {
          selector: "edge[?highlighted][kind = 'attack']",
          style: {
            "line-color": "#ef4444",
            "target-arrow-color": "#ef4444",
            "line-style": "dashed",
          },
        },
      ],
    });

    cyRef.current.on("tap", "node", (evt) => {
      const d = evt.target.data();
      if (d.kind === "node") {
        setSelection({ kind: "node", node: d.payload as GraphNode });
      } else if (d.kind === "cvebox") {
        setSelection({
          kind: "cvebox",
          edgeLabel: d.edgeLabel,
          cveIds: d.cveIds,
        });
      }
    });
    cyRef.current.on("tap", (evt) => {
      if (evt.target === cyRef.current) setSelection(null);
    });

    return () => {
      cyRef.current?.destroy();
      cyRef.current = null;
    };
  }, [elements]);

  if (!enabled) return null;

  return (
    <section className="space-y-2">
      <header className="flex items-baseline justify-between">
        <h3 className="text-sm font-medium">Network preview</h3>
        {data && (
          <span className="text-xs text-muted-foreground">
            {data.nodes.length} nodes · {data.edges.length} edges ·{" "}
            {data.attack_edges.length} attack paths
          </span>
        )}
      </header>
      <div className="relative rounded-md border bg-card overflow-hidden">
        {isLoading && (
          <div className={`${heightClass} grid place-items-center text-sm text-muted-foreground`}>
            Loading graph…
          </div>
        )}
        {error && (
          <div className={`${heightClass} grid place-items-center text-sm text-destructive`}>
            Failed to load graph
          </div>
        )}
        <div
          ref={containerRef}
          className={`${heightClass} w-full`}
          style={{ display: data ? "block" : "none" }}
        />
        {data && (
          <Legend />
        )}
        {selection && data && (
          <DetailsPanel
            selection={selection}
            cves={data.cves}
            onClose={() => setSelection(null)}
          />
        )}
      </div>
    </section>
  );
}

function Legend() {
  return (
    <div className="absolute bottom-2 left-2 rounded-md border bg-card/95 px-3 py-2 text-[10px] text-muted-foreground shadow-sm space-y-1">
      <div className="flex items-center gap-2">
        <span className="inline-block w-3 h-3 rounded-sm bg-slate-800" />
        Node
      </div>
      <div className="flex items-center gap-2">
        <span className="inline-block w-3 h-3 rounded-sm bg-slate-800 border-2 border-amber-500" />
        Vulnerable
      </div>
      <div className="flex items-center gap-2">
        <span className="inline-block w-3 h-3 rounded-sm bg-red-900" />
        Attacker
      </div>
      <div className="flex items-center gap-2">
        <span className="inline-block w-3 h-2 bg-amber-100 border border-amber-700" />
        CVE box
      </div>
      <div className="flex items-center gap-2">
        <span className="inline-block w-6 h-px bg-slate-400" />
        Connectivity
      </div>
      <div className="flex items-center gap-2">
        <span
          className="inline-block w-6 h-px bg-red-600"
          style={{ borderTop: "1px dashed #dc2626" }}
        />
        Attack path
      </div>
    </div>
  );
}

function DetailsPanel({
  selection,
  cves,
  onClose,
}: {
  selection: NonNullable<Selection>;
  cves: Record<string, Record<string, unknown>>;
  onClose: () => void;
}) {
  return (
    <aside className="absolute top-2 right-2 w-80 max-h-[600px] overflow-auto rounded-md border bg-card shadow-lg">
      <header className="sticky top-0 flex items-center justify-between border-b bg-card px-3 py-2">
        <h4 className="text-sm font-medium">
          {selection.kind === "node" ? selection.node.label : selection.edgeLabel}
        </h4>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-muted-foreground hover:bg-muted"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </header>
      <div className="p-3 space-y-3">
        {selection.kind === "node" ? (
          <NodeDetails node={selection.node} cves={cves} />
        ) : (
          <CveList cveIds={selection.cveIds} cves={cves} />
        )}
      </div>
    </aside>
  );
}

function NodeDetails({
  node,
  cves,
}: {
  node: GraphNode;
  cves: Record<string, Record<string, unknown>>;
}) {
  const fields = Object.entries(node.attrs).filter(
    ([, v]) => v !== null && v !== undefined && v !== "",
  );
  return (
    <>
      <section>
        <h5 className="text-xs uppercase tracking-wider text-muted-foreground mb-1">
          Attributes
        </h5>
        <dl className="grid grid-cols-[80px_1fr] gap-x-3 gap-y-1 text-xs">
          {fields.map(([k, v]) => (
            <Fragment key={k}>
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="font-mono break-all">{String(v)}</dd>
            </Fragment>
          ))}
        </dl>
      </section>
      {node.cve_ids.length > 0 && (
        <section>
          <h5 className="text-xs uppercase tracking-wider text-muted-foreground mb-1">
            CVEs ({node.cve_ids.length})
          </h5>
          <CveList cveIds={node.cve_ids} cves={cves} />
        </section>
      )}
    </>
  );
}

function CveList({
  cveIds,
  cves,
}: {
  cveIds: string[];
  cves: Record<string, Record<string, unknown>>;
}) {
  return (
    <ul className="space-y-2">
      {cveIds.map((id) => {
        const c = cves[id] ?? {};
        return (
          <li key={id} className="rounded border bg-muted/30 p-2 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono font-medium">{id}</span>
              {typeof c.cvss_score === "number" && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                  CVSS {c.cvss_score}
                </span>
              )}
            </div>
            <dl className="grid grid-cols-[70px_1fr] gap-x-2 gap-y-0.5">
              {Object.entries(c)
                .filter(([k]) => k !== "cve-id" && k !== "cvss_score")
                .map(([k, v]) => (
                  <Fragment key={k}>
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="break-words">{String(v)}</dd>
                  </Fragment>
                ))}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}


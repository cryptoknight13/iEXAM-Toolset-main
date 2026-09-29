import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import cytoscape, { type Core, type ElementDefinition } from "cytoscape";
import dagre from "cytoscape-dagre";
import { Maximize2, Minimize2, X } from "lucide-react";
import { useGraph } from "@/modes/acg/lib/api";
import type { GraphNode, GraphPayload } from "@/modes/acg/lib/schemas";

cytoscape.use(dagre);

interface Highlights {
  nodeIds?: string[];
  edgeIds?: string[];
  cveIds?: string[];
  failureCveIds?: string[];
  /** Secondary overlay (Metric 2 results: final plan layered atop initial). */
  secondaryNodeIds?: string[];
  secondaryEdgeIds?: string[];
  secondaryCveIds?: string[];
  goalNodeId?: string | null;
}

interface Props {
  enabled: boolean;
  highlights?: Highlights;
  heightClass?: string;
  /** Optional data override. When provided, the internal useGraph call is
   *  skipped and this payload is used directly (Metric 2 graph swap). */
  dataOverride?: GraphPayload | null;
  overrideLoading?: boolean;
  overrideError?: unknown;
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
  dataOverride,
  overrideLoading,
  overrideError,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const useOverride = dataOverride !== undefined;
  const fetched = useGraph(enabled && !useOverride);
  const data = useOverride ? dataOverride : fetched.data;
  const isLoading = useOverride ? !!overrideLoading : fetched.isLoading;
  const error = useOverride ? overrideError : fetched.error;
  const [selection, setSelection] = useState<Selection>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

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
  const failureCves = useMemo(
    () => new Set(highlights?.failureCveIds ?? []),
    [highlights?.failureCveIds],
  );
  const secondaryNodes = useMemo(
    () => new Set(highlights?.secondaryNodeIds ?? []),
    [highlights?.secondaryNodeIds],
  );
  const secondaryEdges = useMemo(
    () => new Set(highlights?.secondaryEdgeIds ?? []),
    [highlights?.secondaryEdgeIds],
  );
  const secondaryCves = useMemo(
    () => new Set(highlights?.secondaryCveIds ?? []),
    [highlights?.secondaryCveIds],
  );
  const goalNodeId = highlights?.goalNodeId ?? null;

  const nodeBucket = (id: string): "initial" | "final" | "both" | "none" => {
    const inP = highlightedNodes.has(id);
    const inS = secondaryNodes.has(id);
    if (inP && inS) return "both";
    if (inP) return "initial";
    if (inS) return "final";
    return "none";
  };
  const edgeBucket = (id: string): "initial" | "final" | "both" | "none" => {
    const inP = highlightedEdges.has(id);
    const inS = secondaryEdges.has(id);
    if (inP && inS) return "both";
    if (inP) return "initial";
    if (inS) return "final";
    return "none";
  };

  const elements = useMemo<ElementDefinition[]>(() => {
    if (!data) return [];
    const out: ElementDefinition[] = [];
    const nodeById = new Map(data.nodes.map((n) => [n.id, n]));

    for (const n of data.nodes) {
      const bucket = nodeBucket(n.id);
      out.push({
        data: {
          id: n.id,
          kind: "node",
          label: `${iconFor(n.label, n.is_attacker)}  ${n.label}`,
          attacker: n.is_attacker,
          cves: n.cve_count,
          highlighted: bucket !== "none",
          bucket,
          goal: n.id === goalNodeId,
          payload: n,
        },
      });
    }

    for (const e of data.edges) {
      const tgt = nodeById.get(e.target);
      const tgtCves = tgt?.cve_ids ?? [];
      const eBucket = edgeBucket(e.id);
      const isEdgeHighlighted = eBucket !== "none";
      if (tgtCves.length === 0) {
        out.push({
          data: {
            id: `e::${e.id}`,
            source: e.source,
            target: e.target,
            kind: "plain",
            highlighted: isEdgeHighlighted,
            bucket: eBucket,
          },
        });
      } else {
        const srcLabel = nodeById.get(e.source)?.label ?? e.source;
        const tgtLabel = tgt?.label ?? e.target;
        for (const cveId of tgtCves) {
          const boxId = `cvebox::${e.id}::${cveId}`;
          const isInitialCve = highlightedCves.has(cveId);
          const isFinalCve = secondaryCves.has(cveId);
          const isFailureCve = failureCves.has(cveId);
          const onInitial =
            (highlightedEdges.has(e.id) && isInitialCve) || isFailureCve;
          const onFinal = secondaryEdges.has(e.id) && isFinalCve;
          const boxHighlighted = onInitial || onFinal;
          const boxBucket: "initial" | "final" | "both" | "none" = isFailureCve
            ? "initial"
            : onInitial && onFinal
              ? "both"
              : onInitial
                ? "initial"
                : onFinal
                  ? "final"
                  : "none";
          const highlightVariant = isFailureCve
            ? "failure"
            : boxHighlighted
              ? "exploit"
              : "none";
          out.push({
            data: {
              id: boxId,
              kind: "cvebox",
              label: `🐞 ${cveId}`,
              cveIds: [cveId],
              edgeLabel: `${srcLabel} → ${tgtLabel}`,
              highlighted: boxHighlighted,
              variant: highlightVariant,
              bucket: boxBucket,
            },
          });
          out.push({
            data: {
              id: `e::${e.id}::${cveId}::pre`,
              source: e.source,
              target: boxId,
              kind: "attack",
              highlighted: boxHighlighted,
              bucket: boxBucket,
            },
          });
          out.push({
            data: {
              id: `e::${e.id}::${cveId}::post`,
              source: boxId,
              target: e.target,
              kind: "attack",
              highlighted: boxHighlighted,
              bucket: boxBucket,
            },
          });
        }
      }
    }
    return out;
  }, [
    data,
    highlightedNodes,
    highlightedEdges,
    highlightedCves,
    failureCves,
    secondaryNodes,
    secondaryEdges,
    secondaryCves,
    goalNodeId,
  ]);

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
            width: 130,
            height: 24,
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
          selector: "node[kind = 'node'][bucket = 'final']",
          style: {
            "border-color": "#f97316",
            "background-color": "#7c2d12",
            color: "#ffedd5",
          },
        },
        {
          selector: "node[kind = 'node'][bucket = 'both']",
          style: {
            "border-color": "#a855f7",
            "background-color": "#581c87",
            color: "#f3e8ff",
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
          selector: "node[kind = 'cvebox'][variant = 'failure']",
          style: {
            "background-color": "#3b82f6",
            "border-color": "#1e3a8a",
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
          selector: "edge[bucket = 'final']",
          style: {
            "line-color": "#f97316",
            "target-arrow-color": "#f97316",
          },
        },
        {
          selector: "edge[bucket = 'both']",
          style: {
            "line-color": "#a855f7",
            "target-arrow-color": "#a855f7",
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
        {
          selector: "edge[kind = 'attack'][bucket = 'final']",
          style: {
            "line-color": "#f97316",
            "target-arrow-color": "#f97316",
          },
        },
        {
          selector: "edge[kind = 'attack'][bucket = 'both']",
          style: {
            "line-color": "#a855f7",
            "target-arrow-color": "#a855f7",
          },
        },
        {
          selector: "node[kind = 'cvebox'][bucket = 'final']",
          style: {
            "background-color": "#f97316",
            "border-color": "#7c2d12",
            color: "#ffffff",
          },
        },
        {
          selector: "node[kind = 'cvebox'][bucket = 'both']",
          style: {
            "background-color": "#a855f7",
            "border-color": "#581c87",
            color: "#ffffff",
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

  // Exit fullscreen on Escape.
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  // Cytoscape needs an explicit resize + refit when its container changes size.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const id = window.setTimeout(() => {
      cy.resize();
      cy.fit(undefined, 24);
    }, 60);
    return () => window.clearTimeout(id);
  }, [isFullscreen]);

  if (!enabled) return null;

  const heightCls = isFullscreen ? "h-full min-h-0 flex-1" : heightClass;

  return (
    <section className="space-y-2">
      <header className="flex items-baseline justify-between">
        <h3 className="text-sm font-medium">Network preview</h3>
        {data && (
          <span className="text-xs text-muted-foreground">
            {data.nodes.length} nodes · {Object.keys(data.cves).length} CVEs ·{" "}
            {data.attack_edges.length} attack-connectivity edges
          </span>
        )}
      </header>
      <div
        className={
          isFullscreen
            ? "fixed inset-0 z-50 flex flex-col bg-card"
            : "relative rounded-md border bg-card overflow-hidden"
        }
      >
        <button
          type="button"
          onClick={() => setIsFullscreen((v) => !v)}
          className="absolute top-2 left-2 z-20 rounded-md border bg-card/95 p-1.5 text-muted-foreground shadow-sm hover:bg-muted"
          aria-label={isFullscreen ? "Exit full screen" : "Expand to full screen"}
          title={isFullscreen ? "Exit full screen (Esc)" : "Expand to full screen"}
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
        {isLoading && (
          <div className={`${heightCls} grid place-items-center text-sm text-muted-foreground`}>
            Loading graph…
          </div>
        )}
        {Boolean(error) && (
          <div className={`${heightCls} grid place-items-center text-sm text-destructive`}>
            Failed to load graph
          </div>
        )}
        <div
          ref={containerRef}
          className={`${heightCls} w-full`}
          style={{ display: data ? "block" : "none" }}
        />
        {data && (
          <Legend
            dualPlan={
              (highlights?.secondaryNodeIds?.length ?? 0) > 0 ||
              (highlights?.secondaryEdgeIds?.length ?? 0) > 0
            }
            singlePlan={
              ((highlights?.nodeIds?.length ?? 0) > 0 ||
                (highlights?.edgeIds?.length ?? 0) > 0) &&
              (highlights?.secondaryNodeIds?.length ?? 0) === 0 &&
              (highlights?.secondaryEdgeIds?.length ?? 0) === 0
            }
          />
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

function Legend({
  dualPlan = false,
  singlePlan = false,
}: {
  dualPlan?: boolean;
  singlePlan?: boolean;
}) {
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
      {singlePlan && (
        <div className="flex items-center gap-2 pt-1 border-t">
          <span className="inline-block w-3 h-3 rounded-sm border-2 border-emerald-500 bg-emerald-900" />
          Plan path
        </div>
      )}
      {dualPlan && (
        <>
          <div className="flex items-center gap-2 pt-1 border-t">
            <span className="inline-block w-3 h-3 rounded-sm border-2 border-emerald-500 bg-emerald-900" />
            Initial plan
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-sm border-2 border-orange-500 bg-orange-900" />
            Final plan
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-sm border-2 border-purple-500 bg-purple-900" />
            On both paths
          </div>
        </>
      )}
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

/** Render any JSON value: primitives inline, string lists as chips,
 *  objects / object lists as collapsible trees. Scanner-derived datasets
 *  nest freely (node.services[], cve.host_checks{}) and must stay readable. */
function ValueView({ value, depth = 0 }: { value: unknown; depth?: number }) {
  if (value === null || value === undefined || value === "") {
    return <span className="text-muted-foreground">—</span>;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-muted-foreground">[]</span>;
    if (value.every((v) => typeof v !== "object" || v === null)) {
      return (
        <span className="flex flex-wrap gap-1">
          {value.map((v, i) => (
            <span key={i} className="rounded bg-muted px-1 font-mono">
              {String(v)}
            </span>
          ))}
        </span>
      );
    }
    return (
      <ul className="space-y-1">
        {value.map((v, i) => (
          <li key={i} className="rounded border border-dashed p-1">
            <ValueView value={v} depth={depth + 1} />
          </li>
        ))}
      </ul>
    );
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    const body = (
      <dl className="grid grid-cols-[minmax(70px,auto)_1fr] gap-x-2 gap-y-0.5">
        {entries.map(([k, v]) => (
          <Fragment key={k}>
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="break-words">
              <ValueView value={v} depth={depth + 1} />
            </dd>
          </Fragment>
        ))}
      </dl>
    );
    // Top-level objects stay open; deeper ones collapse to keep the panel short.
    if (depth === 0) return body;
    return (
      <details>
        <summary className="cursor-pointer text-muted-foreground">
          {entries.length} field{entries.length === 1 ? "" : "s"}
        </summary>
        <div className="mt-1 pl-2 border-l">{body}</div>
      </details>
    );
  }
  return <span className="font-mono break-all">{String(value)}</span>;
}

function ServiceList({ services }: { services: unknown }) {
  if (!Array.isArray(services) || services.length === 0) return null;
  return (
    <section>
      <h5 className="text-xs uppercase tracking-wider text-muted-foreground mb-1">
        Services ({services.length})
      </h5>
      <ul className="space-y-1 text-xs">
        {services.map((svc, i) => {
          const s = (svc ?? {}) as Record<string, unknown>;
          const port = String(s.port ?? "").replace(/^p-/, "");
          const product = s.product ?? s.package ?? s.process ?? "";
          const rest = Object.fromEntries(
            Object.entries(s).filter(
              ([k]) => !["port", "protocol", "product", "package", "process", "version"].includes(k),
            ),
          );
          return (
            <li key={i} className="rounded border bg-muted/30 p-2 space-y-1">
              <div className="font-mono">
                {port}
                {s.protocol ? `/${String(s.protocol)}` : ""}
                {product ? ` · ${String(product)}` : ""}
                {s.version ? ` ${String(s.version)}` : ""}
              </div>
              {Object.keys(rest).length > 0 && <ValueView value={rest} depth={1} />}
            </li>
          );
        })}
      </ul>
    </section>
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
    ([k, v]) => k !== "services" && v !== null && v !== undefined && v !== "",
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
              <dd className="break-all">
                <ValueView value={v} />
              </dd>
            </Fragment>
          ))}
        </dl>
      </section>
      <ServiceList services={node.attrs.services} />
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
            <ValueView
              value={Object.fromEntries(
                Object.entries(c).filter(([k]) => k !== "cve-id" && k !== "cvss_score"),
              )}
            />
          </li>
        );
      })}
    </ul>
  );
}


import React, { useEffect, useMemo, useRef, useState, forwardRef, useImperativeHandle } from "react";
import CytoscapeComponent from "react-cytoscapejs";
import cytoscape from "cytoscape";
import elk from "cytoscape-elk";

cytoscape.use(elk);

// ---- Remove static imports ----
// import nodeData from "./data/node-data.json";
// import cveInNode from "./data/cve-in-node.json";
// import cveData from "./data/cve-data.json";
// import connectivity from "./data/connectivity-edge.json";

// Add this hook to fetch data from backend:
function useGraphData() {
  const [data, setData] = useState({
    nodeData: null,
    cveInNode: null,
    cveData: null,
    connectivity: null,
    loading: true,
    error: null
  });

  const [planData, setPlanData] = useState({
    nodeData: null,
    cveInNode: null,
    cveData: null,
    connectivity: null
  });

  const [forceUpdate, setForceUpdate] = useState(0);

  // Expose fetchAll for manual refresh
  const fetchAll = async () => {
    try {
      const files = [
        { key: "nodeData", name: "node-data.json" },
        { key: "cveInNode", name: "cve-in-node.json" },
        { key: "cveData", name: "cve-data.json" },
        { key: "connectivity", name: "connectivity-edge.json" }
      ];
      const results = {};
      for (const { key, name } of files) {
        const res = await fetch(`/api/graph-data/${name}`);
        if (!res.ok) throw new Error(`Failed to fetch ${name}`);
        results[key] = await res.json();
      }
      setData({ ...results, loading: false, error: null });
      console.log("Fetched connectivity data:", results.connectivity);
    } catch (e) {
      setData(d => ({ ...d, loading: false, error: String(e) }));
    }
  };

  // Fetch plan graph data
  const fetchPlanData = async () => {
    try {
      const files = [
        { key: "nodeData", name: "node-data.json" },
        { key: "cveInNode", name: "cve-in-node.json" },
        { key: "cveData", name: "cve-data.json" },
        { key: "connectivity", name: "connectivity-edge.json" }
      ];
      const results = {};
      for (const { key, name } of files) {
        const res = await fetch(`/api/plan-graph-data/${name}`);
        if (!res.ok) continue; // skip if not found
        results[key] = await res.json();
      }
      setPlanData(results);
    } catch (e) {
      // ignore errors for planData
    }
  };

  // Add a method to clear planData
  const clearPlanData = () => setPlanData({
    nodeData: null,
    cveInNode: null,
    cveData: null,
    connectivity: null
  });

  useEffect(() => {
    fetchAll();
    fetchPlanData();
    // Listen for backend graph changes
    const es = new window.EventSource("/api/graph-events");
    es.onmessage = (ev) => {
      // Only refresh when backend notifies a change
      console.log("Received graph update event:", ev.data);
      fetchAll();
      fetchPlanData();
      setForceUpdate(f => f + 1);
    };
    es.onerror = () => {
      es.close();
    };
    return () => {
      es.close();
    };
  }, []);

  // Expose fetchPlanData for parent
  return { ...data, planData, forceUpdate, fetchAll, fetchPlanData, setForceUpdate, clearPlanData };
}

/* ---------- Helpers to add unique nodes/edges ---------- */
function addUniqueEdge(elements, edgePairs, source, target, idBase) {
  const key = `${source}=>${target}`;
  if (edgePairs.has(key)) return;   // <-- de-dup by endpoints
  edgePairs.add(key);
  const id = idBase || `e_${source}__${target}`;
  elements.push({ data: { id, source, target, label: id }, classes: "conn" });
}

function addHostNode(elements, nodeIdsAdded, id, meta, goalName, highlightGoal) {
  if (nodeIdsAdded.has(id)) return;
  nodeIdsAdded.add(id);
  const isGoal = highlightGoal && goalName && meta?.name === goalName;
  elements.push({
    data: {
      id,
      label: `${meta?.name || id}\n${meta?.IP || ""}`, // <-- show name and IP
      name: meta?.name || id,
      tier: String(meta?.label ?? "0"),
      meta
    },
    classes: isGoal ? "host goal-node" : "host"
  });
}

function isHighlightedNode(id, planData) {
  if (!planData) return false;
  if (planData.nodeData && id in planData.nodeData) return true;
  if (planData.cveData && id.startsWith("CVE__")) {
    // CVE__dstId__cveId
    const parts = id.split("__");
    const dstId = parts[1];
    const cveId = parts[2];
    // Highlight only if both CVE and its host are present in plan
    return cveId && dstId && (cveId in planData.cveData) && (dstId in planData.nodeData);
  }
  return false;
}

function isHighlightedEdge(source, target, planData) {
  if (!planData?.connectivity) return false;
  // Direct host-host edge
  if (Object.values(planData.connectivity).some(([s, t]) => s === source && t === target)) return true;
  // CVE edges: src->CVE__dst__cve and CVE__dst__cve->dst
  if (target.startsWith("CVE__")) {
    // src -> CVE
    const parts = target.split("__");
    const dstId = parts[1];
    const cveId = parts[2];
    return (
      Object.values(planData.connectivity).some(([s, t]) => s === source && t === dstId) &&
      planData.cveData && cveId in planData.cveData
    );
  }
  if (source.startsWith("CVE__")) {
    // CVE -> dst
    const parts = source.split("__");
    const dstId = parts[1];
    const cveId = parts[2];
    // Highlight if there is a plan edge from any src to dst and cveId in planData.cveData
    return (
      Object.values(planData.connectivity).some(([s, t]) => t === target) &&
      planData.cveData && cveId in planData.cveData
    );
  }
  return false;
}

/* ---------- ATTACK view: src -> CVE -> dst (one path per CVE) ---------- */
function buildAttackElements(nodeData, cveInNode, cveData, connectivity, goalName, highlightGoal, planData, unexploitableCVEs) {
  const elements = [];
  const nodeIdsAdded = new Set();
  const edgePairs = new Set(); // (source=>target) pairs to avoid duplicates

  // 1) Add all hosts and CVE nodes
  Object.entries(nodeData || {}).forEach(([id, meta]) => {
    const highlight = isHighlightedNode(id, planData);
    addHostNode(elements, nodeIdsAdded, id, meta, goalName, highlightGoal || highlight);
  });

  // Prepare CVE nodes per (dst, cve) once
  const cveNodeIdFor = (dstId, cveId) => `CVE__${dstId}__${cveId}`;
  const ensureCveNode = (dstId, cveId) => {
    const info = cveData?.[cveId];
    if (!info) return null;
    const cveNodeId = cveNodeIdFor(dstId, cveId);
    if (!nodeIdsAdded.has(cveNodeId)) {
      nodeIdsAdded.add(cveNodeId);
      const highlight = isHighlightedNode(cveNodeId, planData);
      const isUnexploitable = unexploitableCVEs?.includes(cveId); // <-- define before use
      // Optionally log for debugging:
      // console.log("CVE node:", cveId, "isUnexploitable:", isUnexploitable, "unexploitableCVEs:", unexploitableCVEs);
      elements.push({
        data: {
          id: cveNodeId,
          label: cveId,
          info,
          tier: String(nodeData?.[dstId]?.label ?? "0"),
          unexploitable: isUnexploitable
        },
        classes: isUnexploitable ? "cve cve-unexploitable" : (highlight ? "cve highlighted" : "cve")
      });
    }
    return cveNodeId;
  };

  // 2) Rewire edges: for each src->dst, insert CVE middle nodes
  Object.entries(connectivity || {}).forEach(([eid, pair]) => {
    const [src, dst] = pair || [];
    if (!src || !dst) return;
    if (!nodeData?.[src] || !nodeData?.[dst]) return;

    const dstCves = cveInNode?.[dst] || [];
    const usable = dstCves
      .map(cveId => ({ cveId, cveNodeId: ensureCveNode(dst, cveId) }))
      .filter(x => !!x.cveNodeId);

    if (usable.length === 0) {
      // Keep the direct edge if no CVEs for dst
      const highlight = isHighlightedEdge(src, dst, planData);
      elements.push({
        data: { id: eid, source: src, target: dst, label: eid },
        classes: highlight ? "conn highlighted" : "conn"
      });
    } else {
      usable.forEach(({ cveId, cveNodeId }) => {
        // src -> CVE
        const highlightSrcCve = isHighlightedEdge(src, cveNodeId, planData);
        elements.push({
          data: { id: `src_to_cve_${src}__${cveNodeId}`, source: src, target: cveNodeId, label: `src_to_cve_${src}__${cveNodeId}` },
          classes: highlightSrcCve ? "conn highlighted" : "conn"
        });
        // CVE -> dst
        const highlightCveDst = isHighlightedEdge(cveNodeId, dst, planData);
        elements.push({
          data: { id: `cve_to_dst_${dst}__${cveId}`, source: cveNodeId, target: dst, label: `cve_to_dst_${dst}__${cveId}` },
          classes: highlightCveDst ? "conn highlighted" : "conn"
        });
      });
    }
  });

  return elements;
}

/* ---------- CONNECTIVITY view: direct host->host, omit n0 ---------- */
function buildConnectivityElements(nodeData, connectivity, goalName, highlightGoal, planData) {
  const elements = [];
  const nodeIdsAdded = new Set();
  const edgePairs = new Set();

  // Hosts except n0
  Object.entries(nodeData || {}).forEach(([id, meta]) => {
    if (id === "n0") return;
    const highlight = planData?.nodeData && id in planData.nodeData;
    addHostNode(elements, nodeIdsAdded, id, meta, goalName, highlightGoal || highlight);
  });

  // Edges except those touching n0
  Object.entries(connectivity || {}).forEach(([eid, pair]) => {
    const [src, dst] = pair || [];
    if (!src || !dst) return;
    if (src === "n0" || dst === "n0") return;
    if (!nodeData?.[src] || !nodeData?.[dst]) return;
    const highlight = isHighlightedEdge(src, dst, planData);
    elements.push({
      data: { id: eid, source: src, target: dst, label: eid },
      classes: highlight ? "conn highlighted" : "conn"
    });
  });

  return elements;
}

// Pretty label for keys like "cvss_score" -> "CVSS Score"
function prettyKey(k) {
  return k.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

// Render any JSON-ish value nicely
function renderValue(v) {
  if (v == null) return "—";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
    return String(v);
  }
  try {
    return JSON.stringify(v, null, 2);
  } catch {
    return String(v);
  }
}

/* ------------------------ Component ------------------------ */
const AttackGraph = forwardRef(function AttackGraph({ highlightGoal = false, unexploitableCVEs = [] }, ref) {
  const cyRef = useRef(null);

  const { nodeData, cveInNode, cveData, connectivity, loading, error, forceUpdate, fetchAll, fetchPlanData, setForceUpdate, planData, clearPlanData } = useGraphData();

  const [viewMode, setViewMode] = useState("attack"); // "attack" | "connectivity"
  const [selected, setSelected] = useState(null);
  const [goalName, setGoalName] = useState(null);

  useImperativeHandle(ref, () => ({
    fetchAll,
    fetchPlanData,
    setForceUpdate,
    clearPlanData,
    refreshGoal: () => setForceUpdate(f => f + 1) // <-- add this method
  }));

  // Fetch goal from backend
  useEffect(() => {
    async function fetchGoal() {
      try {
        const res = await fetch("/api/goal-txt");
        if (res.ok) {
          const txt = await res.text();
          setGoalName(txt.trim());
        }
      } catch {}
    }
    fetchGoal();
  }, [forceUpdate]); // <-- revert to forceUpdate only

  // Clear planData when goal changes
  // REMOVE this effect:
  // useEffect(() => {
  //   clearPlanData();
  // }, [goalName]);

  // Dynamically build tierNames from nodeData labels
  const tierNames = useMemo(() => {
    if (!nodeData) return {};
    const labels = new Set();
    Object.values(nodeData).forEach(meta => {
      if (meta && meta.label !== undefined) {
        labels.add(meta.label);
      }
    });
    const result = {};
    Array.from(labels).forEach(label => {
      result[String(label)] = `label${label}`;
    });
    return result;
  }, [nodeData]);

  // Do NOT change elements when selected changes
  const elements = useMemo(
    () => (viewMode === "attack"
      ? buildAttackElements(nodeData, cveInNode, cveData, connectivity, goalName, highlightGoal, planData, unexploitableCVEs)
      : buildConnectivityElements(nodeData, connectivity, goalName, highlightGoal, planData)),
    [viewMode, nodeData, cveInNode, cveData, connectivity, goalName, highlightGoal, planData, unexploitableCVEs]
  );

  // Add a key that changes only when graph structure changes
  const cyKey = useMemo(() => {
    const nodeCount = elements.filter(el => el.data && !el.data.source && !el.data.target).length;
    const edgeCount = elements.filter(el => el.data && el.data.source && el.data.target).length;
    return `${viewMode}_${nodeCount}_${edgeCount}_${unexploitableCVEs.join("_")}`;
  }, [elements, viewMode, unexploitableCVEs]);

  // Use breadthfirst layout for even spacing and area usage
  const breadthfirstLayout = useMemo(() => ({
    name: "breadthfirst",
    directed: true,
    padding: 60,
    spacingFactor: 1.2,
    animate: false,
    avoidOverlap: true,
    nodeDimensionsIncludeLabels: true
  }), []);

  // Highlight goal node by adding a class
  const stylesheet = useMemo(() => [
    {
      selector: "node.host",
      style: {
        shape: "round-rectangle",
        width: 200,                  // fixed width
        height: 90,                  // fixed height
        "background-color": "#e2e8f0",
        "border-color": "#334155",
        "border-width": 2,
        label: "data(label)",
        "font-size": 22,
        "text-valign": "center",
        "text-halign": "center",
        "text-wrap": "wrap",
        "text-max-width": "160px",   // ensure text fits inside
        "overflow-wrap": "break-word"
      }
    },
    {
      selector: "node.cve",
      style: {
        shape: "round-rectangle",
        width: 200,
        height: 90,
        label: "data(label)",
        "font-size": 22,
        "text-valign": "center",
        "text-halign": "center",
        "background-color": "#fde68a",
        "border-color": "#b45309",
        "border-width": 1,
        "text-wrap": "wrap",
        "text-max-width": "160px",
        "overflow-wrap": "break-word"
      }
    },
    {
      selector: "node.cve-unexploitable",
      style: {
        "background-color": "#ADD8E6", // light red
        "border-color": "#b91c1c",     // dark red
        "border-width": 3,
        "font-size": 22,
        "text-valign": "center",
        "text-halign": "center",
        "text-wrap": "wrap",
        "text-max-width": "160px",
        "overflow-wrap": "break-word"
      }
    },
    {
      selector: "edge.conn",
      style: {
        "curve-style": "bezier",
        "target-arrow-shape": "triangle",
        "arrow-scale": 1.1,
        width: 2,
        "line-color": "#64748b",
        "target-arrow-color": "#64748b",
        "source-distance-from-node": 2,
        "target-distance-from-node": 2
      }
    },
    { selector: "node.hover", style: { "border-color": "#2563eb", "border-width": 3 } },
    { selector: "node:selected", style: { "border-color": "#2563eb", "border-width": 2, "z-index": 999 } }, // <-- fix border-width
    { selector: "edge:selected", style: { "line-color": "#2563eb", "target-arrow-color": "#2563eb", width: 3, "z-index": 999 } },
    { selector: ".faded", style: { opacity: 0.15 } },
    { selector: "node.goal-node", style: { "border-color": "#ef4444", "border-width": 6, "background-color": "#fee2e2", "z-index": 1000 } },
    { selector: "node.highlighted", style: { 
        "background-color": "#a7f3d0", 
        "border-color": "#059669", 
        "border-width": 6, 
        "z-index": 1001 
      } 
    },
    { selector: "edge.highlighted", style: { 
        "line-color": "#ef4444", 
        "target-arrow-color": "#ef4444", 
        width: 6, 
        "z-index": 1001 
      } 
    }
  ], []);

  function runLayoutAndFit(cy) {
    try {
      const l = cy.layout(breadthfirstLayout);
      l.run();
      cy.fit(); // Always fit graph to viewport after layout
    } catch {
    }
  }

  const onCyReady = (cy) => {
    cyRef.current = cy;

    // Only run layout ONCE when Cytoscape is ready
    runLayoutAndFit(cy);

    cy.on("tap", "node", (evt) => {
      const n = evt.target;
      setSelected({
        type: n.hasClass("cve") ? "cve" : "host",
        data: n.data(),
        isUnexploitable: n.hasClass("cve-unexploitable")
      });
    });
    cy.on("mouseover", "node", (e) => e.target.addClass("hover"));
    cy.on("mouseover", "node", (e) => e.target.addClass("hover"));
    cy.on("mouseout",  "node", (e) => e.target.removeClass("hover"));
  };

  // Layout styles
  const wrapStyle  = { display: "flex", width: "100%", height: "100%", minWidth: 0 };
  const leftStyle  = { flex: "0 0 25%", minWidth: 0, padding: "2vw", borderRight: "1px solid #e5e7eb", overflow: "auto", height: "100%" };
  const rightStyle = { flex: 1, minWidth: 0, height: "100%" };

  useEffect(() => {
    console.log("Unexploitable CVEs:", unexploitableCVEs);
  }, [unexploitableCVEs]);

  const nodeCount = elements.filter(el => el.data && !el.data.source && !el.data.target).length;
  const edgeCount = elements.filter(el => el.data && el.data.source && el.data.target).length;

  if (loading || !nodeData || !cveInNode || !cveData || !connectivity) {
    return <div style={{ padding: 32 }}>Loading graph data...</div>;
  }
  if (error) return <div style={{ padding: 32, color: "red" }}>Error: {error}</div>;

  return (
    <div style={wrapStyle}>
      {/* Controls */}
      <div style={leftStyle}>
        <div style={{ fontWeight: 600, marginBottom: 8 }}>Attack Connectivity Graph Controls</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "1em", marginBottom: "1em" }}>
          <label style={{ fontSize: "1em" }}>
            <input
              type="radio"
              name="viewMode"
              value="attack"
              checked={viewMode === "attack"}
              onChange={() => setViewMode("attack")}
            />{" "}
            Attack Connectivity Graph (ACG)
          </label>
          <label style={{ fontSize: "1em" }}>
            <input
              type="radio"
              name="viewMode"
              value="connectivity"
              checked={viewMode === "connectivity"}
              onChange={() => setViewMode("connectivity")}
            />{" "}
            Network Topology
          </label>
        </div>
        <div style={{ fontSize: 12, marginTop: 8, color: "#334155" }}>
          <div><b>Status</b></div>
          <div>Nodes: {nodeCount} | Edges: {edgeCount}</div>
          <div>Layout: Breadthfirst auto (fit to view)</div>
        </div>

        {selected && (
          <div style={{ marginTop: 12, padding: 10, border: "1px solid #e5e7eb", borderRadius: 8, background: "#f8fafc", fontSize: 12 }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Details</div>
            {selected.type === "host" ? (
              <>
                <div>ID: {selected.data.id}</div>
                <div>Name: {selected.data.meta?.name}</div>
                <div>IP: {selected.data.meta?.IP}</div>
                <div>Tier: {tierNames[selected.data.tier] ?? selected.data.tier}</div>
                <div>Location: {selected.data.meta?.location} / Internet: {String(selected.data.meta?.internet)}</div>
              </>
            ) : (
              selected.isUnexploitable ? (
                <div>This CVE is not exploitable.</div>
              ) : (
                <>
                  <div style={{ fontWeight: 600 }}>{selected.data.label}</div>
                  {"cvss_score" in (selected.data.info || {}) && (
                    <div>CVSS Score: {selected.data.info.cvss_score}</div>
                  )}
                  <div style={{ marginTop: 8 }}>
                    {Object.entries(selected.data.info || {}).map(([k, v]) => (
                      <div key={k} style={{ marginBottom: 6 }}>
                        <div style={{ fontSize: 11, color: "#475569" }}>{prettyKey(k)}</div>
                        <pre
                          style={{
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            margin: 0,
                            fontSize: 12,
                            background: "#fff",
                            border: "1px solid #e5e7eb",
                            borderRadius: 6,
                            padding: "6px 8px",
                          }}
                        >
                          {renderValue(v)}
                        </pre>
                      </div>
                    ))}
                  </div>
                </>
              )
            )}
          </div>
        )}
      </div>
      {/* Graph */}
      <div style={rightStyle}>
        <CytoscapeComponent
          key={cyKey}
          elements={elements}
          cy={onCyReady}
          stylesheet={stylesheet}
          layout={breadthfirstLayout}
          style={{ width: "100%", height: "100%" }}
          wheelSensitivity={0.2}
        />
      </div>
    </div>
  );
});


export default AttackGraph;




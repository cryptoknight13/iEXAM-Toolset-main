import React, { useState } from "react";
import GoalDropdown from "./PlanComponents/GoalDropdown";
import GenerateButton from "./PlanComponents/GeneratePlan";
import TopKControls from "./PlanComponents/TopKControls";
import ViewPlan from "./PlanComponents/PlanViewer";
import RightPanel from './PlanComponents/RightPanel';
import "./css/Plan.css";
import "./../styles.css";
import AttackGraph from "../components/AttackGraph"; // <-- your graph component

export default function GoalSelector() {
  const [mode, setMode] = useState("optimal"); // 'optimal' | 'topk'
  const [planText, setPlanText] = useState("");
  const [explanationText, setExplanationText] = useState("");
  const [generated, setGenerated] = useState(false);

  // Shared content for RightPanel (either optimal plan text or top-k PDDL)
  const [optimalPlanContent, setOptimalPlanContent] = useState("");
  const [topKPlansContent, setTopKPlansContent] = useState([]);
  const [planLastUpdated, setPlanLastUpdated] = useState(null);

  const [topKPlans, setTopKPlans] = useState([]);
  const [topKGenerated, setTopKGenerated] = useState(false);

  const isOptimal = mode === "optimal";

  // Add a ref to access AttackGraph's refresh
  const attackGraphRef = React.useRef();

  // Function to refresh graph and goal highlight
  const refreshGraph = () => {
    if (attackGraphRef.current) {
      attackGraphRef.current.fetchAll();
      attackGraphRef.current.fetchPlanData(); // <-- add this line
      attackGraphRef.current.refreshGoal();
    }
  };

  // Handler for GenerateButton that also refreshes the graph
  // Note: receive local setters from child (kept for compatibility)
  const handleGenerate = async (setPlanTextLocal, setExplanationTextLocal, setGeneratedLocal) => {
    try {
      // --- Clear old highlighted path before generating new plan ---
      attackGraphRef.current?.clearPlanData();

      // Call backend to generate new plan
      const res = await fetch("/api/build-optimal-plan", { method: "POST" });
      const json = await res.json();

      if (!json.success) throw new Error("Plan generation failed");

      // Fetch both optimal plan and explanation in parallel (consistent pattern)
      const [planRes, explRes] = await Promise.all([
        fetch("/api/optimal-plan"),
        fetch("/api/plan-explanation"),
      ]);

      if (!planRes.ok || !explRes.ok) throw new Error("Failed to fetch files");

      const [planData, explData] = await Promise.all([
        planRes.text(),
        explRes.text(),
      ]);

      // update local UI state passed in by child (keeps existing behaviour)
      setPlanTextLocal && setPlanTextLocal(planData);
      setExplanationTextLocal && setExplanationTextLocal(explData);
      setGeneratedLocal && setGeneratedLocal(true);

      // update plan content for RightPanel
      setOptimalPlanContent(planData);
      setPlanLastUpdated(new Date());

      // --- Refresh the graph and fetch new plan path ---
      attackGraphRef.current?.fetchAll();
      attackGraphRef.current?.fetchPlanData();
    } catch (err) {
      console.error(err);
      setGenerated(false);
      // ensure child-local flag is cleared if provided
      setGeneratedLocal && setGeneratedLocal(false);
    }
  };

  // Handler for TopKControls that also refreshes the graph
  // Uses Promise.all to fetch both JSON plans and PDDL text in parallel
  const handleTopKGenerate = async (setPlansLocal, setGeneratedLocal, k) => {
    try {
      // 1) Tell backend how many plans we want
      const res1 = await fetch("/api/topk/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ k: Number(k) }),
      });
      if (!res1.ok) throw new Error(await res1.text());

      // 2) Kick off top-k build
      const res = await fetch("/api/build-topk-plan", { method: "POST" });
      const json = await res.json();

      if (!json.success) throw new Error("Top-K plan generation failed");

      // 3) Fetch both the structured plans (JSON) and the PDDL/text artifact in parallel
      const [plansRes, pddlRes] = await Promise.all([
        fetch("/api/topk-plans"),
        fetch("/api/topk-plans-pddl"),
      ]);

      if (!plansRes.ok || !pddlRes.ok) {
        // Provide informative error
        const msgs = [];
        if (!plansRes.ok) msgs.push(`/api/topk-plans returned ${plansRes.status}`);
        if (!pddlRes.ok) msgs.push(`/api/topk-plans-pddl returned ${pddlRes.status}`);
        throw new Error("Failed to fetch top-k results: " + msgs.join("; "));
      }

      // Parse both responses in parallel
      const [plansJson, pddlJson] = await Promise.all([plansRes.json(), pddlRes.json()]);

      // update local top-k list (used in center pane)
      const plansArray = plansJson.plans || [];
      setTopKPlans(plansArray);
      setTopKGenerated(true);
      setPlansLocal && setPlansLocal(plansArray);
      setGeneratedLocal && setGeneratedLocal(true);

      // update plan content for RightPanel
      const pddlArray = pddlJson.plans || [];
      setTopKPlansContent(pddlArray);
      setPlanLastUpdated(new Date());

      // --- Refresh the graph after generating top-k plans ---
      attackGraphRef.current?.fetchAll();
      attackGraphRef.current?.fetchPlanData();
    } catch (err) {
      console.error(err);
      setTopKGenerated(false);
      setGenerated(false);
      setPlansLocal && setPlansLocal([]);
      setGeneratedLocal && setGeneratedLocal(false);
    }
  };

  return (
    <div>
      <main className="main-area">
        <div className="graph-wrap">
          <AttackGraph ref={attackGraphRef} highlightGoal={true} />
        </div>
        <div className="plan-page">
          <div className="plan">
            {/* LEFT: controls */}
            <div style={{ flex: "0 0 25%", minWidth: 0, padding: "2vw" }}>
              <GoalDropdown onGoalSaved={refreshGraph} />

              <div style={{ margin: "8px 0 12px" }}>
                <label style={{ marginRight: 8 }}>
                  <input
                    type="radio"
                    name="mode"
                    value="optimal"
                    checked={isOptimal}
                    onChange={() => setMode("optimal")}
                  />{" "}
                  Optimal plan
                </label>
                <label>
                  <input
                    type="radio"
                    name="mode"
                    value="topk"
                    checked={!isOptimal}
                    onChange={() => setMode("topk")}
                  />{" "}
                  Top-K plans
                </label>
              </div>

              {isOptimal ? (
                <GenerateButton
                  setPlanText={setPlanText}
                  setExplanationText={setExplanationText}
                  setGenerated={setGenerated}
                  onGenerate={() => handleGenerate(setPlanText, setExplanationText, setGenerated)}
                />
              ) : (
                <TopKControls
                  setPlans={setTopKPlans}
                  setGenerated={setTopKGenerated}
                  onGenerate={(setPlansLocal, setGeneratedLocal, k) =>
                    handleTopKGenerate(setPlansLocal, setGeneratedLocal, k)
                  }
                />
              )}
            </div>

            {/* RIGHT: viewer area */}
            <div style={{ flex: 1, minWidth: 0 }}>
              {isOptimal ? (
                <ViewPlan
                  explanationText={explanationText}
                  generated={generated}
                />
              ) : (
                <div>
                  {topKGenerated && topKPlans.length > 0 && (
                    <TopKPlanViewer plans={topKPlans} />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <aside className="panel right">
        <RightPanel isOptimal={isOptimal} planContent={isOptimal ? optimalPlanContent : topKPlansContent} />
      </aside>
    </div>
  );
}

// style={{ flex: 2, minHeight: 0, maxWidth: "2000px", width: "100%", margin: "0 auto", height: "100%" }}

function TopKPlanViewer({ plans }) {
  const [selectedIdx, setSelectedIdx] = React.useState(0);

  return (
    <div style={{ maxWidth: "1600px", fontFamily: "sans-serif", marginLeft: "20px" }}>
      <div className="toggle-group" style={{ marginBottom: "8px" }}>
        {plans.map((_, idx) => (
          <button
            key={idx}
            className="btn toggle-btn"
            style={{
              fontWeight: selectedIdx === idx ? "bold" : "normal",
              background: selectedIdx === idx ? "#eee" : "#fff",
              border: "1px solid #ccc",
              marginRight: "4px"
            }}
            onClick={() => setSelectedIdx(idx)}
          >
            Plan {idx + 1}
          </button>
        ))}
      </div>
      <div className="plan-display-box">
        <pre style={{ margin: 0, width: "100%", whiteSpace: "pre-wrap" }}>
          {plans[selectedIdx]}
        </pre>
      </div>
    </div>
  );
}

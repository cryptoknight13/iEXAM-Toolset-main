import React, { useState, useEffect } from 'react';

import SetHeuristic from './Metric1_Components/Heuristics';
import Options from './Metric1_Components/Options';
import Metric1 from './css/Metric1.css';
import Results from './Metric1_Components/Results';
import AttackGraph from "../components/AttackGraphM1";
import DisplayGoal from './Metric1_Components/DisplayGoal'; 
import RightPanel from './Metric1_Components/RightPanel';

export default function Metric1Analysis() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [completed, setCompleted] = useState(false);

  const [goalSelected, setGoalSelected] = useState(false);
  const [planCost, setPlanCost] = useState(null);
  const [showContinuePrompt, setShowContinuePrompt] = useState(false);
  const [userWantsToContinue, setUserWantsToContinue] = useState(false);

  // Track heuristic selection and value
  const [heuristicSaved, setHeuristicSaved] = useState(false);
  const [heuristicValue, setHeuristicValue] = useState("");

  const attackGraphRef = React.useRef();

  // Track if user has loaded an option
  const [optionLoaded, setOptionLoaded] = useState(false);

  // --- NEW: Track CVEs to hide ---
  const [hideCVEs, setHideCVEs] = useState([]);

  // --- NEW: Track unexploitable CVEs ---
  const [unexploitableCVEs, setUnexploitableCVEs] = useState([]);

  // Pass this callback to Options to set when option is loaded
  const handleOptionLoaded = () => {
    setOptionLoaded(true);
  };

  // Detect if goal is selected and fetch cost
  useEffect(() => {
    async function fetchGoalAndCost() {
      const res = await fetch("/api/goal-txt");
      const goal = await res.text();
      if (goal && goal.trim() !== "") {
        setGoalSelected(true);
        // Fetch optimal plan cost
        try {
          const planJsonRes = await fetch("/api/optimal-plan-json");
          if (planJsonRes.ok) {
            const planJson = await planJsonRes.json();
            setPlanCost(planJson.cost);
            setShowContinuePrompt(true);
            return;
          }
        } catch {}
      }
    }
    fetchGoalAndCost();
  }, []);

  // Run build_metric1_files.py when user clicks Yes
  const handleContinue = async () => {
    try {
      const res = await fetch("/api/run-metric1-files", { method: "POST" });
      if (!res.ok) {
        const txt = await res.text();
        alert("Failed to prepare Metric 1 files: " + txt);
        return;
      }
      setUserWantsToContinue(true);
    } catch (err) {
      alert("Network error preparing Metric 1 files");
      console.error(err);
    }
  };

  // Callback for heuristic selection
  const handleHeuristicSaved = (value) => {
    setHeuristicSaved(true);
    setHeuristicValue(value === "with" ? "With heuristics" : "No heuristics");
  };

  const startAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/m1-analysis", { method: "POST" });
      const json = await res.json();
      if (!json.success) throw new Error("Failed to generate options.");
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
      setCompleted(true);
    }
  };

  // Fetch unexploitable CVEs from /api/cves after analysis is completed or option is loaded
  useEffect(() => {
    if (!completed && !optionLoaded) return;
    async function fetchUnexploitableCVEs() {
      try {
        const res = await fetch("/api/cves");
        if (res.ok) {
          const json = await res.json();
          setUnexploitableCVEs(Array.from(new Set(json.cves || [])));
        }
      } catch {}
    }
    fetchUnexploitableCVEs();
  }, [completed, optionLoaded]);

  return (
    <div>
    <main className="main-area">
      <div className="graph-wrap">
        <AttackGraph
          ref={attackGraphRef}
          highlightGoal={true}
          hideCVEs={hideCVEs}
          unexploitableCVEs={unexploitableCVEs}
        />
      </div>
      <div className="main-layout">
        <div className="left">
          {/* Show cost and continue prompt if goal is selected */}
          {goalSelected && planCost !== null && showContinuePrompt && !userWantsToContinue && (
            <div
              style={{
                marginBottom: "1em",
                padding: "1em",
                border: "1px solid #e0e0e0",
                borderRadius: "10px",
                background: "#f7fafc",
                boxShadow: "0 2px 8px rgba(0,0,0,0.04)"
              }}
            >
              <div style={{
                marginBottom: "0.5em",
                fontWeight: 600,
                fontSize: "1.08em",
                color: "#145c1c",
                display: "flex",
                alignItems: "center",
                gap: "0.5em"
              }}>
                <span style={{ color: "#333" }}>Selected Goal:</span>
                <span style={{ color: "#007bff", fontWeight: 600 }}>
                  <DisplayGoal showOnlyGoalValue />
                </span>
              </div>
              <div style={{ marginBottom: "0.5em", fontWeight: 500 }}>
                <span style={{ color: "#333" }}>Cost of optimal plan:</span>{" "}
                <span style={{ color: "#d6336c", fontWeight: 700 }}>{planCost}</span>
              </div>
              <div style={{ marginBottom: "0.7em", color: "#444" }}>
                Do you want to continue with Metric 1 analysis?
              </div>
              <button
                className="btn continue-btn"
                style={{
                  background: "#145c1c",
                  color: "#fff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "0.5em 1.2em",
                  fontWeight: 500,
                  fontSize: "1em",
                  cursor: "pointer",
                  boxShadow: "0 2px 6px rgba(20, 92, 28, 0.08)"
                }}
                onClick={handleContinue}
              >
                Yes
              </button>
            </div>
          )}
          {/* Show heuristics only if user wants to continue */}
          {userWantsToContinue && (
            <>
              {!heuristicSaved ? (
                <SetHeuristic onSaved={handleHeuristicSaved} />
              ) : (
                <>
                  <div className="selected-heuristic-row">
                    Running metric1 analysis {heuristicValue.toLowerCase()}.
                  </div>
                  <button
                    className="btn generate-btn"
                    onClick={startAnalysis}
                    disabled={loading}
                    style={{
                      cursor: loading ? "not-allowed" : "pointer"
                    }}>
                    { loading ? <div>Analysis Running...</div> : <div>Start Analysis</div> }
                  </button>
                </>
              )}
              {/* Only show options after analysis is completed */}
              {completed && (
                <Options
                  startPolling={completed}
                  onOptionLoaded={handleOptionLoaded}
                  onHideCVEs={setHideCVEs} // <-- NEW: pass callback
                />
              )}
            </>
          )}
        </div>
        <div className="right">
          {/* Only show Results after option is loaded */}
          {optionLoaded && <Results />}
        </div>
      </div>
    </main>

      <aside className="panel right">
        <div className="right-panel-content">
          <RightPanel />
        </div>
      </aside>
    </div>
  );
}

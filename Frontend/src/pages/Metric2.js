import React, { useState, useEffect } from 'react';

import SetHeuristic from './Metric2_Components/Heuristics';
import Options from './Metric2_Components/Options';
import Metric1 from './css/Metric1.css';
import Results from './Metric2_Components/Results';
import AttackGraphM2 from "../components/AttackGraphM2"; // <-- use the M2 graph
import InitialGoalSelection from './Metric2_Components/InitialGoalSelection';
import RightPanel from './Metric2_Components/RightPanel';

export default function Metric2Analysis() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [completed, setCompleted] = useState(false);
  const [goalsSaved, setGoalsSaved] = useState(false);

  // New state for initial goal, cost, and continue prompt
  const [selectedGoal, setSelectedGoal] = useState("");
  const [planCost, setPlanCost] = useState(null);
  const [showContinuePrompt, setShowContinuePrompt] = useState(false);
  const [userWantsToContinue, setUserWantsToContinue] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0); // Add refreshTrigger state

  const attackGraphRef = React.useRef();

  // Fetch selected goal and cost on mount
  useEffect(() => {
    async function fetchGoalAndCost() {
      // Fetch selected goal from backend file
      const res = await fetch("/api/goal-txt");
      const goal = await res.text();
      setSelectedGoal(goal.trim());
      if (goal && goal.trim() !== "") {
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

  const handleContinue = () => {
    setUserWantsToContinue(true);
  };

  const startAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/m2-analysis", { method: "POST" });
      const json = await res.json();
      if (!json.success) throw new Error("Failed to generate options.");
      // Refresh graph after analysis
      if (attackGraphRef.current) {
        attackGraphRef.current.fetchAll?.();
        attackGraphRef.current.fetchPlanData?.();
      }
      setShowOptions(true); // show options after analysis
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
      setCompleted(true);
    }
  };

  // Add a handler for continue-m2-analysis
  const handleContinueAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/continue-m2-analysis", { method: "POST" });
      const json = await res.json();
      if (!json.success) throw new Error("Failed to continue analysis.");
      // Refresh graph after continue analysis
      if (attackGraphRef.current) {
        attackGraphRef.current.fetchAll?.();
        attackGraphRef.current.fetchPlanData?.();
      }
      setRefreshTrigger((prev) => prev + 1); // Update refreshTrigger to force RightPanel re-fetch
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
    <main className="main-area">
      <div className="graph-wrap">
        <AttackGraphM2 ref={attackGraphRef} highlightGoal={true} /> {/* <-- use M2 graph */}
      </div>
      <div className="main-layout">
        <div className="left">
          {/* Show selected goal and cost, ask to continue */}
          {selectedGoal && planCost !== null && showContinuePrompt && !userWantsToContinue && (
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
              <div style={{ marginBottom: "0.5em", fontWeight: 600, fontSize: "1.08em", color: "#145c1c" }}>
                <span style={{ color: "#333" }}>Selected Goal:</span> {selectedGoal}
              </div>
              <div style={{ marginBottom: "0.5em", fontWeight: 500 }}>
                <span style={{ color: "#333" }}>Cost of optimal plan:</span> {planCost}
              </div>
              <div style={{ marginBottom: "0.7em", color: "#444" }}>
                Do you want to continue with Metric2 analysis?
              </div>
              <button
                onClick={handleContinue}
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
              >
                Yes
              </button>
            </div>
          )}
          {/* Show initial goal selection only after user clicks Yes */}
          {userWantsToContinue && !goalsSaved && (
            <InitialGoalSelection onSaved={() => setGoalsSaved(true)} />
          )}
          {/* Show heuristics and Start Analysis button only before options are shown */}
          {userWantsToContinue && goalsSaved && !showOptions && (
            <>
              <SetHeuristic />
              <button
                className="btn generate-btn action-btn"
                onClick={startAnalysis}
                disabled={loading}
                style={{
                  cursor: loading ? "not-allowed" : "pointer"
                }}>
                {loading ? <div>Running...</div> : <div>Start M2 Analysis</div>}
              </button>
            </>
          )}
          {/* Show Options only after analysis starts */}
          {showOptions && (
            <Options
              startPolling={completed}
              onAnalysisCompleted={() => setShowExplanation(true)}
            />
          )}
          {/* Show Continue M2 Analysis button only after analysis is completed */}
          {userWantsToContinue && goalsSaved && completed && showOptions && (
            <button
              className="btn continue-btn action-btn"
              onClick={handleContinueAnalysis}
              disabled={loading}
              style={{
                cursor: loading ? "not-allowed" : "pointer",
                marginTop: "1em"
              }}>
              {loading ? <div>Running...</div> : <div>Show New Path</div>}
            </button>
          )}
        </div>
        <div className="right">
          {/* Show Results (Explanation) only after analysis is completed */}
          {completed ? <Results showExplanation={showExplanation} /> : null}
        </div>
      </div>
    </main>

    <aside className="panel right">
        <div className="right-panel-content">
          <RightPanel completed={completed} refreshTrigger={refreshTrigger} />
        </div>
    </aside>
    </div>
  );
}

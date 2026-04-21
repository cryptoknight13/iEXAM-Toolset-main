import React, { useRef } from 'react';
import AttackGraphM2 from './AttackGraphM2';

const ParentComponentM2 = () => {
  const attackGraphRef = useRef();

  const handleGoalChange = async (newGoals) => {
    // Save new goals to backend (Metric2)
    await fetch("/api/save-goal-m2", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goals: newGoals })
    });

    // Clear old highlighted path
    attackGraphRef.current?.clearPlanData();

    // Optionally force graph refresh (removes highlight immediately)
    attackGraphRef.current?.setForceUpdate(f => f + 1);

    // Trigger backend to generate new plan for Metric2
    await fetch("/api/m2-analysis", { method: "POST" });

    // Fetch new plan data and update graph
    attackGraphRef.current?.fetchAll();
  };

  return (
    <div>
      <button onClick={() => handleGoalChange(['n10', 'n13'])}>Change Metric2 Goals</button>
      <AttackGraphM2 ref={attackGraphRef} />
    </div>
  );
};

export default ParentComponentM2;

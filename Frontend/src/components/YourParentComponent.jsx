import React, { useRef } from 'react';
import AttackGraph from './AttackGraph';

const ParentComponent = () => {
  const attackGraphRef = useRef();

  const handleGoalChange = async (newGoal) => {
    // Save new goal to backend
    await fetch("/api/save-goal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goal: newGoal })
    });

    // Clear old highlighted path
    attackGraphRef.current?.clearPlanData();

    // Optionally force graph refresh (removes highlight immediately)
    attackGraphRef.current?.setForceUpdate(f => f + 1);

    // Trigger backend to generate new plan
    await fetch("/api/build-optimal-plan", { method: "POST" });

    // Fetch new plan data and update graph
    attackGraphRef.current?.fetchAll();
  };

  return (
    <div>
      <button onClick={() => handleGoalChange('newGoal')}>Change Goal</button>
      <AttackGraph ref={attackGraphRef} />
    </div>
  );
};

export default ParentComponent;

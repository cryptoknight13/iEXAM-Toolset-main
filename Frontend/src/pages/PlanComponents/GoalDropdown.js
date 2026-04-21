import React, { useEffect, useState, useRef } from "react";

export default function GoalDropdown({ url = "http://localhost:8000/api/goals", onGoalSaved }) {
  const [goals, setGoals] = useState([]);
  const [selectedGoal, setSelectedGoal] = useState("");
  const [statusText, setStatusText] = useState("Waiting for data...");
  const [saveStatus, setSaveStatus] = useState("Not clicked on save yet");

  useEffect(() => {
    let isMounted = true;
    const RETRY_DELAY = 1500;

    const fetchData = async () => {
      try {
        const res = await fetch(url);

        if (res.status === 404) {
          if (isMounted) setStatusText("File not found yet — retrying...");
          setTimeout(fetchData, RETRY_DELAY);
          return;
        }

        if (!res.ok) {
          if (isMounted) setStatusText(`Server error (${res.status})`);
          return;
        }

        const data = await res.json();
        if (!Array.isArray(data)) {
          if (isMounted) setStatusText("Unexpected API response");
          return;
        }

        const goalsList = data.map((it) =>
          typeof it === "string"
            ? it
            : String(it?.name ?? it?.label ?? JSON.stringify(it))
        );

        if (isMounted) {
          setGoals(goalsList);
          setStatusText(
            goalsList.length
              ? `Loaded ${goalsList.length} goal(s)`
              : "No goals found"
          );
        }
      } catch (err) {
        console.error("Fetch failed:", err);
        if (isMounted) setStatusText(err.message || "Network error");
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [url]);
  
  const handleSave = async () => {
    await fetch("http://localhost:8000/api/save-goal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goal: selectedGoal }),
    });
    setSaveStatus(`Saved: ${selectedGoal}`);
    if (onGoalSaved) onGoalSaved();
  };

  return (
    <div style={{ maxWidth: 100, display: "flex", flexDirection: "column", gap: 8 }}>

      <select
        className="goal-dropdown"
        id="goalSelect"
        value={selectedGoal}
        onChange={(e) => setSelectedGoal(e.target.value)}
      >

        <option value="">{goals.length === 0 ? "Select Goal" : "Select Goal"}</option>

        {goals.map((goal) => (
          <option key={goal} value={goal}>
            {goal}
          </option>
        ))}
      </select>

      <button className="btn save-btn" onClick={handleSave}>
        Save
      </button>
      
    </div>
  );
}

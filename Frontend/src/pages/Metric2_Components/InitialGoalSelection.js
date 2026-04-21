import React, { useEffect, useState } from "react";

export default function InitialGoalSelection({ url = "http://localhost:8000/api/goals", onSaved }) {
  const [goals, setGoals] = useState([]);
  const [selectedGoals, setSelectedGoals] = useState([]);
  const [statusText, setStatusText] = useState("Waiting for data...");
  const [saveStatus, setSaveStatus] = useState("");
  const [saved, setSaved] = useState(false);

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

  const handleCheckboxChange = (goal) => {
    setSelectedGoals((prev) =>
      prev.includes(goal)
        ? prev.filter((g) => g !== goal)
        : [...prev, goal]
    );
  };

  const handleSave = async () => {
    await fetch("http://localhost:8000/api/save-goal-m2", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goals: selectedGoals }),
    });
    setSaveStatus(`Saved: ${selectedGoals.join(", ")}`);
    setSaved(true);
    if (onSaved) onSaved(selectedGoals);
  };

  // Split goals into two columns
  const mid = Math.ceil(goals.length / 2);
  const leftGoals = goals.slice(0, mid);
  const rightGoals = goals.slice(mid);

  if (saved) {
    return (
      <div style={{ marginBottom: 12, fontWeight: 500, color: "#145c1c" }}>
        {saveStatus}
      </div>
    );
  }

  return (
    <div
      className="goal-selection-card"
      style={{
        maxWidth: 400,
        background: "#f7fafc",
        borderRadius: 16,
        boxShadow: "0 2px 12px rgba(20,92,28,0.07)",
        padding: "1em 1.2em", // reduced padding
        marginBottom: "1em",
        border: "1px solid #e0e0e0",
        display: "flex",
        flexDirection: "column",
        gap: 8, // slightly reduced gap
      }}
    >
      <div
        style={{
          marginBottom: 6, // reduced margin
          fontWeight: 600,
          fontSize: "1.08em",
          color: "#145c1c",
          letterSpacing: "0.02em",
        }}
      >
        Select Multiple Goals:
      </div>
      <div style={{ display: "flex", gap: 16 }}> {/* reduced gap */}
        <div style={{ flex: 1 }}>
          {leftGoals.map((goal) => (
            <label
              key={goal}
              className="goal-checkbox-row"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4, // reduced gap
                marginBottom: 4, // reduced margin
                padding: "2px 0", // reduced padding
                borderRadius: 8,
                background: selectedGoals.includes(goal) ? "#e6f4ea" : "transparent",
                fontWeight: selectedGoals.includes(goal) ? 600 : 500,
                color: "#222",
                transition: "background 0.2s",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                value={goal}
                checked={selectedGoals.includes(goal)}
                onChange={() => handleCheckboxChange(goal)}
                style={{
                  accentColor: "#145c1c",
                  width: 16, // slightly smaller
                  height: 16,
                  marginRight: 4, // reduced margin
                  borderRadius: 6,
                  border: "2px solid #145c1c",
                  boxShadow: selectedGoals.includes(goal)
                    ? "0 0 0 2px #b2e2c7"
                    : "none",
                  cursor: "pointer",
                }}
              />
              <span>{goal}</span>
            </label>
          ))}
        </div>
        <div style={{ flex: 1 }}>
          {rightGoals.map((goal) => (
            <label
              key={goal}
              className="goal-checkbox-row"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8, // reduced gap
                marginBottom: 4, // reduced margin
                padding: "2px 0", // reduced padding
                borderRadius: 8,
                background: selectedGoals.includes(goal) ? "#e6f4ea" : "transparent",
                fontWeight: selectedGoals.includes(goal) ? 600 : 500,
                color: "#222",
                transition: "background 0.2s",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                value={goal}
                checked={selectedGoals.includes(goal)}
                onChange={() => handleCheckboxChange(goal)}
                style={{
                  accentColor: "#145c1c",
                  width: 16,
                  height: 16,
                  marginRight: 4,
                  borderRadius: 6,
                  border: "2px solid #145c1c",
                  boxShadow: selectedGoals.includes(goal)
                    ? "0 0 0 2px #b2e2c7"
                    : "none",
                  cursor: "pointer",
                }}
              />
              <span>{goal}</span>
            </label>
          ))}
        </div>
      </div>
      <button
        className="btn save-btn"
        onClick={handleSave}
        disabled={selectedGoals.length === 0}
        style={{
          background: selectedGoals.length === 0 ? "#b2e2c7" : "#145c1c",
          color: "#fff",
          border: "none",
          borderRadius: 8,
          padding: "0.5em 1.2em",
          fontWeight: 500,
          fontSize: "1em",
          cursor: selectedGoals.length === 0 ? "not-allowed" : "pointer",
          boxShadow: "0 2px 6px rgba(20, 92, 28, 0.08)",
          marginTop: 8,
          transition: "background 0.2s",
        }}
      >
        Save
      </button>
      <div style={{ fontSize: "0.93em", color: "#888", marginTop: 2 }}>
        {statusText}
      </div>
    </div>
  );
}

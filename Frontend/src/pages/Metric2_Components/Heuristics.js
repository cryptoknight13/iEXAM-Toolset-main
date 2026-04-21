import React, { useState } from "react";

export default function SetHeuristic() {
  const [choice, setChoice] = useState("with");
  const [selected, setSelected] = useState(false);

  async function saveChoice() {
    await fetch("/api/save-heuristic-m2", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ choice }),
    });
    setSelected(true);
  }
  if (selected) {
    return <div>Running metric2 analysis {choice} heuristics.</div>;
  }

  return (
    <div className="heuristic-radio-group">
      <label>
        <input
          type="radio"
          name="heuristic"
          value="without"
          checked={choice === "without"}
          onChange={() => setChoice("without")}
        />
        No heuristics
      </label>

      <br />

      <label>
        <input
          type="radio"
          name="heuristic"
          value="with"
          checked={choice === "with"}
          onChange={() => setChoice("with")}
        />
        With heuristics
      </label>

      <br />

      <button onClick={saveChoice}>Save</button>
    </div>
  );
}

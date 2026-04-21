import React, { useState } from "react";

export default function SetHeuristic({ onSaved }) {
  const [choice, setChoice] = useState("with");
  const [selected, setSelected] = useState(false);

  async function saveChoice() {
    await fetch("/api/save-heuristic-m1", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ choice }),
    });
    setSelected(true);
    if (onSaved) onSaved(choice);
  }

  if (selected) return null;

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

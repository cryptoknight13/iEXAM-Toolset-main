import React, { useState } from "react";

export default function GenerateButton({ setPlanText, setExplanationText, setGenerated, onGenerate }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleGenerateClick = async () => {
    setLoading(true);
    setError(null);

    if (onGenerate) {
      await onGenerate(setPlanText, setExplanationText, setGenerated);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/build-optimal-plan", { method: "POST" });
      const json = await res.json();

      if (!json.success) throw new Error("Plan generation failed");

      const [planRes, explRes] = await Promise.all([
        fetch("/api/optimal-plan"),
        fetch("/api/plan-explanation"),
      ]);

      if (!planRes.ok || !explRes.ok) throw new Error("Failed to fetch files");

      const [planData, explData] = await Promise.all([
        planRes.text(),
        explRes.text(),
      ]);

      setPlanText(planData);
      setExplanationText(explData);
      setGenerated(true);
    } catch (err) {
      console.error(err);
      setError(err.message);
      setGenerated(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <button
        className="btn generate-btn"
        onClick={handleGenerateClick}
        disabled={loading}
        style={{
          cursor: loading ? "not-allowed" : "pointer",
        }}
      >
        {loading ? "Generating…" : "Generate plan"}
      </button>
      {error && <div style={{ color: "red", margin: "8px" }}>Error: {error}</div>}
    </div>
  );
}
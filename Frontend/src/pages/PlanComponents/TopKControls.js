// PlanComponents/TopKControls.js
import React, { useState } from "react";

export default function TopKControls({ setPlans, setGenerated, onGenerate }) {
  const [k, setK] = useState(2);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);

  const handleRun = async () => {
    setLoading(true);
    setErr(null);
    setGenerated(false);
    setPlans([]);

    if (onGenerate) {
      await onGenerate(setPlans, setGenerated, k); // <-- pass k here
      setLoading(false);
      return;
    }

    try {
      // 1) Tell backend how many plans we want
      const res1 = await fetch("/api/topk/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ k: Number(k) }),
      });
      if (!res1.ok) throw new Error(await res1.text());

      // 2) Kick off top-k build
      const res2 = await fetch("/api/build-topk-plan", { method: "POST" });
      const j2 = await res2.json();
      if (!res2.ok || !j2.success) throw new Error(j2.detail || "Top-K generation failed");

      // 3) Get the merged/parsed results
      const res3 = await fetch("/api/topk-plans");
      if (!res3.ok) throw new Error(await res3.text());
      const payload = await res3.json();
      // payload = { plans: [ "...", "..." ] }
      setPlans(Array.isArray(payload?.plans) ? payload.plans : []);
      setGenerated(true);
    } catch (e) {
      console.error(e);
      setErr(e.message || String(e));
      setGenerated(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
        <input
          type="number"
          min={1}
          step={1}
          value={k}
          onChange={(e) => setK(e.target.value)}
          style={{ width: 120, padding: 6 }}
          aria-label="Number of plans (K)"
        />
        <button
          className="btn generate-btn"
          onClick={handleRun}
          disabled={loading}
          style={{ cursor: loading ? "not-allowed" : "pointer" }}
        >
          {loading ? "Generating…" : "Generate Top-K"}
        </button>
      </div>
      {err && <div style={{ color: "red" }}>Error: {err}</div>}
    </div>
  );
}

import React, { useEffect, useState, useRef } from "react";

export default function OptionsDisplay({ pollMs = 2000, startPolling = true, onOptionLoaded, onHideCVEs }) {
  const [options, setOptions] = useState([]);
  const [rawOptions, setRawOptions] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [savedOption, setSavedOption] = useState(null);
  const [continueAnalysis, setContinueAnalysis] = useState(false);
  const [completed, setCompleted] = useState(false);

  const pollRef = useRef(null);

  // fetch options once (used when polling starts)
  async function fetchOptionsOnce() {
    try {
      const res = await fetch("/api/options-m1");
      if (!res.ok) {
        console.error("Failed to fetch options:", res.status);
        return;
      }
      const json = await res.json();
      const opts = json.options || [];
      const raws = json.raw_options || [];
      setOptions(opts);
      setRawOptions(raws);
      setSelectedIdx(prev => (typeof prev === "number" && opts[prev] ? prev : (opts.length > 0 ? 0 : null)));
    } catch (e) {
      console.error("fetchOptionsOnce error", e);
    }
  }

  // Start/stop polling based on startPolling prop
  useEffect(() => {
    if (!startPolling) {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }
    fetchOptionsOnce();
    if (pollRef.current) {
      clearInterval(pollRef.current);
    }
    pollRef.current = setInterval(fetchOptionsOnce, pollMs);

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [startPolling, pollMs]);

  async function handleSave() {
    if (selectedIdx == null || !rawOptions[selectedIdx]) {
      alert("Please select an option first");
      return;
    }
    try {
      const res = await fetch("/api/save-option", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw_option: rawOptions[selectedIdx] }),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => null);
        alert("Save failed: " + (txt || res.status));
        return;
      }
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      setSavedOption(options[selectedIdx]);
      setOptions([]);
    } catch (e) {
      alert("Network error while saving");
      console.error(e);
      return;
    }
    setContinueAnalysis(true);
    setCompleted(false);
    try {
      const res = await fetch("/api/continue-m1-analysis", { method: "POST" });
      if (!res.ok) {
        const txt = await res.text().catch(() => null);
        throw new Error(txt || `HTTP ${res.status}`);
      }
      let json;
      try {
        json = await res.json();
      } catch {
        json = { success: true };
      }
      if (!json.success) {
        throw new Error(json.detail || "Plan generation failed");
      }
    } catch (err) {
      console.error("continue analysis failed:", err);
    } finally {
      setCompleted(true);
      if (onOptionLoaded) onOptionLoaded();

      // --- NEW: Fetch explanations and extract CVEs ---
      try {
        const res = await fetch("/api/m1-results");
        if (res.ok) {
          const txt = await res.text();
          // Extract CVE IDs using regex (e.g., CVE-xxxx-xxxx)
          const cveMatches = txt.match(/CVE-\d{4}-\d{4,7}/g) || [];
          const uniqueCVEs = Array.from(new Set(cveMatches));
          if (onHideCVEs) onHideCVEs(uniqueCVEs);
        }
      } catch (e) {
        // ignore errors
      }
    }
  }

  return (
    <div className="options-container">
      {savedOption && (
        <div className="saved-option-row">
          Selected option : <strong>{savedOption}</strong>
        </div>
      )}

      <div className="options-list">
        {options.map((opt, i) => (
          <label key={i} className="option-row">
            <input
              type="radio"
              name="option"
              value={opt}
              checked={selectedIdx === i}
              onChange={() => setSelectedIdx(i)}
            />
            <span className="option-text">{opt}</span>
          </label>
        ))}

        {!continueAnalysis && selectedIdx != null && (
          <button className="load-option-button" onClick={handleSave}>
            Load Option
          </button>
        )}
      </div>

      {continueAnalysis && !completed && <div className="status-text">Running analysis...</div>}
      {completed && <div className="status-text">Analysis Completed.</div>}
    </div>
  );
}

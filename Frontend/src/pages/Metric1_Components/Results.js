import React, { useEffect, useState, useRef } from "react";

export default function OptionsDisplay({ pollMs = 2000 }) {
  const [results, setResults] = useState("");
  const pollRef = useRef(null);

  async function fetchResultsOnce() {
    try {
      const res = await fetch("/api/m1-results");
      if (res.status === 404) return;         // file not ready yet
      if (!res.ok) {
        console.error(res);                   // other server error
        return;
      }
      const t = await res.text();             // IMPORTANT: plain text API
      if (t && t.trim() !== "") {
        setResults(t);
        if (pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
      }
    } catch (e) {
      console.error("fetch error", e);
    }
  }

  useEffect(() => {
    pollRef.current = setInterval(fetchResultsOnce, pollMs);
    fetchResultsOnce();

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, []); // run once

  return (
    <div className="results-display-box">
      <pre style={{ whiteSpace: "pre-wrap" }}>{results}</pre>
    </div>
  );
}

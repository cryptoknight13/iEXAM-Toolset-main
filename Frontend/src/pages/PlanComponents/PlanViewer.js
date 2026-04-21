import React from "react";

export default function PlanViewer({ explanationText, generated }) {
  return (
    <div style={{ maxWidth: "1600px", fontFamily: "sans-serif", marginLeft: "20px" }}>
      {generated && (
        <div className="plan-display-box">
          <pre style={{ margin: 1, width: "100%", whiteSpace: "pre-wrap" }}>{explanationText}</pre>
        </div>
      )}
    </div>
  );
}

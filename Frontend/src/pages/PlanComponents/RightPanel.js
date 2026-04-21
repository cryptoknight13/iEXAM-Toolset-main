import "./../css/rightPanel.css";
import Logs from '../Logs';
import React, { useState } from "react";

export default function RightPanel({ isOptimal, planContent }) {
  return (
    <div className="right-panel-content">
      <div className="panel-section top">
        <h2>Plan Details</h2>
        
        <pre className="plan-details">
          {(isOptimal ? (
                planContent
              ) : (
                <div>
                    <TopKPlanViewer plans={planContent} />
                </div>
              )) || "No plan generated yet."}
        </pre>
      </div>
      <div className="panel-section bottom">
        <div className="logs-details">
          <Logs />
        </div>
      </div>
    </div>
  );
}

function TopKPlanViewer({ plans }) {
  const [selectedIdx, setSelectedIdx] = React.useState(0);

  return (
    <div style={{ maxWidth: "1600px", fontFamily: "sans-serif", marginLeft: "20px" }}>
      <div className="toggle-group" style={{ marginBottom: "8px" }}>
        {plans.map((_, idx) => (
          <button
            key={idx}
            className="btn toggle-btn"
            style={{
              fontWeight: selectedIdx === idx ? "bold" : "normal",
              background: selectedIdx === idx ? "#eee" : "#fff",
              border: "1px solid #ccc",
              marginRight: "4px",
              fontSize: "12px", // Smaller font for buttons
              padding: "5px 10px", // Adjust padding for smaller buttons
            }}
            onClick={() => setSelectedIdx(idx)}
          >
            Plan {idx + 1}
          </button>
        ))}
      </div>
      <div className="plan-display-box" style={{ 
        border: "1px solid #ddd", 
        borderRadius: "8px", 
        padding: "10px", 
        backgroundColor: "#f9f9f9", 
        fontSize: "12px", // Smaller font for plan content
        fontFamily: "'Courier New', Courier, monospace", // Stylish font
        lineHeight: "1.5", // Better readability
        color: "#333" // Darker text color
      }}>
        <pre style={{ margin: 0, width: "100%", whiteSpace: "pre-wrap" }}>
          {plans[selectedIdx]}
        </pre>
      </div>
    </div>
  );
}

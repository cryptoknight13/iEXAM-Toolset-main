import "./../css/rightPanel.css";
import Logs from '../Logs';
import { useEffect, useState } from "react";

export default function RightPanel({ completed, refreshTrigger }) {
  const [planContent, setPlanContent] = useState("");

  useEffect(() => {
    const url = completed ? "/api/m2-final-plan" : "/api/optimal-plan";
    fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new Error("No plan file found");
        }
        return res.text();
      })
      .then(setPlanContent)
      .catch(() => setPlanContent("Failed to load plan."));
  }, [completed, refreshTrigger]);

  return (
    <div className="right-panel-content">
      <div className="panel-section top">
        <h2>Plan Details</h2>
        <pre className="plan-details" style={{ whiteSpace: "pre-wrap", marginTop: "10px" }}>
          {planContent || "No plan generated yet."}
        </pre>
      </div>
      <div className="panel-section bottom">
        <Logs />
      </div>
    </div>
  );
}

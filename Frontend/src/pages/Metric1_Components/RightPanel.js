import "./../css/rightPanel.css";
import Logs from '../Logs';
import { useEffect, useState } from "react";

export default function RightPanel() {
  const [planContent, setPlanContent] = useState("");

  useEffect(() => {
    fetch("/api/optimal-plan")
      .then((res) => res.text())
      .then(setPlanContent)
      .catch(() => setPlanContent("Failed to load plan."));
  }, []);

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

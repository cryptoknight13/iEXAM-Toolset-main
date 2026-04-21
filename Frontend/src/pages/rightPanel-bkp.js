import React from 'react';
import './css/rightPanel.css';

export default function RightPanel() { 
  const [logs, setLogs] = React.useState("");
  const logRef = React.useRef(null);

  React.useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await fetch("/api/log");
        if (res.ok) {
          const text = await res.text();
          setLogs(text);
        }
      } catch (err) {
        console.error("Error fetching logs:", err);
      }
    };
    fetchLogs();
    const interval = setInterval(fetchLogs, 2000);
    return () => clearInterval(interval);
  }, []);

  React.useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="right-panel-content">
      <h2>Logs</h2>
        <pre
          ref={logRef}
          style={{
            whiteSpace: "pre-wrap",
            marginTop: "10px",
            overflowY: "auto",
          }}
        >
          {logs || "No logs available."}
        </pre>
    </div>
  );
}

import React from 'react';
import './css/rightPanel.css';

export default function Logs() { 
  const [logs, setLogs] = React.useState("");
  const [debuggerMode, setDebuggerMode] = React.useState(false); // State for Debugger Mode
  const logRef = React.useRef(null);

  React.useEffect(() => {
    if (!debuggerMode) return; // Fetch logs only if Debugger Mode is enabled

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
  }, [debuggerMode]);

  React.useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div>
      <div className="debugger-toggle">
        <label>
          <input
            type="checkbox"
            checked={debuggerMode}
            onChange={() => setDebuggerMode(!debuggerMode)}
          />
          Debugger Mode
        </label>
      </div>
      {debuggerMode && (
        <div>
          <h2>Logs</h2>
          <pre
            className="logs-details"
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
      )}
    </div>
  );
}

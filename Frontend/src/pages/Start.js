import React, { useState } from "react";
import './../styles.css';
import './css/start.css';
import Logs from './Logs';
import './css/rightPanel.css';

export default function StartPage() {
  const [step, setStep] = useState("start"); // "start", "upload", "uploaded", "generated"
  const [node_data_file, set_node_data_file] = useState(null);
  const [connectivity_data_file, set_connectivity_data_file] = useState(null);
  const [cve_data_file, set_cve_data_file] = useState(null);
  const [node_cve_data_file, set_node_cve_data_file] = useState(null);

  const handleGetStarted = () => {
    setStep("upload");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!node_data_file || !connectivity_data_file || !cve_data_file || !node_cve_data_file) {
      alert("Please select all 4 files");
      return;
    }

    const formData = new FormData();
    formData.append("node_data_file", node_data_file);
    formData.append("connectivity_data_file", connectivity_data_file);
    formData.append("cve_data_file", cve_data_file);
    formData.append("node_cve_data_file", node_cve_data_file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        setStep("uploaded");
      } else {
        alert("Upload failed");
      }
    } catch (err) {
      console.error("Upload error:", err);
      alert("Error uploading files");
    }
  };

  const handleGeneratePddl = async () => {
    try {
      const res = await fetch("/api/generate-pddl", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setStep("generated");
      } else {
        alert("Error generating PDDL files: " + data.detail);
      }
    } catch (err) {
      console.error("Generate PDDL error:", err);
      alert("Error generating PDDL files");
    }
  };

  return (
    <div>
    <div className="start-page">
      {step === "start" && (
        <div className="get-started-container">
          <button onClick={handleGetStarted} className="btn get-started-btn">
            Get Started
          </button>
        </div>
      )}
      {step === "upload" && (
        <div>
          <h2>Upload Your Files</h2>
          <div className="separator"></div>
          <form onSubmit={handleSubmit} className="upload-form">
            <div className="form-group">
              <label>Node Data</label>
              <div className="file-input">
                <input type="file" onChange={(e) => set_node_data_file(e.target.files[0])} />
                {node_data_file && <span className="icon tick">✔</span>}
              </div>
            </div>
            <div className="form-group">
              <label>Connectivity Data</label>
              <div className="file-input">
                <input type="file" onChange={(e) => set_connectivity_data_file(e.target.files[0])} />
                {connectivity_data_file && <span className="icon tick">✔</span>}
              </div>
            </div>
            <div className="form-group">
              <label>CVE Data</label>
              <div className="file-input">
                <input type="file" onChange={(e) => set_cve_data_file(e.target.files[0])} />
                {cve_data_file && <span className="icon tick">✔</span>}
              </div>
            </div>
            <div className="form-group">
              <label>Node CVE Data</label>
              <div className="file-input">
                <input type="file" onChange={(e) => set_node_cve_data_file(e.target.files[0])} />
                {node_cve_data_file && <span className="icon tick">✔</span>}
              </div>
            </div>
            {node_data_file && connectivity_data_file && cve_data_file && node_cve_data_file && (
              <button type="submit" className="btn upload-btn">
                Upload
              </button>
            )}
          </form>
        </div>
      )}
      {step === "uploaded" && (
        <div>
          <h2>Files Uploaded Successfully!</h2>
          <div className="separator"></div>
          <button onClick={handleGeneratePddl} className="btn generate-btn">
            Generate PDDL Files
          </button>
        </div>
      )}
      {step === "generated" && (
        <div>
          <h2>PDDL Files Ready for Download</h2>
          <div className="separator"></div>
          <div className="button-group">
            <button
              onClick={() => window.location.href = '/api/download/netdomain'}
              className="btn download-btn"
            >
              <span className="icon download">⬇</span> Download Domain PDDL File
            </button>
            <button
              onClick={() => window.location.href = '/api/download/netproblem'}
              className="btn download-btn"
            >
              <span className="icon download">⬇</span> Download Problem PDDL File
            </button>
          </div>
        </div>
      )}
    </div>

    <aside className="panel right">
      <div className="right-panel-content">
        <Logs />
      </div>
    </aside>
    </div>
  );
}
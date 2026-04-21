import React from 'react';
import './css/LeftPanel.css';
import logo from '../images/i-exam.png'; // Import the image

export default function LeftPanel() {
  return (
    <div className="left-panel-content">
      <img src={logo} alt="Logo" /> {/* Use the imported image */}
      <div className="separator"></div>
      <p>
        Welcome to i-EXAM!😎 i-EXAM helps system administrators to create a security profile of complex networks and perform what-if analyses to identify ways to harden them. i-EXAM leverages advanced AI planners and Large Language Models for this purpose.
      </p>
      <a href="https://github.com/your-repo" target="_blank" rel="noopener noreferrer">
        <span className="icon">🐙</span> GitHub Repository
      </a>
      <div className="papers">
        <a href="https://dl.acm.org/doi/pdf/10.1145/3734436.3734451" target="_blank" rel="noopener noreferrer">
          SPEAR: Security Posture Evaluation using AI Planner-Reasoning on Attack-Connectivity Hypergraphs
        </a>
        {/* <a href="https://github.com/your-repo/paper2" target="_blank" rel="noopener noreferrer">
          Paper 2: Advanced Goal Setting
        </a> */}
      </div>
      <div className="developer">
        <p><span className="icon">👷</span> Rakesh Podder</p>
        <p><span className="icon">👷</span> Wadia Ganim</p>
      </div>
    </div>
  );
}

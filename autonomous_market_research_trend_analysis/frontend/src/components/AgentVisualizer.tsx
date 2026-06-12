import React from "react";

interface AgentVisualizerProps {
  progressLogs: string[];
}

interface AgentNode {
  id: string;
  name: string;
  role: string;
  icon: string;
  activeKeywords: string[];
  completeKeywords: string[];
}

export const AgentVisualizer: React.FC<AgentVisualizerProps> = ({ progressLogs }) => {
  const agents: AgentNode[] = [
    {
      id: "search",
      name: "Search Specialist",
      role: "Real-time Search",
      icon: "🛰️",
      activeKeywords: ["real-time specialist", "google", "scan", "data search", "market_data"],
      completeKeywords: ["news sentiment", "sentiment index", "competitive landscape", "synthesizer", "infographic specialist"]
    },
    {
      id: "sentiment",
      name: "Sentiment Analyst",
      role: "News Sentiment",
      icon: "🧠",
      activeKeywords: ["news sentiment", "headlines", "sentiment index", "sentiment_trend"],
      completeKeywords: ["competitive landscape", "competitor", "synthesizer", "infographic specialist"]
    },
    {
      id: "competitor",
      name: "Competitor Tracker",
      role: "Competitive Intel",
      icon: "⚔️",
      activeKeywords: ["competitive landscape", "competitor", "earnings", "partnership"],
      completeKeywords: ["synthesizer", "strategic report", "infographic specialist"]
    },
    {
      id: "synthesizer",
      name: "Report Synthesizer",
      role: "Strategic Analyst",
      icon: "📝",
      activeKeywords: ["synthesizer", "report", "synthesis"],
      completeKeywords: ["infographic specialist", "json", "visual config", "completed", "success"]
    },
    {
      id: "infographic",
      name: "Infographic Builder",
      role: "Data Extraction",
      icon: "📊",
      activeKeywords: ["infographic specialist", "json", "visual config", "draw", "drawing"],
      completeKeywords: ["completed", "success", "successfully drawn"]
    }
  ];

  // Helper function to check if a string contains any of the keywords
  const logsContain = (keywords: string[]) => {
    return progressLogs.some(log => 
      keywords.some(kw => log.toLowerCase().includes(kw))
    );
  };

  const getAgentStatus = (agent: AgentNode, index: number) => {
    // If the entire generation is completed, all are complete
    if (logsContain(["completed", "successfully drawn", "success"])) {
      return "completed";
    }

    const isComplete = logsContain(agent.completeKeywords);
    if (isComplete) return "completed";

    const isActive = logsContain(agent.activeKeywords);
    if (isActive) return "active";

    // Fallback: If prior node is complete and next is not, mark this active
    if (index === 0 && progressLogs.length > 0 && !logsContain(agents[1].activeKeywords)) {
      return "active";
    }

    return "idle";
  };

  return (
    <div className="agent-visualizer-card glass-panel">
      <div className="visualizer-header">
        <span className="visualizer-radar-scan"></span>
        <h3>LIVE AGENT MISSION COORDINATION</h3>
      </div>
      
      <div className="visualizer-nodes-container">
        {agents.map((agent, idx) => {
          const status = getAgentStatus(agent, idx);
          return (
            <React.Fragment key={agent.id}>
              {/* Connector line (SVG) between nodes */}
              {idx > 0 && (
                <div className={`node-connector ${status === "completed" || status === "active" ? "active" : ""}`}>
                  <svg className="connector-svg" width="100%" height="6">
                    <line 
                      x1="0" 
                      y1="3" 
                      x2="100%" 
                      y2="3" 
                      stroke={status === "completed" ? "#00f5ff" : status === "active" ? "#ff007f" : "rgba(255, 255, 255, 0.05)"}
                      strokeWidth="2"
                      strokeDasharray={status === "active" ? "5, 5" : "none"}
                      className={status === "active" ? "animated-dash" : ""}
                    />
                  </svg>
                </div>
              )}
              
              {/* Node Card */}
              <div className={`agent-node-box ${status}`}>
                <div className="node-icon-wrapper">
                  <span className="node-icon">{agent.icon}</span>
                  {status === "active" && <span className="node-pulse-ring"></span>}
                </div>
                <div className="node-text">
                  <div className="node-name">{agent.name}</div>
                  <div className="node-role">{agent.role}</div>
                  <div className="node-status-label">{status.toUpperCase()}</div>
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      <div className="visualizer-footer-log">
        <span className="neon-cyan">📡 CURRENT ACTIVITY:</span>{" "}
        <span className="log-snippet">
          {progressLogs.length > 0 
            ? progressLogs[progressLogs.length - 1] 
            : "Deploying cybernetic crew to research target..."}
        </span>
      </div>
    </div>
  );
};

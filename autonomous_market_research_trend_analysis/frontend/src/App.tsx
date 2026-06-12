import React, { useState, useEffect, useRef } from "react";
import { InteractiveBackground } from "./components/InteractiveBackground";
import { DataMinigame } from "./components/DataMinigame";
import { AgentVisualizer } from "./components/AgentVisualizer";
import { InteractiveInfographic } from "./components/InteractiveInfographic";
import "./App.css";

const API_BASE = "http://localhost:8000";

interface HistoryItem {
  id: string;
  marketSector: string;
  sectorType: string;
  region: string;
  persona: string;
  reportContent: string;
  infographicData: any;
  timestamp: string;
}

// A simple but effective regex-based markdown parser component to display report cleanly
const MarkdownViewer: React.FC<{ content: string }> = ({ content }) => {
  const parseMarkdown = (text: string) => {
    const lines = text.split("\n");
    return lines.map((line, idx) => {
      // Headers
      if (line.startsWith("# ")) {
        return <h1 key={idx} className="report-title">{line.substring(2)}</h1>;
      }
      if (line.startsWith("## ")) {
        return <h2 key={idx} className="report-section">{line.substring(3)}</h2>;
      }
      if (line.startsWith("### ")) {
        return <h3 key={idx} className="report-subsection">{line.substring(4)}</h3>;
      }
      
      // Horizontal Rule
      if (line.trim() === "---") {
        return <hr key={idx} className="report-divider" />;
      }

      // Bullet items
      if (line.startsWith("* ") || line.startsWith("- ")) {
        return (
          <li key={idx} className="report-list-item">
            {formatBoldItalic(line.substring(2))}
          </li>
        );
      }

      // Empty spaces
      if (line.trim() === "") {
        return <div key={idx} className="report-spacing" />;
      }

      // Normal paragraph
      return (
        <p key={idx} className="report-p">
          {formatBoldItalic(line)}
        </p>
      );
    });
  };

  // Convert **bold** and *italic* tags in text to jsx
  const formatBoldItalic = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={index} className="neon-cyan">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("*") && part.endsWith("*")) {
        return <em key={index}>{part.slice(1, -1)}</em>;
      }
      return part;
    });
  };

  return <div className="markdown-viewer-body">{parseMarkdown(content)}</div>;
};

function App() {
  const [marketSector, setMarketSector] = useState("");
  const [sectorType, setSectorType] = useState("Technology");
  const [region, setRegion] = useState("Global");
  const [persona, setPersona] = useState("Standard Analyst");
  const [demoMode, setDemoMode] = useState(false);
  const [isKeyInvalid, setIsKeyInvalid] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const [status, setStatus] = useState<"idle" | "generating" | "completed" | "error">("idle");
  const [progressLogs, setProgressLogs] = useState<string[]>([]);
  const [reportContent, setReportContent] = useState("");
  const [infographicData, setInfographicData] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState("");

  // Chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<{ role: "user" | "crew"; content: string }[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);

  // History state
  const [historyList, setHistoryList] = useState<HistoryItem[]>([]);
  const [selectedHistoryForCompare, setSelectedHistoryForCompare] = useState<string[]>([]);
  const [comparisonMode, setComparisonMode] = useState(false);

  const pollIntervalRef = useRef<number | null>(null);

  // Fetch initial status and load local storage history on mount
  useEffect(() => {
    checkBackendStatus();
    loadHistoryFromStorage();
    return () => {
      stopPolling();
    };
  }, []);

  // Collapse prompt bar when clicking outside key panels in idle state
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const isClickInsidePrompt = target.closest(".idle-prompt-bar");
      const isClickInsideSidebar = target.closest(".sidebar");
      const isClickInsideToggle = target.closest(".sidebar-toggle-btn");
      const isClickInsideHud = target.closest(".space-hud") || target.closest(".hud-toggle-btn");
      
      if (!isClickInsidePrompt && !isClickInsideSidebar && !isClickInsideToggle && !isClickInsideHud) {
        if (status === "idle" && marketSector.trim() === "") {
          setIsExpanded(false);
          setSidebarOpen(false);
        }
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [status, marketSector]);

  const loadHistoryFromStorage = () => {
    try {
      const stored = localStorage.getItem("amr_history");
      if (stored) {
        setHistoryList(JSON.parse(stored));
      }
    } catch (err) {
      console.error("Failed to load search history:", err);
    }
  };

  const checkBackendStatus = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/status`);
      const data = await res.json();
      
      const backendProgress = data.progress || [];
      const isKeyErr = backendProgress.some((log: string) => 
        log.includes("API_KEY_INVALID") || log.includes("API Key not found")
      );
      if (isKeyErr) {
        setIsKeyInvalid(true);
        setDemoMode(true);
      }

      if (data.status === "generating") {
        setStatus("generating");
        setMarketSector(data.market_sector);
        setSectorType(data.sector_type);
        setRegion(data.region);
        setPersona(data.persona || "Standard Analyst");
        setProgressLogs(data.progress);
        startPolling();
      } else if (data.status === "completed") {
        setStatus("completed");
        setMarketSector(data.market_sector);
        setSectorType(data.sector_type);
        setRegion(data.region);
        setPersona(data.persona || "Standard Analyst");
        fetchReportAndInfographic();
      } else if (data.status === "error") {
        setStatus("error");
        setErrorMessage(data.error_message);
        setProgressLogs(data.progress);
      }
    } catch (err) {
      console.error("Failed to connect to backend:", err);
    }
  };

  const startPolling = () => {
    stopPolling();
    pollIntervalRef.current = window.setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/status`);
        const data = await res.json();
        
        setProgressLogs(data.progress || []);

        if (data.status === "completed") {
          stopPolling();
          setStatus("completed");
          fetchReportAndInfographic();
        } else if (data.status === "error") {
          stopPolling();
          setStatus("error");
          setErrorMessage(data.error_message || "An unknown error occurred during generation.");
        }
      } catch (err) {
        console.error("Error polling status:", err);
      }
    }, 1800);
  };

  const stopPolling = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  };

  const fetchReportAndInfographic = async () => {
    try {
      // 1. Fetch Report
      const resReport = await fetch(`${API_BASE}/api/report`);
      let reportText = "";
      if (resReport.ok) {
        const data = await resReport.json();
        reportText = data.report;
        setReportContent(reportText);
      }

      // 2. Fetch Infographic Data
      const resInfo = await fetch(`${API_BASE}/api/infographic-data`);
      let infoData = null;
      if (resInfo.ok) {
        infoData = await resInfo.json();
        setInfographicData(infoData);
      }

      // 3. Save to History logs
      if (reportText && infoData) {
        const historyItem: HistoryItem = {
          id: Date.now().toString(),
          marketSector: infoData.market_sector || marketSector,
          sectorType,
          region,
          persona,
          reportContent: reportText,
          infographicData: infoData,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        saveToHistory(historyItem);
      }

      // 4. Initialize chat history
      setChatMessages([
        {
          role: "crew",
          content: `Report compiled! I am the senior Strategic Synthesizer of the AMR crew. Feel free to ask me follow-up questions about our findings.`
        }
      ]);
    } catch (err) {
      setErrorMessage("Failed to fetch report results from API server.");
      setStatus("error");
    }
  };

  const saveToHistory = (item: HistoryItem) => {
    setHistoryList((prev) => {
      const filtered = prev.filter((h) => h.marketSector.toLowerCase() !== item.marketSector.toLowerCase());
      const updated = [item, ...filtered];
      localStorage.setItem("amr_history", JSON.stringify(updated));
      return updated;
    });
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!marketSector.trim()) return;

    try {
      setComparisonMode(false);
      setStatus("generating");
      setErrorMessage("");
      setReportContent("");
      setInfographicData(null);
      setProgressLogs(["Initializing connection..."]);

      const res = await fetch(`${API_BASE}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          market_sector: marketSector,
          sector_type: sectorType,
          region: region,
          demo_mode: demoMode,
          persona: persona
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || "Failed to initiate generation.");
      }

      startPolling();
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to trigger report generation.");
      setStatus("error");
    }
  };

  const handleReset = async () => {
    try {
      await fetch(`${API_BASE}/api/reset`, { method: "POST" });
      stopPolling();
      setStatus("idle");
      setMarketSector("");
      setReportContent("");
      setInfographicData(null);
      setProgressLogs([]);
      setErrorMessage("");
      setChatMessages([]);
      setComparisonMode(false);
    } catch (err) {
      console.error("Failed to reset backend:", err);
    }
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const query = chatInput.trim();
    setChatMessages((prev) => [...prev, { role: "user", content: query }]);
    setChatInput("");
    setIsChatLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          market_sector: marketSector,
          query: query,
          report: reportContent,
          persona: persona
        })
      });

      if (res.ok) {
        const data = await res.json();
        setChatMessages((prev) => [...prev, { role: "crew", content: data.reply }]);
      } else {
        throw new Error("Chat query failed.");
      }
    } catch (err) {
      setChatMessages((prev) => [
        ...prev, 
        { 
          role: "crew", 
          content: "Sorry, I encountered an issue querying the agent crew. Please retry in a few moments." 
        }
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const loadHistoryItem = (item: HistoryItem) => {
    setComparisonMode(false);
    setStatus("completed");
    setMarketSector(item.marketSector);
    setSectorType(item.sectorType);
    setRegion(item.region);
    setPersona(item.persona);
    setReportContent(item.reportContent);
    setInfographicData(item.infographicData);
    setChatMessages([
      {
        role: "crew",
        content: `Loaded cached report for '${item.marketSector}'. Let's discuss our findings.`
      }
    ]);
  };

  const toggleCompareSelection = (id: string) => {
    setSelectedHistoryForCompare((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 2) {
        return [prev[1], id]; // keep max 2, replace oldest
      }
      return [...prev, id];
    });
  };

  return (
    <div className="app-container">
      {/* Background Interactive canvas */}
      <InteractiveBackground />

      {/* Sidebar Toggle Button */}
      {(isExpanded || status !== "idle" || historyList.length > 0) && (
        <button 
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className={`sidebar-toggle-btn ${sidebarOpen ? "open" : "collapsed"}`}
          title={sidebarOpen ? "Collapse Sidebar" : "Expand Sidebar"}
        >
          {sidebarOpen ? "◀" : "▶"}
        </button>
      )}

      {/* Main Grid Layout */}
      <div className={`dashboard-grid ${sidebarOpen ? "sidebar-open" : "sidebar-collapsed"}`}>
        
        {/* Sidebar Controls */}
        <aside className="sidebar">
          <div className="logo-section">
            <span className="logo-icon">🛰️</span>
            <h2>AMR MARKET INTEL</h2>
          </div>
          
          <div className="sidebar-divider"></div>
          
          <form onSubmit={handleGenerate} className="sidebar-form">
            <div className="control-group">
              <label>Market Type</label>
              <select 
                value={sectorType} 
                onChange={(e) => setSectorType(e.target.value)}
                disabled={status === "generating"}
              >
                <option value="Technology">Technology</option>
                <option value="Healthcare">Healthcare</option>
                <option value="Finance">Finance</option>
                <option value="Energy">Energy</option>
                <option value="Retail">Retail</option>
              </select>
            </div>

            <div className="control-group">
              <label>Select Region</label>
              <select 
                value={region} 
                onChange={(e) => setRegion(e.target.value)}
                disabled={status === "generating"}
              >
                <option value="Global">Global</option>
                <option value="India">India</option>
                <option value="USA">USA</option>
                <option value="Europe">Europe</option>
              </select>
            </div>

            <div className="control-group">
              <label>Analysis Lens (Persona)</label>
              <select 
                value={persona} 
                onChange={(e) => setPersona(e.target.value)}
                disabled={status === "generating"}
              >
                <option value="Standard Analyst">Standard Analyst</option>
                <option value="Venture Capitalist">Venture Capitalist</option>
                <option value="Technical Specialist">Technical Specialist</option>
                <option value="Risk Assessor">Risk Assessor</option>
              </select>
            </div>

            <div className="control-group checkbox-group">
              <label className="checkbox-container">
                <input 
                  type="checkbox" 
                  checked={demoMode} 
                  onChange={(e) => setDemoMode(e.target.checked)}
                  disabled={status === "generating"} 
                />
                <span className="checkbox-label">🚀 Enable Demo Mode</span>
              </label>
              {isKeyInvalid && (
                <div className="sidebar-key-warning">
                  ⚠️ Placeholder API Key detected in `.env`. Demo Mode is auto-checked to show report templates.
                </div>
              )}
            </div>

            {status === "idle" && !comparisonMode && (
              <button 
                type="submit" 
                className="submit-btn" 
                disabled={!marketSector.trim()}
              >
                Generate Report
              </button>
            )}
            
            {(status === "completed" || status === "error" || comparisonMode) && (
              <button 
                type="button" 
                onClick={handleReset} 
                className="reset-btn"
              >
                New Analysis
              </button>
            )}
          </form>

          {/* History Panel */}
          {historyList.length > 0 && (
            <div className="history-logs-section">
              <div className="sidebar-divider"></div>
              <h3>ANALYSIS HISTORY</h3>
              <div className="history-list-box">
                {historyList.map((item) => {
                  const isChecked = selectedHistoryForCompare.includes(item.id);
                  return (
                    <div key={item.id} className="history-log-row">
                      <div className="log-row-details" onClick={() => loadHistoryItem(item)}>
                        <span className="log-row-sector">{item.marketSector}</span>
                        <span className="log-row-meta">{item.region} | {item.persona.split(" ")[0]}</span>
                      </div>
                      <input 
                        type="checkbox" 
                        checked={isChecked}
                        onChange={() => toggleCompareSelection(item.id)}
                        className="compare-checkbox"
                        title="Select 2 items to compare"
                      />
                    </div>
                  );
                })}
              </div>
              {selectedHistoryForCompare.length === 2 && (
                <button 
                  onClick={() => setComparisonMode(true)}
                  className="compare-btn"
                >
                  📊 Compare Selected
                </button>
              )}
            </div>
          )}
          
          <div className="sidebar-footer">
            <span className="footer-status">AMR Platform Frontend v1.5</span>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className={`main-content ${status === "idle" && !isExpanded && !comparisonMode ? "centered" : ""}`}>
          
          {/* Floating bottom prompt bar — idle state */}
          {status === "idle" && !comparisonMode && (
            <div className={`idle-prompt-bar ${isExpanded ? "expanded" : "compact"}`}>
              <div className="prompt-bar-eyebrow">AMR - AUTONOMOUS MARKET RESEARCHER</div>
              <h1 className="prompt-bar-title">Explore Any Market Sector</h1>
              <p className="prompt-bar-sub">
                Deploy an autonomous crew of AI agents customized to a specific analytical persona. They scrape news indices, compute sentiment, monitor competitors, and compile interactive charts.
              </p>
              <form onSubmit={handleGenerate} className="welcome-search-form">
                <input
                  type="text"
                  placeholder="e.g. EV Market in India, AI in Healthcare, Green Hydrogen..."
                  value={marketSector}
                  onChange={(e) => setMarketSector(e.target.value)}
                  onFocus={() => {
                    setIsExpanded(true);
                    setSidebarOpen(true);
                  }}
                  className="welcome-search-input"
                />
                <button
                  type="submit"
                  className="welcome-search-btn"
                  disabled={!marketSector.trim()}
                >
                  LAUNCH
                </button>
              </form>
            </div>
          )}

          {/* Loading Console + Minigame + Agent Flow Visualizer state */}
          {status === "generating" && (
            <div className="generating-dashboard-layout">
              <div className="generating-card">
                <div className="generating-header">
                  <h2>DEPLOYING AGENT CREW ({persona})</h2>
                  <div className="pulsing-loader"></div>
                </div>
                <DataMinigame progressLogs={progressLogs} />
              </div>
              <AgentVisualizer progressLogs={progressLogs} />
            </div>
          )}

          {/* Completed Report visualizer */}
          {status === "completed" && !comparisonMode && (
            <div className="report-card">
              <div className="report-header">
                <div className="report-header-left">
                  <span className="report-badge">COMPLETED</span>
                  <h2>{marketSector} Insights ({persona})</h2>
                </div>
                <div className="report-header-right">
                  <a 
                    href={`${API_BASE}/api/download`} 
                    download 
                    className="download-btn-link"
                  >
                    📝 Download Report
                  </a>
                  <a 
                    href={`${API_BASE}/api/download-infographic`} 
                    download 
                    className="download-btn-link infographic-download"
                  >
                    📊 Download Infographic PNG
                  </a>
                  <button onClick={handleReset} className="reset-btn-secondary">
                    New Analysis
                  </button>
                </div>
              </div>
              
              <div className="report-dashboard-content">
                <div className="report-viewer-panel">
                  {reportContent ? (
                    <MarkdownViewer content={reportContent} />
                  ) : (
                    <div className="report-loading">Reading report file...</div>
                  )}
                </div>
                
                <div className="infographic-panel">
                  {infographicData ? (
                    <InteractiveInfographic data={infographicData} />
                  ) : (
                    <div className="report-loading">Compiling visual charts...</div>
                  )}
                </div>
              </div>

              {/* Chat Console Panel */}
              <div className={`chat-console-panel ${chatOpen ? "expanded" : "collapsed"}`}>
                <div className="chat-toggle-header" onClick={() => setChatOpen(!chatOpen)}>
                  <span>💬 CHAT WITH THE INTELLIGENCE CREW ({persona})</span>
                  <span>{chatOpen ? "▼ COLLAPSE" : "▲ EXPAND CHAT"}</span>
                </div>
                
                {chatOpen && (
                  <div className="chat-console-body">
                    <div className="chat-messages-log">
                      {chatMessages.map((msg, idx) => (
                        <div key={idx} className={`chat-msg-bubble ${msg.role}`}>
                          <span className="msg-sender">
                            {msg.role === "user" ? "USER:" : "AMR CREW:"}
                          </span>
                          <p className="msg-text">{msg.content}</p>
                        </div>
                      ))}
                      {isChatLoading && (
                        <div className="chat-msg-bubble crew loading">
                          <span className="msg-sender">AMR CREW:</span>
                          <p className="msg-text">Analyzing market intelligence logs...</p>
                        </div>
                      )}
                    </div>
                    
                    <form onSubmit={handleChatSubmit} className="chat-console-form">
                      <input 
                        type="text" 
                        placeholder="Ask follow-up questions... (e.g., 'Detail the competitor standpoints')" 
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        disabled={isChatLoading}
                      />
                      <button type="submit" disabled={!chatInput.trim() || isChatLoading}>
                        SEND
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Comparison Mode Dashboard */}
          {comparisonMode && (
            <div className="comparison-card glass-panel">
              <div className="comparison-header">
                <div className="compare-header-left">
                  <span className="report-badge">COMPARISON PORT</span>
                  <h2>Side-by-Side Market Analysis</h2>
                </div>
                <button 
                  onClick={() => {
                    setComparisonMode(false);
                    setSelectedHistoryForCompare([]);
                  }} 
                  className="close-compare-btn"
                >
                  Exit Comparison
                </button>
              </div>

              <div className="compare-panels-grid">
                {selectedHistoryForCompare.map((id) => {
                  const item = historyList.find(h => h.id === id);
                  if (!item) return null;
                  return (
                    <div key={item.id} className="compare-column-card glass-panel">
                      <div className="compare-column-header">
                        <h3>{item.marketSector}</h3>
                        <div className="compare-col-meta">
                          {item.region} | {item.sectorType} | {item.persona}
                        </div>
                      </div>
                      
                      <div className="infographic-divider"></div>

                      <div className="compare-metrics-row">
                        <div className="compare-metric-card">
                          <div className="lbl">CAGR</div>
                          <div className="val cyan">{item.infographicData?.cagr || "N/A"}</div>
                        </div>
                        <div className="compare-metric-card">
                          <div className="lbl">VALUATION</div>
                          <div className="val pink">{item.infographicData?.market_size || "N/A"}</div>
                        </div>
                      </div>

                      <div className="compare-detail-box">
                        <h5>SEGMENT DISTRIBUTION</h5>
                        <div className="compare-seg-list">
                          {Object.entries(item.infographicData?.segments || {}).map(([name, val]) => (
                            <div key={name} className="compare-seg-item">
                              <span className="seg-lbl">{name}</span>
                              <span className="seg-val">{String(val)}%</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="compare-detail-box">
                        <h5>TOP COMPETITORS</h5>
                        <div className="compare-competitors-chips">
                          {item.infographicData?.competitors?.map((comp: string, idx: number) => (
                            <span key={idx} className="comp-chip-badge">
                              {comp}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Error Visualizer */}
          {status === "error" && (
            <div className="error-card">
              <div className="error-card-header">
                <span className="error-badge">ERROR</span>
                <h2>Pipeline Interrupted</h2>
              </div>
              <p className="error-desc">{errorMessage}</p>
              
              {progressLogs.length > 0 && (
                <div className="error-logs-container">
                  <h3>TERMINAL LOGS:</h3>
                  <div className="error-logs-body">
                    {progressLogs.map((log, idx) => (
                      <div key={idx} className="error-log-line">{log}</div>
                    ))}
                  </div>
                </div>
              )}

              <button onClick={handleReset} className="error-reset-btn">
                Reset App State
              </button>
            </div>
          )}

        </main>

      </div>
    </div>
  );
}

export default App;

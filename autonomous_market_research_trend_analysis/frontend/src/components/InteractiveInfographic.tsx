import React, { useState } from "react";

interface InfographicData {
  market_sector: string;
  cagr: string;
  market_size: string;
  region: string;
  segments: Record<string, number>;
  competitors: string[];
}

interface InteractiveInfographicProps {
  data: InfographicData;
}

export const InteractiveInfographic: React.FC<InteractiveInfographicProps> = ({ data }) => {
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null);
  const [selectedSegment, setSelectedSegment] = useState<string | null>(null);
  const [activeCompetitor, setActiveCompetitor] = useState<number | null>(null);

  const sector = data.market_sector || "Market Intelligence";
  const cagr = data.cagr || "18.5%";
  const marketSize = data.market_size || "$120 Billion";
  const region = data.region || "Global";
  const segments = data.segments || { "Infrastructure": 45, "Technology": 35, "Services": 20 };
  const competitors = data.competitors || ["Company A", "Company B", "Company C"];

  // Colors for segments
  const colors = ["#00f5ff", "#ff007f", "#9333ea", "#38bdf8", "#f43f5e"];

  // Calculate coordinates and offsets for the SVG Donut Chart
  const r = 55;
  const cx = 75;
  const cy = 75;
  const circumference = 2 * Math.PI * r; // ~345.57

  let accumulatedPercentage = 0;
  const segmentItems = Object.entries(segments).map(([name, val], idx) => {
    let num = typeof val === "number" ? val : parseFloat(String(val).replace("%", ""));
    if (isNaN(num)) num = 33.3;
    const percentage = num;
    const strokeDashoffset = circumference - (circumference * percentage) / 100;
    const strokeDasharray = `${circumference} ${circumference}`;
    
    // Rotation angle so they stack sequentially
    const rotationAngle = (accumulatedPercentage / 100) * 360 - 90;
    accumulatedPercentage += percentage;

    return {
      name,
      percentage,
      color: colors[idx % colors.length],
      strokeDashoffset,
      strokeDasharray,
      rotationAngle
    };
  });

  const activeSegmentData = hoveredSegment 
    ? segmentItems.find(s => s.name === hoveredSegment)
    : selectedSegment
    ? segmentItems.find(s => s.name === selectedSegment)
    : segmentItems[0];

  return (
    <div className="interactive-infographic-box glass-panel">
      {/* Title */}
      <div className="infographic-top-header">
        <h4>{sector.toUpperCase()}</h4>
        <div className="infographic-subtitle">
          STRATEGIC DATA VISUALIZATION | REGION: {region.toUpperCase()}
        </div>
      </div>

      <div className="infographic-divider"></div>

      {/* KPI Stats */}
      <div className="infographic-kpi-grid">
        <div className="kpi-card cyan-pulse">
          <div className="kpi-label">GROWTH RATE (CAGR)</div>
          <div className="kpi-value neon-cyan-text">{cagr}</div>
        </div>
        <div className="kpi-card pink-pulse">
          <div className="kpi-label">ESTIMATED VALUATION</div>
          <div className="kpi-value neon-pink-text">{marketSize}</div>
        </div>
      </div>

      {/* Segment Breakdown */}
      <div className="infographic-middle-layout">
        <div className="donut-chart-section">
          <h5>RADIAL SEGMENT BREAKDOWN</h5>
          
          <div className="donut-chart-container">
            <svg width="150" height="150" className="donut-svg">
              <circle 
                cx={cx} 
                cy={cy} 
                r={r} 
                fill="transparent" 
                stroke="rgba(255, 255, 255, 0.03)" 
                strokeWidth="10" 
              />
              {segmentItems.map((item, idx) => (
                <circle
                  key={item.name}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="transparent"
                  stroke={item.color}
                  strokeWidth={hoveredSegment === item.name || selectedSegment === item.name ? "14" : "10"}
                  strokeDasharray={item.strokeDasharray}
                  strokeDashoffset={item.strokeDashoffset}
                  transform={`rotate(${item.rotationAngle} ${cx} ${cy})`}
                  className="donut-segment"
                  onMouseEnter={() => setHoveredSegment(item.name)}
                  onMouseLeave={() => setHoveredSegment(null)}
                  onClick={() => setSelectedSegment(selectedSegment === item.name ? null : item.name)}
                  style={{
                    cursor: "pointer",
                    transition: "stroke-width 0.3s ease, stroke 0.3s ease"
                  }}
                />
              ))}
            </svg>
            
            {/* Center Label inside Donut */}
            <div className="donut-center-label">
              <span className="donut-center-percent" style={{ color: activeSegmentData?.color }}>
                {activeSegmentData?.percentage}%
              </span>
              <span className="donut-center-name">
                {activeSegmentData?.name.split(" ")[0]}
              </span>
            </div>
          </div>
          
          <div className="donut-legend-info">
            {activeSegmentData && (
              <div className="focused-segment-tooltip">
                <span className="tooltip-indicator" style={{ backgroundColor: activeSegmentData.color }}></span>
                <strong>{activeSegmentData.name}</strong>: {activeSegmentData.percentage}% of market share.
              </div>
            )}
          </div>
        </div>

        {/* Linear Progress Bars */}
        <div className="linear-segments-section">
          <h5>SEGMENT SHARE METRICS</h5>
          <div className="progress-bars-stack">
            {segmentItems.map((item) => (
              <div 
                key={item.name} 
                className={`progress-bar-row ${hoveredSegment === item.name || selectedSegment === item.name ? "active-row" : ""}`}
                onMouseEnter={() => setHoveredSegment(item.name)}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() => setSelectedSegment(selectedSegment === item.name ? null : item.name)}
              >
                <div className="progress-bar-labels">
                  <span className="segment-label-name">{item.name}</span>
                  <span className="segment-label-val" style={{ color: item.color }}>{item.percentage}%</span>
                </div>
                <div className="progress-track">
                  <div 
                    className="progress-fill" 
                    style={{ 
                      width: `${item.percentage}%`,
                      backgroundColor: item.color,
                      boxShadow: `0 0 10px ${item.color}50`
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Competitors List */}
      <div className="infographic-competitors-section">
        <h5>TOP MARKET LEADERS & PLAYERS</h5>
        <div className="competitors-cards-grid">
          {competitors.slice(0, 3).map((comp, idx) => (
            <div 
              key={idx}
              className={`competitor-node-card ${activeCompetitor === idx ? "focused" : ""}`}
              onMouseEnter={() => setActiveCompetitor(idx)}
              onMouseLeave={() => setActiveCompetitor(null)}
            >
              <div className="competitor-badge-rank">#{idx + 1}</div>
              <div className="competitor-node-name">{comp}</div>
              <div className="competitor-node-meta">MARKET INSIGHTS ACCREDITED</div>
            </div>
          ))}
        </div>
      </div>

      <div className="infographic-bottom-footer">
        <span>🛰️ INTEGRATED REACT DASHBOARD</span>
        <span className="live-badge">LIVE INTERACTIVE</span>
      </div>
    </div>
  );
};

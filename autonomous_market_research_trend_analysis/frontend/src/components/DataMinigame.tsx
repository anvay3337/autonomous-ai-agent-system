import React, { useState, useEffect, useRef } from "react";

interface Packet {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  value: number;
  label: string;
}

interface FloatText {
  id: number;
  x: number;
  y: number;
  text: string;
  opacity: number;
}

interface DataMinigameProps {
  progressLogs: string[];
}

export const DataMinigame: React.FC<DataMinigameProps> = ({ progressLogs }) => {
  const [dataScore, setDataScore] = useState<number>(0);
  const [packets, setPackets] = useState<Packet[]>([]);
  const [floatingTexts, setFloatingTexts] = useState<FloatText[]>([]);
  const consoleEndRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Initialize packets
  useEffect(() => {
    const defaultLabels = ["SEC Report", "Tweet Stream", "Stock Price", "Trend Data", "News Index", "Sentiment"];
    const initialPackets: Packet[] = [];
    for (let i = 0; i < 6; i++) {
      initialPackets.push({
        id: i,
        x: Math.random() * 80 + 10, // Percentages
        y: Math.random() * 70 + 10,
        vx: (Math.random() - 0.5) * 1.5,
        vy: (Math.random() - 0.5) * 1.5,
        size: Math.random() * 20 + 40, // width in px
        value: Math.floor(Math.random() * 20) + 10, // MB reward
        label: defaultLabels[i],
      });
    }
    setPackets(initialPackets);
  }, []);

  // Animate floating packets
  useEffect(() => {
    const interval = setInterval(() => {
      setPackets((prev) =>
        prev.map((p) => {
          let nextX = p.x + p.vx;
          let nextY = p.y + p.vy;

          // Bounce limits inside percentages
          let nextVx = p.vx;
          let nextVy = p.vy;

          if (nextX <= 5 || nextX >= 90) nextVx = -p.vx;
          if (nextY <= 5 || nextY >= 85) nextVy = -p.vy;

          return {
            ...p,
            x: Math.max(2, Math.min(95, nextX)),
            y: Math.max(2, Math.min(90, nextY)),
            vx: nextVx,
            vy: nextVy,
          };
        })
      );

      // Fade out floating texts
      setFloatingTexts((prev) =>
        prev
          .map((ft) => ({ ...ft, y: ft.y - 1.5, opacity: ft.opacity - 0.05 }))
          .filter((ft) => ft.opacity > 0)
      );
    }, 30);

    return () => clearInterval(interval);
  }, []);

  // Auto-scroll progress log
  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [progressLogs]);

  const handlePacketClick = (p: Packet, e: React.MouseEvent<HTMLDivElement>) => {
    // Increment collected score
    setDataScore((prev) => prev + p.value);

    // Get position inside container
    const rect = e.currentTarget.parentElement?.getBoundingClientRect();
    const clickX = rect ? e.clientX - rect.left : p.x;
    const clickY = rect ? e.clientY - rect.top : p.y;

    // Add float text
    setFloatingTexts((prev) => [
      ...prev,
      {
        id: Date.now(),
        x: clickX,
        y: clickY - 20,
        text: `+${p.value}MB Decrypted!`,
        opacity: 1.0,
      },
    ]);

    // Respawn packet
    setPackets((prev) =>
      prev.map((packet) => {
        if (packet.id === p.id) {
          const labels = ["Broker Feed", "Macro Index", "EBITDA Sheet", "Social Metric", "Competitor PR", "Serp Result"];
          return {
            ...packet,
            x: Math.random() * 80 + 10,
            y: Math.random() * 70 + 10,
            vx: (Math.random() - 0.5) * 1.5,
            vy: (Math.random() - 0.5) * 1.5,
            value: Math.floor(Math.random() * 25) + 10,
            label: labels[Math.floor(Math.random() * labels.length)],
          };
        }
        return packet;
      })
    );
  };

  return (
    <div className="minigame-container">
      {/* Top Banner stats */}
      <div className="minigame-header">
        <div className="minigame-stat">
          <span className="stat-label">DECRYPTOR ENGAGED:</span>
          <span className="stat-value neon-cyan">{dataScore} MB</span>
        </div>
        <div className="minigame-tip">
          <span>🎯 Intercept floating data packets to speed up the CrewAI pipeline!</span>
        </div>
      </div>

      {/* Main Game Screen */}
      <div ref={containerRef} className="game-screen">
        {/* Render Packets */}
        {packets.map((p) => (
          <div
            key={p.id}
            onClick={(e) => handlePacketClick(p, e)}
            className="data-packet"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: `${p.size}px`,
              height: `${p.size}px`,
            }}
          >
            <div className="packet-glow"></div>
            <div className="packet-content">
              <span className="packet-value">+{p.value}M</span>
              <span className="packet-label">{p.label}</span>
            </div>
          </div>
        ))}

        {/* Render floating texts */}
        {floatingTexts.map((ft) => (
          <div
            key={ft.id}
            className="float-glitch-text neon-pink"
            style={{
              left: `${ft.x}px`,
              top: `${ft.y}px`,
              opacity: ft.opacity,
            }}
          >
            {ft.text}
          </div>
        ))}
      </div>

      {/* Console Live Progress log */}
      <div className="console-panel">
        <div className="console-header">
          <div className="console-status-indicator"></div>
          <span>LIVE AGENT LOG STREAM</span>
        </div>
        <div className="console-log">
          {progressLogs.map((log, idx) => (
            <div key={idx} className="console-line">
              <span className="console-timestamp">[{new Date().toLocaleTimeString()}]</span>{" "}
              <span className="console-message">{log}</span>
            </div>
          ))}
          {progressLogs.length === 0 && (
            <div className="console-line empty">Awaiting agent connection...</div>
          )}
          <div ref={consoleEndRef} />
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from "react";

interface PlanetPoint {
  lx: number;          // current projected x offset (updated each frame)
  ly: number;          // current projected y offset
  baseColor: string;
  baseAlpha: number;   // stored alpha for brightness modulation
  colorRGB: string;    // "r,g,b" for lighting math
  size: number;
  phase: number;
  speed: number;
  // Spherical coordinates for 3D rotation
  sphR: number;        // radial distance from planet centre
  sphPhi: number;      // azimuthal angle (around Y-axis)
  sphTheta: number;    // polar angle from north pole
  isRing: boolean;     // Saturn ring points skip 3D rotation
}

interface CelestialBody {
  name: string;
  wx: number;
  wy: number;
  radius: number;
  points: PlanetPoint[];
  // Orbital drift
  orbitCX: number;    // orbit centre world x
  orbitCY: number;    // orbit centre world y
  orbitRX: number;    // orbit semi-axis x
  orbitRY: number;    // orbit semi-axis y
  orbitAngle: number; // current orbital phase (radians)
  orbitSpeed: number; // radians/frame
  // Self-rotation (axis spin)
  axisAngle: number;  // current rotation angle around Y-axis
  axisSpeed: number;  // radians/frame
}

interface Star {
  x: number;
  y: number;
  size: number;
  depth: number;        // parallax multiplier (0.1 to 1.0)
  brightness: number;   // base brightness 0-1
  vx: number;
  vy: number;
  ox: number;
  oy: number;
  flickerPhase: number; // independent per-star flicker offset
  flickerSpeed: number; // how fast this star flickers
  isHero: boolean;      // hero/supernova star — gets cross-glow when bright
  hue: number;          // slight color tint (0=white, slight blue or warm)
}

// Constellation static stars — not affected by mouse gravity, exist in world-space
interface ConstellationStar {
  wx: number;          // world x
  wy: number;          // world y
  size: number;
  brightness: number;
  flickerPhase: number;
  flickerSpeed: number;
  hue: number;         // 0=white, 190=blue, 45=warm gold
}

interface Constellation {
  name: string;
  stars: ConstellationStar[];
  edges: [number, number][]; // pairs of star indices to connect with lines
}

// Star dust — tiny drifting particles forming nebula clouds, static to mouse gravity
interface DustParticle {
  wx: number;        // world x
  wy: number;        // world y
  vx: number;        // slow drift velocity x
  vy: number;        // slow drift velocity y
  radius: number;    // glow radius 2-18px
  alpha: number;     // base opacity 0.04-0.22
  color: string;     // rgb string
  pulsePhase: number;
  pulseSpeed: number;
}

export const InteractiveBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // HUD state for rendering coordinate overlays
  const [coordinates, setCoordinates] = useState({ x: 0, y: 0 });
  const [nearestPlanet, setNearestPlanet] = useState<string>("Sun");
  const [hudOpen, setHudOpen] = useState(false);
  
  // Camera state
  const cameraRef = useRef({ x: 0, y: 0, vx: 0, vy: 0 }); // World position of camera center
  const targetCamRef = useRef({ x: 0, y: 0 });
  
  // Dragging state
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const mouseRef = useRef({ x: 0, y: 0 });

  // References for entities
  const bodiesRef = useRef<CelestialBody[]>([]);
  const starsRef = useRef<Star[]>([]);
  const constellationsRef = useRef<Constellation[]>([]);
  const dustRef = useRef<DustParticle[]>([]);

  // Zoom state: smooth interpolation between target and actual zoom
  const zoomRef = useRef(1.0);
  const targetZoomRef = useRef(1.0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Center camera on Sun initially
    cameraRef.current.x = 0;
    cameraRef.current.y = 0;
    targetCamRef.current.x = 0;
    targetCamRef.current.y = 0;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    // Helper: generate a 3D spherical point cloud for a celestial body
    const generatePointCloud = (
      radius: number,
      numPoints: number,
      type: "sun" | "earth" | "mars" | "moon" | "jupiter" | "saturn" | "mercury" | "venus" | "uranus" | "neptune"
    ): PlanetPoint[] => {
      const points: PlanetPoint[] = [];

      for (let i = 0; i < numPoints; i++) {
        // Uniform spherical distribution
        const sphPhi   = Math.random() * Math.PI * 2;
        const cosT     = 1 - 2 * Math.random();
        const sphTheta = Math.acos(Math.max(-1, Math.min(1, cosT)));
        const sphR     = Math.pow(Math.random(), 0.65) * radius; // slightly clustered toward core but solid

        // 3-D position at axisAngle = 0
        const lx = sphR * Math.sin(sphTheta) * Math.cos(sphPhi);
        const ly = sphR * cosT;

        // Determine colour based on position-on-sphere
        const yRatio = (ly + radius) / (radius * 2); // 0=south, 1=north
        const baseAlpha = Math.random() * 0.4 + 0.55;
        let colorRGB = "255,255,255";

        if (type === "sun") {
          const rand = Math.random();
          colorRGB = rand > 0.6 ? "253,224,71" : rand > 0.25 ? "249,115,22" : "254,240,138";
        } else if (type === "earth") {
          // Continents on Earth! Simple mapping based on phi and theta coordinates.
          const noiseVal = Math.sin(sphPhi * 2.5) * Math.cos(sphTheta * 2) + Math.sin(sphPhi * 1.5) * 0.4;
          const isLand = noiseVal > -0.15 && sphTheta > 0.4 && sphTheta < 2.7;
          colorRGB = isLand ? "34,197,94" : "14,165,233"; // Green land, Blue ocean
        } else if (type === "mars") {
          // Mars dark regions & polar ice caps
          const isPolar = sphTheta < 0.35 || sphTheta > 2.8;
          let isDarkRegion = false;
          if (!isPolar) {
            const marsNoise = Math.sin(sphPhi * 2.5) * Math.cos(sphTheta * 1.8) + Math.cos(sphPhi * 1.2) * 0.4;
            if (marsNoise > 0.2) {
              isDarkRegion = true;
            }
          }
          if (isPolar) {
            colorRGB = "255,255,255"; // Polar ice cap
          } else if (isDarkRegion) {
            colorRGB = "154,52,18"; // Dark rust/brown
          } else {
            colorRGB = "239,68,68"; // Mars red
          }
        } else if (type === "moon") {
          // Moon craters
          const craters = [
            { phi: 1.0, theta: 1.2, r: 0.25 },
            { phi: 2.5, theta: 1.8, r: 0.3 },
            { phi: 4.0, theta: 0.9, r: 0.2 },
            { phi: 5.2, theta: 2.2, r: 0.35 },
            { phi: 0.5, theta: 2.0, r: 0.15 },
          ];
          let isCrater = false;
          for (const c of craters) {
            const d = Math.acos(
              Math.sin(sphTheta) * Math.sin(c.theta) * Math.cos(sphPhi - c.phi) +
              Math.cos(sphTheta) * Math.cos(c.theta)
            );
            if (d < c.r) {
              isCrater = true;
              break;
            }
          }
          colorRGB = isCrater ? "160,174,192" : "226,232,240"; // Dark craters, light gray surface
        } else if (type === "jupiter") {
          // Jupiter stripes and Great Red Spot
          const grsPhi = 3.8;
          const grsTheta = 2.0;
          const dPhi = Math.min(Math.abs(sphPhi - grsPhi), 2 * Math.PI - Math.abs(sphPhi - grsPhi));
          const dTheta = sphTheta - grsTheta;
          const inGRS = (dPhi / 0.35) ** 2 + (dTheta / 0.18) ** 2 < 1.0;

          if (inGRS) {
            colorRGB = "220,38,38"; // Great Red Spot!
          } else {
            colorRGB = yRatio > 0.75 || yRatio < 0.25 ? "249,115,22"
                     : yRatio > 0.45 && yRatio < 0.55  ? "217,119,6"
                     : "254,243,199";
          }
        } else if (type === "saturn") {
          // Saturn stripes
          colorRGB = yRatio > 0.65 || yRatio < 0.35 ? "251,191,36"
                   : yRatio > 0.48 && yRatio < 0.52 ? "217,119,6"
                   : "253,230,138";
        } else if (type === "mercury") {
          // Mercury craters
          const mCraters = [
            { phi: 0.8, theta: 1.0, r: 0.3 },
            { phi: 2.2, theta: 2.0, r: 0.25 },
            { phi: 3.5, theta: 1.5, r: 0.35 },
            { phi: 4.8, theta: 2.5, r: 0.2 },
          ];
          let isMCrater = false;
          for (const c of mCraters) {
            const d = Math.acos(
              Math.sin(sphTheta) * Math.sin(c.theta) * Math.cos(sphPhi - c.phi) +
              Math.cos(sphTheta) * Math.cos(c.theta)
            );
            if (d < c.r) {
              isMCrater = true;
              break;
            }
          }
          colorRGB = isMCrater ? "100,116,139" : "148,163,184";
        } else if (type === "venus") {
          // Venus wavy clouds
          const wave = Math.sin(sphPhi * 2 + sphTheta * 3) * 0.15;
          const vRatio = yRatio + wave;
          colorRGB = vRatio > 0.6 || vRatio < 0.4 ? "254,215,170" : "245,158,11";
        } else if (type === "uranus") {
          // Uranus: pale ice blue clouds with light vertical bands (98 degrees tilted axis)
          const tiltRatio = (lx + radius) / (radius * 2);
          colorRGB = tiltRatio > 0.65 || tiltRatio < 0.35 ? "186,230,253" : "125,211,252";
        } else if (type === "neptune") {
          // Neptune: deep royal blue clouds with dark storms
          const wave = Math.sin(sphPhi * 3 + sphTheta * 2) * 0.12;
          const nRatio = yRatio + wave;
          colorRGB = nRatio > 0.55 || nRatio < 0.45 ? "59,130,246" : "29,78,216";
        }

        points.push({
          lx, ly,
          baseColor: `rgba(${colorRGB},${baseAlpha.toFixed(2)})`,
          baseAlpha,
          colorRGB,
          size: Math.random() * 1.5 + 1.0,
          phase: Math.random() * Math.PI * 2,
          speed: Math.random() * 0.018 + 0.006,
          sphR, sphPhi, sphTheta,
          isRing: false,
        });
      }

      // Saturn ring points (flat, always visible)
      if (type === "saturn") {
        const ringCount = Math.floor(radius * 12);
        for (let i = 0; i < ringCount; i++) {
          const angle = Math.random() * Math.PI * 2;
          const rw    = Math.random() * 45 + 30;
          const dist  = radius + rw;
          const lx    = Math.cos(angle) * dist;
          const ly    = Math.sin(angle) * dist * 0.32; // tilted perspective
          const a     = Math.random() * 0.35 + 0.3;
          points.push({
            lx, ly,
            baseColor: `rgba(251,191,36,${a.toFixed(2)})`,
            baseAlpha: a,
            colorRGB: "251,191,36",
            size: Math.random() * 1.2 + 0.7,
            phase: Math.random() * Math.PI * 2,
            speed: Math.random() * 0.008 + 0.003,
            sphR: dist, sphPhi: angle, sphTheta: Math.PI / 2,
            isRing: true,
          });
        }
      }

      return points;
    };

    // Initialize stars at various depths for parallax scrolling
    const initStars = () => {
      const stars: Star[] = [];

      // ---- Regular background stars ----
      const regularCount = 1400;
      for (let i = 0; i < regularCount; i++) {
        const x = (Math.random() - 0.5) * 5500;
        const y = (Math.random() - 0.5) * 5500;
        stars.push({
          x, y,
          size: Math.random() * 2.0 + 1.2,          // ↑ was 1.4+0.5
          depth: Math.random() * 0.8 + 0.12,
          brightness: Math.random() * 0.55 + 0.25,
          vx: 0, vy: 0,
          ox: x, oy: y,
          flickerPhase: Math.random() * Math.PI * 2,
          flickerSpeed: Math.random() * 0.025 + 0.006,
          isHero: false,
          hue: Math.random() < 0.15 ? 210 : (Math.random() < 0.08 ? 30 : 0),
        });
      }

      // ---- Hero/supernova stars: large, dramatic flicker ----
      const heroCount = 80;
      for (let i = 0; i < heroCount; i++) {
        const x = (Math.random() - 0.5) * 5500;
        const y = (Math.random() - 0.5) * 5500;
        stars.push({
          x, y,
          size: Math.random() * 1.3 + 1.2,   // kept SMALL — realistic pinpoint (1.2–2.5px)
          depth: Math.random() * 0.6 + 0.3,
          brightness: Math.random() * 0.25 + 0.55,
          vx: 0, vy: 0,
          ox: x, oy: y,
          flickerPhase: Math.random() * Math.PI * 2,
          flickerSpeed: Math.random() * 0.035 + 0.007,
          isHero: true,
          hue: Math.random() < 0.4 ? 190 : (Math.random() < 0.25 ? 45 : 0),
        });
      }

      starsRef.current = stars;
    };

    // Helper: build a ConstellationStar at world offset from an anchor
    const cStar = (
      anchorX: number, anchorY: number,
      dx: number, dy: number,
      size = 3.5, brightness = 0.85,
      hue = 190,
    ): ConstellationStar => ({
      wx: anchorX + dx, wy: anchorY + dy,
      size, brightness,
      flickerPhase: Math.random() * Math.PI * 2,
      flickerSpeed: Math.random() * 0.012 + 0.004,
      hue,
    });

    // Initialize constellations — static stars in defined world positions
    const initConstellations = () => {
      const cs: Constellation[] = [];

      // ── ORION (near the Sun, upper right quadrant) ──
      const ox = 600, oy = -800;
      cs.push({
        name: "Orion",
        stars: [
          cStar(ox, oy,   0,    0,   4.5, 0.95, 190),  // 0 Betelgeuse (shoulder)
          cStar(ox, oy, 160,   30,   3.8, 0.85,   0),  // 1 Bellatrix
          cStar(ox, oy,  60,  180,   3.2, 0.80,   0),  // 2 Belt-L
          cStar(ox, oy, 120,  180,   3.2, 0.80,   0),  // 3 Belt-M (Alnilam)
          cStar(ox, oy, 180,  180,   3.2, 0.80,   0),  // 4 Belt-R
          cStar(ox, oy,  30,  330,   3.5, 0.82, 190),  // 5 Rigel (foot)
          cStar(ox, oy, 200,  320,   3.2, 0.78,   0),  // 6 Saiph
          cStar(ox, oy,  80,   -60, 3.0, 0.75,   0),  // 7 Head top
        ],
        edges: [[0,1],[0,2],[1,4],[2,3],[3,4],[2,5],[4,6],[0,7],[1,7]],
      });

      // ── BIG DIPPER (upper left, far from sun) ──
      const bdx = -2200, bdy = -900;
      cs.push({
        name: "Big Dipper",
        stars: [
          cStar(bdx, bdy,   0,   0, 4.0, 0.90, 190),  // 0 Dubhe (bowl)
          cStar(bdx, bdy, 140,  30, 3.5, 0.82,   0),  // 1 Merak
          cStar(bdx, bdy, 160, 180, 3.3, 0.78,   0),  // 2 Phecda
          cStar(bdx, bdy,  20, 200, 3.3, 0.78,   0),  // 3 Megrez
          cStar(bdx, bdy, -80, 350, 3.5, 0.82,  45),  // 4 Alioth (handle)
          cStar(bdx, bdy,-180, 480, 3.2, 0.78,   0),  // 5 Mizar
          cStar(bdx, bdy,-300, 560, 3.8, 0.85, 190),  // 6 Alkaid
        ],
        edges: [[0,1],[1,2],[2,3],[3,0],[3,4],[4,5],[5,6]],
      });

      // ── CASSIOPEIA (top right, far corner) ──
      const casx = 2000, casy = -2400;
      cs.push({
        name: "Cassiopeia",
        stars: [
          cStar(casx, casy,   0,   0, 4.2, 0.92, 190),  // 0 Segin
          cStar(casx, casy, 130,  80, 3.8, 0.85,   0),  // 1 Ruchbah
          cStar(casx, casy, 260,  30, 4.5, 0.95,  45),  // 2 Gamma (brightest)
          cStar(casx, casy, 390,  90, 3.8, 0.85,   0),  // 3 Schedar
          cStar(casx, casy, 520,  20, 4.0, 0.88, 190),  // 4 Caph
        ],
        edges: [[0,1],[1,2],[2,3],[3,4]],
      });

      // ── LEO (left mid space) ──
      const lx = -1800, ly = 600;
      cs.push({
        name: "Leo",
        stars: [
          cStar(lx, ly,   0,   0, 4.8, 0.95,  45),  // 0 Regulus (alpha)
          cStar(lx, ly, -70, -100, 3.5, 0.80,   0), // 1 Eta
          cStar(lx, ly, -80, -220, 3.8, 0.85, 190), // 2 Gamma (sickle top)
          cStar(lx, ly,  40, -280, 3.3, 0.78,   0), // 3 Zeta
          cStar(lx, ly, 150, -220, 3.3, 0.78,   0), // 4 Lambda
          cStar(lx, ly, 180, -80, 3.5, 0.82,   0),  // 5 Epsilon
          cStar(lx, ly, 300,  60, 4.0, 0.88, 190),  // 6 Denebola (tail)
        ],
        edges: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[0,6]],
      });

      // ── SCORPIUS (bottom right region) ──
      const scx = 2200, scy = 1600;
      cs.push({
        name: "Scorpius",
        stars: [
          cStar(scx, scy,   0,   0, 4.8, 0.95,  45),  // 0 Antares (red supergiant)
          cStar(scx, scy, -80,  -80, 3.3, 0.78,   0), // 1
          cStar(scx, scy, -120,-180, 3.3, 0.78,   0), // 2
          cStar(scx, scy,  80,  -90, 3.5, 0.80,   0), // 3
          cStar(scx, scy,  60,  100, 3.3, 0.78, 190), // 4
          cStar(scx, scy,  20,  220, 3.3, 0.78,   0), // 5 tail start
          cStar(scx, scy, -60,  330, 3.5, 0.82,   0), // 6
          cStar(scx, scy, -20,  440, 3.8, 0.88, 190), // 7 sting
        ],
        edges: [[1,0],[2,1],[0,3],[0,4],[4,5],[5,6],[6,7]],
      });

      // ── CYGNUS / NORTHERN CROSS (upper region) ──
      const cgx = -400, cgy = -2000;
      cs.push({
        name: "Cygnus",
        stars: [
          cStar(cgx, cgy,   0,   0, 4.5, 0.93,  45),  // 0 Deneb (top)
          cStar(cgx, cgy,   0, 180, 3.8, 0.85,   0),  // 1 Sadr (centre)
          cStar(cgx, cgy, -160,180, 3.5, 0.80,   0),  // 2 Gienah (left)
          cStar(cgx, cgy,  160,180, 3.5, 0.80,   0),  // 3 Delta (right)
          cStar(cgx, cgy,   0, 360, 4.0, 0.88, 190),  // 4 Albireo (foot)
        ],
        edges: [[0,1],[1,4],[2,3]],  // vertical beam + crossbar
      });

      // ── LYRA (small, near Cygnus) ──
      const lyx = -200, lyy = -1700;
      cs.push({
        name: "Lyra",
        stars: [
          cStar(lyx, lyy,   0,   0, 5.0, 0.98, 190),  // 0 Vega (blazing blue)
          cStar(lyx, lyy,  90,  90, 3.2, 0.75,   0),  // 1
          cStar(lyx, lyy, -90,  90, 3.2, 0.75,   0),  // 2
          cStar(lyx, lyy,  80, 170, 3.2, 0.75,   0),  // 3
          cStar(lyx, lyy, -80, 170, 3.2, 0.75,   0),  // 4
        ],
        edges: [[0,1],[0,2],[1,3],[2,4],[3,4]],
      });

      // ── PLEIADES CLUSTER (dense star cluster, bottom left) ──
      const plx = -2800, ply = 1800;
      const pleiades: ConstellationStar[] = [];
      const pleiadesPositions = [
        [0, 0], [60, -40], [110, 20], [70, 90], [10, 120],
        [-50, 70], [-100, 10], [30, -90], [150, -30],
      ];
      pleiadesPositions.forEach(([dx, dy], i) =>
        pleiades.push(cStar(plx, ply, dx, dy,
          i === 0 ? 4.5 : 3.0 + Math.random(),
          i < 2 ? 0.90 : 0.75,
          190
        ))
      );
      cs.push({
        name: "Pleiades",
        stars: pleiades,
        edges: [[0,1],[0,5],[1,2],[2,3],[3,4],[4,5],[5,6],[0,7],[1,8]], // loose web
      });

      constellationsRef.current = cs;
    };

    // Initialize point cloud celestial bodies with orbital + axis-spin parameters
    const initBodies = () => {
      // Helper: build a body definition
      const body = (
        name: string, wx: number, wy: number, radius: number,
        type: Parameters<typeof generatePointCloud>[2],
        numPoints: number,
        orbitRX: number, orbitRY: number, orbitSpeed: number,
        axisSpeed: number,
        startAngle = Math.random() * Math.PI * 2,
      ): CelestialBody => ({
        name, wx, wy, radius,
        points: generatePointCloud(radius, numPoints, type),
        orbitCX: wx, orbitCY: wy,
        orbitRX, orbitRY,
        orbitAngle: startAngle,
        orbitSpeed,
        axisAngle: 0,
        axisSpeed,
      });

      const sun    = body("Sun",     0,     0,    105, "sun",     4000,   0,    0,     0,        0.0008);
      const merc   = body("Mercury", 340,  -200,   22, "mercury", 1500,  55,   35,    0.0022,   0.004);
      const venus  = body("Venus",  -550,   380,   36, "venus",   1800,  70,   45,    0.0015,   0.003);
      const earth  = body("Earth",  880,    620,   56, "earth",   2500,  90,   55,    0.0010,   0.003);
      const mars   = body("Mars",  -1300,  -900,   42, "mars",    2000,  80,   50,    0.0007,   0.0035);
      const jup    = body("Jupiter",1850, -1350,  100, "jupiter", 4000, 110,  70,    0.0004,   0.005);
      const sat    = body("Saturn",-2300,  1700,   80, "saturn",  3000,  95,  60,    0.0003,   0.004);
      const uranus = body("Uranus",  2800,  1900,   48, "uranus",  2500,  90,  55,    0.0002,   0.0035);
      const neptune= body("Neptune",-3300, -2300,   45, "neptune", 2500,  85,  50,    0.0001,   0.003);

      // Moon orbits around Earth — tracked separately each frame
      const moon: CelestialBody = {
        name: "Moon", wx: 980, wy: 550, radius: 14,
        points: generatePointCloud(14, 1200, "moon"),
        orbitCX: 0, orbitCY: 0, // updated dynamically each frame from Earth
        orbitRX: 160, orbitRY: 90,
        orbitAngle: 0, orbitSpeed: 0.003,
        axisAngle: 0, axisSpeed: 0.004,
      };

      bodiesRef.current = [sun, merc, venus, earth, moon, mars, jup, sat, uranus, neptune];
    };

    initStars();
    initConstellations();

    // Initialize star dust nebula particles
    const initDust = () => {
      const particles: DustParticle[] = [];

      // 12 nebula cloud clusters spread across world-space
      const clouds: { cx: number; cy: number; spread: number; count: number; r: string; g: string; b: string }[] = [
        // Cyan nebula near Sun
        { cx:  400,  cy:  300, spread: 700, count: 200, r:"0",   g:"245", b:"255" },
        // Violet cloud upper-left
        { cx: -1200, cy: -600, spread: 800, count: 220, r:"147", g:"51",  b:"234" },
        // Gold cloud mid-right
        { cx:  1800, cy:  400, spread: 650, count: 180, r:"251", g:"191", b:"36"  },
        // Rose/pink bottom region
        { cx:  900,  cy:  1400, spread: 750, count: 190, r:"236", g:"72",  b:"153" },
        // Teal upper-right
        { cx:  2400, cy: -1200, spread: 900, count: 210, r:"20",  g:"184", b:"166" },
        // Deep violet lower-left
        { cx: -2000, cy:  1200, spread: 850, count: 200, r:"109", g:"40",  b:"217" },
        // Warm amber near Jupiter
        { cx:  2600, cy: -1600, spread: 700, count: 170, r:"245", g:"158", b:"11"  },
        // Ice blue near Saturn
        { cx: -3200, cy:  2200, spread: 900, count: 180, r:"96",  g:"165", b:"250" },
        // Soft white/silver cloud center-top
        { cx:   200, cy: -1800, spread: 800, count: 160, r:"226", g:"232", b:"240" },
        // Crimson far bottom-right
        { cx:  3000, cy:  2800, spread: 750, count: 160, r:"239", g:"68",  b:"68"  },
        // Lime-green sparse cloud
        { cx: -3500, cy:  -800, spread: 700, count: 140, r:"74",  g:"222", b:"128" },
        // Deep teal sparse far top
        { cx: -500,  cy: -3000, spread: 900, count: 150, r:"6",   g:"182", b:"212" },
      ];

      clouds.forEach((cloud) => {
        for (let i = 0; i < cloud.count; i++) {
          // Gaussian-ish distribution: two randoms averaged = cluster center bias
          const angle = Math.random() * Math.PI * 2;
          const dist  = (Math.random() + Math.random()) / 2 * cloud.spread;
          const wx = cloud.cx + Math.cos(angle) * dist;
          const wy = cloud.cy + Math.sin(angle) * dist;

          // Very slow random drift
          const driftAngle = Math.random() * Math.PI * 2;
          const driftSpeed = Math.random() * 0.08 + 0.01;

          particles.push({
            wx, wy,
            vx: Math.cos(driftAngle) * driftSpeed,
            vy: Math.sin(driftAngle) * driftSpeed,
            radius: Math.random() * 14 + 4,
            alpha: Math.random() * 0.14 + 0.04,
            color: `${cloud.r},${cloud.g},${cloud.b}`,
            pulsePhase: Math.random() * Math.PI * 2,
            pulseSpeed: Math.random() * 0.008 + 0.002,
          });
        }
      });

      dustRef.current = particles;
    };

    initDust();
    initBodies();

    // Mouse Panning & Glide physics
    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      // Exclude interactive elements and content cards to allow normal inputs and text selections
      if (
        target.closest("button") ||
        target.closest("select") ||
        target.closest("input") ||
        target.closest("textarea") ||
        target.closest(".sidebar") ||
        target.closest(".idle-welcome-card") ||
        target.closest(".report-card") ||
        target.closest(".error-card") ||
        target.closest(".minigame-container")
      ) {
        return;
      }
      
      e.preventDefault(); // Prevents browser text-selection drag state
      isDraggingRef.current = true;
      dragStartRef.current = { x: e.clientX, y: e.clientY };
      document.body.style.cursor = "grabbing";
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;

      if (!isDraggingRef.current) return;

      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      
      // Accelerate velocity based on drag
      cameraRef.current.vx = -dx * 0.4;
      cameraRef.current.vy = -dy * 0.4;
      
      targetCamRef.current.x += -dx * 0.95;
      targetCamRef.current.y += -dy * 0.95;

      dragStartRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
      document.body.style.cursor = "auto";
    };

    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("mouseleave", handleMouseUp);

    // ── Scroll Zoom (Dynamic based on scroll speed for high responsiveness) ──
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Trackpad sends small scroll deltas, mouse scroll sends larger ones (~100).
      // Scale intensity based on the delta size to ensure trackpad is smooth and mouse is fast.
      const intensity = Math.min(Math.abs(e.deltaY) * 0.003, 0.22);
      const factor = e.deltaY > 0 ? (1 - intensity) : (1 + intensity * 1.35);
      targetZoomRef.current = Math.max(0.15, Math.min(8.0, targetZoomRef.current * factor));
    };
    window.addEventListener("wheel", handleWheel, { passive: false });

    // ── Keyboard Zoom Shortcuts ──
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore shortcut if typing in input/textarea
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") {
        return;
      }
      if (e.key === "=" || e.key === "+") {
        e.preventDefault();
        targetZoomRef.current = Math.min(8.0, targetZoomRef.current * 1.3);
      } else if (e.key === "-") {
        e.preventDefault();
        targetZoomRef.current = Math.max(0.15, targetZoomRef.current * 0.75);
      } else if (e.key === "0") {
        e.preventDefault();
        targetZoomRef.current = 1.0;
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    // Animation loop
    let animationId: number;
    let tick = 0;

    const animate = () => {
      tick++;

      // ── Smooth snappy zoom interpolation ──
      zoomRef.current += (targetZoomRef.current - zoomRef.current) * 0.18; // snap faster for responsiveness
      const Z = zoomRef.current;

      // ── Deep space gradient background (purple/blue tones, always fills canvas) ──
      const bgGrad = ctx.createRadialGradient(
        canvas.width * 0.68, canvas.height * 0.35, 0,
        canvas.width * 0.5,  canvas.height * 0.5,  canvas.width * 0.95,
      );
      bgGrad.addColorStop(0,    '#1a0835'); // deep violet core
      bgGrad.addColorStop(0.22, '#120728'); // purple
      bgGrad.addColorStop(0.55, '#080520'); // dark indigo
      bgGrad.addColorStop(1,    '#020308'); // near black
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Milky-way galaxy blob (fixed, no parallax)
      const galX = canvas.width * 0.68, galY = canvas.height * 0.38;
      const g1 = ctx.createRadialGradient(galX, galY, 0, galX, galY, canvas.width * 0.52);
      g1.addColorStop(0,    'rgba(200, 130, 255, 0.22)');
      g1.addColorStop(0.28, 'rgba(120,  70, 220, 0.14)');
      g1.addColorStop(0.6,  'rgba( 50,  30, 140, 0.07)');
      g1.addColorStop(1,    'rgba(  0,   0,   0, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Blue diffuse glow left side
      const g2 = ctx.createRadialGradient(
        canvas.width * 0.18, canvas.height * 0.62, 0,
        canvas.width * 0.18, canvas.height * 0.62, canvas.width * 0.42,
      );
      g2.addColorStop(0,   'rgba(40, 80, 200, 0.18)');
      g2.addColorStop(0.5, 'rgba(20, 45, 130, 0.09)');
      g2.addColorStop(1,   'rgba( 0,  0,   0, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Apply camera glide damping
      cameraRef.current.vx *= 0.88;
      cameraRef.current.vy *= 0.88;
      cameraRef.current.x += cameraRef.current.vx;
      cameraRef.current.y += cameraRef.current.vy;

      // Soft interpolation to target camera
      cameraRef.current.x += (targetCamRef.current.x - cameraRef.current.x) * 0.15;
      cameraRef.current.y += (targetCamRef.current.y - cameraRef.current.y) * 0.15;

      // Set coordinates for HUD display
      setCoordinates({
        x: Math.round(cameraRef.current.x),
        y: Math.round(cameraRef.current.y),
      });

      // View Center offsets
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      // Draw background space coordinates overlay grid
      ctx.strokeStyle = "rgba(0, 245, 255, 0.015)";
      ctx.lineWidth = 1;
      const gridSize = 120;
      const startX = Math.floor((-cameraRef.current.x - cx) / gridSize) * gridSize;
      const startY = Math.floor((-cameraRef.current.y - cy) / gridSize) * gridSize;
      
      for (let x = startX; x < startX + canvas.width + gridSize * 2; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x + (-cameraRef.current.x % gridSize), 0);
        ctx.lineTo(x + (-cameraRef.current.x % gridSize), canvas.height);
        ctx.stroke();
      }
      for (let y = startY; y < startY + canvas.height + gridSize * 2; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y + (-cameraRef.current.y % gridSize));
        ctx.lineTo(canvas.width, y + (-cameraRef.current.y % gridSize));
        ctx.stroke();
      }

      // ── Draw star dust nebula clouds (deepest layer, depth 0.04) ──
      const DUST_DEPTH = 0.04;
      dustRef.current.forEach((p) => {
        // Drift the particle slowly through space
        p.wx += p.vx;
        p.wy += p.vy;
        p.pulsePhase += p.pulseSpeed;

        const rx = p.wx - cameraRef.current.x * DUST_DEPTH + cx;
        const ry = p.wy - cameraRef.current.y * DUST_DEPTH + cy;

        // Soft toroidal wrap — keep dust in world bounds
        const DUST_WORLD = 6000;
        if (p.wx >  DUST_WORLD) p.wx -= DUST_WORLD * 2;
        if (p.wx < -DUST_WORLD) p.wx += DUST_WORLD * 2;
        if (p.wy >  DUST_WORLD) p.wy -= DUST_WORLD * 2;
        if (p.wy < -DUST_WORLD) p.wy += DUST_WORLD * 2;

        // Skip if far off screen
        if (rx < -p.radius * 2 || rx > canvas.width  + p.radius * 2) return;
        if (ry < -p.radius * 2 || ry > canvas.height + p.radius * 2) return;

        // Pulsing alpha
        const pulse = Math.sin(p.pulsePhase) * 0.4 + 0.6; // 0.2 – 1.0
        const finalAlpha = p.alpha * pulse;

        // Soft radial gradient blob
        const grad = ctx.createRadialGradient(rx, ry, 0, rx, ry, p.radius);
        grad.addColorStop(0,   `rgba(${p.color}, ${finalAlpha})`);
        grad.addColorStop(0.5, `rgba(${p.color}, ${finalAlpha * 0.45})`);
        grad.addColorStop(1,   `rgba(${p.color}, 0)`);

        ctx.beginPath();
        ctx.arc(rx, ry, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      });

      // ── Draw constellations FIRST (below all other layers) ──
      // Depth = 0.08 (very shallow parallax — they scroll slightly but feel distant/fixed)
      const CON_DEPTH = 0.08;
      constellationsRef.current.forEach((con) => {
        const spos = con.stars.map((s) => ({
          rx: (s.wx - cameraRef.current.x * CON_DEPTH) * Z + cx,
          ry: (s.wy - cameraRef.current.y * CON_DEPTH) * Z + cy,
          s,
        }));

        // Draw connection lines first
        con.edges.forEach(([ai, bi]) => {
          const a = spos[ai], b = spos[bi];
          if (!a || !b) return;
          const lineGrad = ctx.createLinearGradient(a.rx, a.ry, b.rx, b.ry);
          lineGrad.addColorStop(0, "rgba(140, 200, 255, 0.18)");
          lineGrad.addColorStop(1, "rgba(140, 200, 255, 0.10)");
          ctx.beginPath();
          ctx.moveTo(a.rx, a.ry);
          ctx.lineTo(b.rx, b.ry);
          ctx.strokeStyle = lineGrad;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        });

        // Draw each constellation star
        spos.forEach(({ rx, ry, s }) => {
          s.flickerPhase += s.flickerSpeed;
          const breathe = Math.sin(s.flickerPhase * 0.35) * 0.15;
          const flutter = Math.sin(s.flickerPhase * 2.0 + 0.8) * 0.08;
          const burst   = Math.max(0, Math.sin(s.flickerPhase * 0.6 + 1.5)) ** 6;
          const tw = Math.min(1.0, s.brightness + breathe + flutter + burst * 0.9);

          const hsl =
            s.hue === 190 ? "180,220,255" :
            s.hue ===  45 ? "255,235,160" :
                            "255,255,255";

          // Outer glow — scale with zoom
          const glowR = s.size * Z * (2.5 + tw * 3.5);
          const halo = ctx.createRadialGradient(rx, ry, 0, rx, ry, glowR);
          halo.addColorStop(0,   `rgba(${hsl}, ${tw * 0.85})`);
          halo.addColorStop(0.4, `rgba(${hsl}, ${tw * 0.28})`);
          halo.addColorStop(1,   "rgba(0,0,0,0)");
          ctx.beginPath();
          ctx.arc(rx, ry, glowR, 0, Math.PI * 2);
          ctx.fillStyle = halo;
          ctx.fill();

          // Core point — scale with zoom
          ctx.beginPath();
          ctx.arc(rx, ry, s.size * Z, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${hsl}, ${tw})`;
          ctx.fill();

          // Cross spikes at peak — short, barely extends past the glow
          if (tw > 0.90) {
            const spikeLen = s.size * (2.0 + (tw - 0.90) * 10);
            const sa = Math.min((tw - 0.90) * 7.0, 0.65);
            ctx.save();
            ctx.globalAlpha = sa;
            ctx.strokeStyle = `rgba(${hsl}, 1)`;
            ctx.lineWidth = Math.max(0.4, s.size * 0.28);
            ctx.beginPath();
            ctx.moveTo(rx - spikeLen, ry); ctx.lineTo(rx + spikeLen, ry);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(rx, ry - spikeLen); ctx.lineTo(rx, ry + spikeLen);
            ctx.stroke();
            ctx.restore();
          }
        });
      });

      // Draw dynamic stars (with parallax scrolling, shooting star gravity, and dramatic flicker!)
      const mouse = mouseRef.current;
      starsRef.current.forEach((star) => {
        // Translate base positions to screen coordinates
        const sx = star.x - cameraRef.current.x * star.depth + cx;
        const sy = star.y - cameraRef.current.y * star.depth + cy;

        // Mouse gravity pull (stars are attracted and pulled towards the mouse cursor)
        const dx = mouse.x - sx;
        const dy = mouse.y - sy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const gravityRadius = 300;

        if (dist < gravityRadius && dist > 10) {
          const force = (gravityRadius - dist) / gravityRadius;
          const pull = force * 0.6 * star.depth;
          star.vx += (dx / dist) * pull;
          star.vy += (dy / dist) * pull;
        }

        // Return-to-base spring force
        const homeDx = star.ox - star.x;
        const homeDy = star.oy - star.y;
        star.vx += homeDx * 0.0035;
        star.vy += homeDy * 0.0035;

        // Apply friction damping
        star.vx *= 0.90;
        star.vy *= 0.90;

        star.x += star.vx;
        star.y += star.vy;

        // Advance flicker phase
        star.flickerPhase += star.flickerSpeed;

        // Recompute screen position (apply zoom)
        const rx = (star.x - cameraRef.current.x * star.depth) * Z + cx;
        const ry = (star.y - cameraRef.current.y * star.depth) * Z + cy;

        // Wrap stars around screen boundary
        const padding = 180;
        if (rx < -padding) { star.x += 5500; star.ox += 5500; }
        if (rx > canvas.width + padding) { star.x -= 5500; star.ox -= 5500; }
        if (ry < -padding) { star.y += 5500; star.oy += 5500; }
        if (ry > canvas.height + padding) { star.y -= 5500; star.oy -= 5500; }

        // === Flicker brightness calculation ===
        // Layer 1: slow breathe | Layer 2: fast flutter | Layer 3: rare supernova burst
        const breathe = Math.sin(star.flickerPhase * 0.38) * 0.14;
        const flutter = Math.sin(star.flickerPhase * 2.5 + 1.1) * 0.09;
        // Burst is ** 12 now — extremely rare, very sharp peak (real stars don't glow often)
        const burst   = Math.max(0, Math.sin(star.flickerPhase * 0.65 + 2.0)) ** 12;
        const tw = Math.min(1.0, star.brightness + breathe + flutter + burst * (star.isHero ? 0.8 : 0.3));

        // Render with shooting star trail if moving quickly (mouse gravity effect)
        const speed = Math.sqrt(star.vx * star.vx + star.vy * star.vy);
        if (speed > 0.9) {
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - star.vx * 4.5, ry - star.vy * 4.5);
          const grad = ctx.createLinearGradient(rx, ry, rx - star.vx * 4.5, ry - star.vy * 4.5);
          grad.addColorStop(0, `rgba(255, 255, 255, ${tw})`);
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx.strokeStyle = grad;
          ctx.lineWidth = star.size * (1 + speed * 0.15);
          ctx.stroke();
        } else if (star.isHero && tw > 0.52) {
          // === HERO STAR: realistic astrophotography style ===
          const hsl = star.hue === 0 ? "255,255,255" : (star.hue === 210 ? "195,225,255" : "255,235,160");

          // Layer 1: outer soft bloom — scale radii with Z
          const bloomR = star.size * Z * (2.0 + tw * 3.5);
          const bloom = ctx.createRadialGradient(rx, ry, 0, rx, ry, bloomR);
          bloom.addColorStop(0,    `rgba(${hsl}, ${(tw * 0.55).toFixed(3)})`);
          bloom.addColorStop(0.35, `rgba(${hsl}, ${(tw * 0.12).toFixed(3)})`);
          bloom.addColorStop(1,    "rgba(0,0,0,0)");
          ctx.beginPath();
          ctx.arc(rx, ry, bloomR, 0, Math.PI * 2);
          ctx.fillStyle = bloom;
          ctx.fill();

          // Layer 2: hot inner corona — scale with Z
          const coreR = star.size * Z * (0.8 + tw * 0.6);
          const corona = ctx.createRadialGradient(rx, ry, 0, rx, ry, coreR);
          corona.addColorStop(0,   `rgba(255,255,255, ${tw.toFixed(3)})`);
          corona.addColorStop(0.5, `rgba(${hsl}, ${(tw * 0.7).toFixed(3)})`);
          corona.addColorStop(1,   "rgba(0,0,0,0)");
          ctx.beginPath();
          ctx.arc(rx, ry, coreR, 0, Math.PI * 2);
          ctx.fillStyle = corona;
          ctx.fill();

          // Layer 3: sub-pixel white pinpoint core — scale with Z
          ctx.beginPath();
          ctx.arc(rx, ry, Math.min(star.size * Z * 0.55, 1.8), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${tw.toFixed(3)})`;
          ctx.fill();

          // Layer 4: diffraction spikes — only at very rare peak (tw > 0.93)
          // Short gradient lines: barely extend past the inner corona
          if (tw > 0.93) {
            const t = (tw - 0.93) / 0.07;   // 0-1 over the final 7% of brightness
            const spikeLen = star.size * (2.5 + t * 4); // max ~6.5x core size (~13px for 2px star)
            const spikeW   = Math.max(0.4, star.size * 0.25);

            // Helper: draw one gradient spike outward in direction (dx,dy)
            const drawSpike = (dx: number, dy: number) => {
              const ex = rx + dx * spikeLen;
              const ey = ry + dy * spikeLen;
              const sg = ctx.createLinearGradient(rx, ry, ex, ey);
              sg.addColorStop(0,   `rgba(${hsl}, ${(t * 0.85).toFixed(3)})`);
              sg.addColorStop(0.35, `rgba(${hsl}, ${(t * 0.25).toFixed(3)})`);
              sg.addColorStop(1,   "rgba(0,0,0,0)");
              ctx.beginPath();
              ctx.moveTo(rx, ry);
              ctx.lineTo(ex, ey);
              ctx.strokeStyle = sg;
              ctx.lineWidth = spikeW;
              ctx.stroke();
            };

            // 4-point cross
            drawSpike( 1,  0); drawSpike(-1,  0);
            drawSpike( 0,  1); drawSpike( 0, -1);
            // Diagonal spikes — only at near-max brightness, even shorter
            if (t > 0.5) {
              const diagT = (t - 0.5) * 0.4;
              const inv   = 1 / Math.sqrt(2);
              const drawD = (dx: number, dy: number) => {
                const ex = rx + dx * spikeLen * 0.38;
                const ey = ry + dy * spikeLen * 0.38;
                const dg = ctx.createLinearGradient(rx, ry, ex, ey);
                dg.addColorStop(0, `rgba(${hsl}, ${(diagT * 0.5).toFixed(3)})`);
                dg.addColorStop(1, "rgba(0,0,0,0)");
                ctx.beginPath();
                ctx.moveTo(rx, ry); ctx.lineTo(ex, ey);
                ctx.strokeStyle = dg;
                ctx.lineWidth = spikeW * 0.45;
                ctx.stroke();
              };
              drawD( inv,  inv); drawD(-inv,  inv);
              drawD( inv, -inv); drawD(-inv, -inv);
            }
          }
        } else {
          // === Normal star: crisp circle scaled with zoom ===
          const alpha = Math.min(tw * (star.isHero ? 0.9 : star.depth * 1.1), 1.0);
          ctx.beginPath();
          ctx.arc(rx, ry, star.size * Z * 0.6, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
          ctx.fill();
        }
      });

      // ── Update planet orbits and draw celestial bodies ──
      let closestDist = Infinity;
      let closestName = "Sun";

      // Find Earth first (Moon needs its position)
      const earth = bodiesRef.current.find(b => b.name === "Earth");

      bodiesRef.current.forEach((body) => {
        // ── Advance orbital position ──
        body.orbitAngle += body.orbitSpeed;

        if (body.name === "Moon" && earth) {
          // Moon orbits Earth
          body.orbitCX = earth.wx;
          body.orbitCY = earth.wy;
        }
        if (body.orbitRX > 0) {
          body.wx = body.orbitCX + Math.cos(body.orbitAngle) * body.orbitRX;
          body.wy = body.orbitCY + Math.sin(body.orbitAngle) * body.orbitRY;
        }

        // ── Advance self-rotation ──
        body.axisAngle += body.axisSpeed;

        // ── World → screen with zoom ──
        const bx = (body.wx - cameraRef.current.x) * Z + cx;
        const by = (body.wy - cameraRef.current.y) * Z + cy;

        const distToCenter = Math.sqrt((body.wx - cameraRef.current.x) ** 2 + (body.wy - cameraRef.current.y) ** 2);
        if (distToCenter < closestDist) {
          closestDist = distToCenter;
          closestName = body.name;
        }

        const viewPad = body.radius * Z + 200;
        if (bx < -viewPad || bx > canvas.width + viewPad || by < -viewPad || by > canvas.height + viewPad) return;

        // Orbital ring (faint)
        if (body.name !== "Sun" && body.name !== "Moon") {
          const orbitR = Math.sqrt(body.orbitRX ** 2 + body.orbitRY ** 2) * 0.707 * Z;
          ctx.beginPath();
          ctx.ellipse(
            (body.orbitCX - cameraRef.current.x) * Z + cx,
            (body.orbitCY - cameraRef.current.y) * Z + cy,
            Math.abs(body.orbitRX) * Z,
            Math.abs(body.orbitRY) * Z,
            0, 0, Math.PI * 2
          );
          ctx.strokeStyle = "rgba(0,245,255,0.018)";
          ctx.lineWidth = 1;
          ctx.stroke();
          void orbitR; // suppress unused warning
        }

        // ── 3-D rotating point cloud ──
        // Sort by z-depth (back → front) for painter's algorithm
        const rendered: { screenX: number; screenY: number; alpha: number; rgb: string; sz: number }[] = [];

        body.points.forEach((p) => {
          p.phase += p.speed;
          const wobble = Math.sin(p.phase) * 0.5;

          let finalX: number, finalY: number, brightness: number;

          if (p.isRing) {
            // Rings stay flat — just wobble + zoom
            finalX = p.lx + wobble * 0.3;
            finalY = p.ly + wobble * 0.15;
            brightness = 0.75;
          } else {
            // Rotate around Y-axis
            const rotX = p.sphR * Math.sin(p.sphTheta) * Math.cos(p.sphPhi + body.axisAngle);
            const rotY = p.sphR * Math.cos(p.sphTheta);
            const rotZ = p.sphR * Math.sin(p.sphTheta) * Math.sin(p.sphPhi + body.axisAngle);

            // ── Physically-based shading ──
            // Fixed light direction: upper-left-front (normalized)
            const LX = 0.45, LY = -0.25, LZ = 0.856;

            // Surface normal = point position normalised
            const rInv = p.sphR > 0 ? 1.0 / p.sphR : 0;
            const nx = rotX * rInv;
            const ny = rotY * rInv;
            const nz = rotZ * rInv;

            // Lambert diffuse: N · L
            const NdotL = nx * LX + ny * LY + nz * LZ;

            // Limb darkening: N · V where V = (0,0,1)
            const NdotV = nz;
            const limb = Math.pow(Math.max(0.04, NdotV), 0.45);

            if (body.name === "Sun") {
              // Sun: centre-bright corona — smooth, no random noise
              const coreFace = 0.55 + 0.35 * Math.max(0, nz);
              const flicker  = 0.08 * Math.sin(p.phase * 0.8 + p.sphPhi * 2.1);
              brightness = Math.min(1.0, coreFace + flicker);
            } else {
              // Smooth terminator: softstep in [-0.15, 0.15] zone
              let diffuse: number;
              if (NdotL >= 0.15) {
                diffuse = NdotL;
              } else if (NdotL <= -0.15) {
                diffuse = 0.0;
              } else {
                // smooth ramp across the terminator band
                const t = (NdotL + 0.15) / 0.30;
                diffuse = t * t * (3 - 2 * t) * (NdotL + 0.15) / 0.30 * 0.15;
              }

              // Ambient: tiny, gives shadow-side a faint hint of reflected light
              const ambient = 0.04;
              brightness = (ambient + diffuse * 0.88) * limb;

              // Skip essentially invisible dark-side points for performance
              if (brightness < 0.018) return;
            }

            finalX = rotX + wobble * 0.35;
            finalY = rotY + wobble * 0.18;
          }

          // Mouse interaction with nearby dots
          const dotX = bx + finalX * Z;
          const dotY = by + finalY * Z;
          const mdx = mouseRef.current.x - dotX;
          const mdy = mouseRef.current.y - dotY;
          const mdist = Math.sqrt(mdx * mdx + mdy * mdy);
          if (mdist < 80) {
            const pull = (80 - mdist) / 80;
            finalX += (mdy / Math.max(mdist, 1)) * pull * 3;
            finalY -= (mdx / Math.max(mdist, 1)) * pull * 3;
          }

          rendered.push({
            screenX: finalX,
            screenY: finalY,
            alpha: Math.min(p.baseAlpha * brightness, 1.0),
            rgb: p.colorRGB,
            sz: p.size * Z,
          });
        });

        rendered.forEach(({ screenX, screenY, alpha, rgb, sz }) => {
          ctx.beginPath();
          ctx.arc(bx + screenX * Z, by + screenY * Z, Math.max(0.5, sz), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rgb},${alpha.toFixed(3)})`;
          ctx.fill();
        });

        // Label
        ctx.font = `${Math.max(8, 10 * Z)}px Orbitron`;
        ctx.fillStyle = "rgba(0, 245, 255, 0.4)";
        ctx.textAlign = "center";
        ctx.fillText(body.name.toUpperCase(), bx, by + body.radius * Z + 18);
      });

      // ── Draw off-screen indicators for celestial bodies so the user can navigate to them ──
      bodiesRef.current.forEach((body) => {
        // Find screen position with current zoom
        const bx = (body.wx - cameraRef.current.x) * Z + cx;
        const by = (body.wy - cameraRef.current.y) * Z + cy;

        const margin = 35;
        // Check if the planet is outside the viewport (with a margin)
        if (
          bx < margin || 
          bx > canvas.width - margin || 
          by < margin || 
          by > canvas.height - margin
        ) {
          const dx = bx - cx;
          const dy = by - cy;
          const angle = Math.atan2(dy, dx);

          // Intersect with screen bounds
          const padX = margin + 15;
          const padY = margin + 15;

          const scaleX = dx !== 0 ? Math.abs((cx - padX) / dx) : Infinity;
          const scaleY = dy !== 0 ? Math.abs((cy - padY) / dy) : Infinity;
          const scale = Math.min(scaleX, scaleY);

          const edgeX = cx + dx * scale;
          const edgeY = cy + dy * scale;

          // Determine color based on planet type
          let pointerColor = "rgba(0, 245, 255, 0.7)";
          let accentRGB = "0, 245, 255";
          if (body.name === "Sun") {
            pointerColor = "rgba(253, 224, 71, 0.7)";
            accentRGB = "253, 224, 71";
          } else if (body.name === "Earth") {
            pointerColor = "rgba(34, 197, 94, 0.7)";
            accentRGB = "34, 197, 94";
          } else if (body.name === "Mars") {
            pointerColor = "rgba(239, 68, 68, 0.7)";
            accentRGB = "239, 68, 68";
          } else if (body.name === "Jupiter") {
            pointerColor = "rgba(249, 115, 22, 0.7)";
            accentRGB = "249, 115, 22";
          } else if (body.name === "Saturn") {
            pointerColor = "rgba(253, 230, 138, 0.7)";
            accentRGB = "253, 230, 138";
          } else if (body.name === "Uranus") {
            pointerColor = "rgba(186, 230, 253, 0.7)";
            accentRGB = "186, 230, 253";
          } else if (body.name === "Neptune") {
            pointerColor = "rgba(59, 130, 246, 0.7)";
            accentRGB = "59, 130, 246";
          } else if (body.name === "Moon") {
            pointerColor = "rgba(226, 232, 240, 0.7)";
            accentRGB = "226, 232, 240";
          }

          // 1. Draw glowing background dot on the edge
          const breathe = Math.sin(tick * 0.05) * 0.15 + 0.85;
          ctx.beginPath();
          ctx.arc(edgeX, edgeY, 4, 0, Math.PI * 2);
          ctx.fillStyle = pointerColor;
          ctx.fill();

          // Outer pulsing ring
          ctx.beginPath();
          ctx.arc(edgeX, edgeY, 8 * breathe, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${accentRGB}, ${0.3 * breathe})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // 2. Draw a small arrow pointing towards the planet
          ctx.save();
          ctx.translate(edgeX, edgeY);
          ctx.rotate(angle);

          ctx.beginPath();
          ctx.moveTo(-5, -4);
          ctx.lineTo(3, 0);
          ctx.lineTo(-5, 4);
          ctx.strokeStyle = pointerColor;
          ctx.lineWidth = 1.8;
          ctx.lineJoin = "round";
          ctx.stroke();
          ctx.restore();

          // 3. Draw text label showing planet name & distance
          const distance = Math.round(Math.sqrt(dx * dx + dy * dy) / Z);
          ctx.font = "9px Orbitron";
          ctx.fillStyle = `rgba(${accentRGB}, 0.85)`;
          ctx.textAlign = edgeX < cx ? "left" : "right";
          
          const textOffset = 12;
          const textX = edgeX + (edgeX < cx ? textOffset : -textOffset);
          const textY = edgeY + 3;
          
          ctx.fillText(`${body.name.toUpperCase()} (${distance} AU)`, textX, textY);
        }
      });

      setNearestPlanet(closestName);
      animationId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("mouseleave", handleMouseUp);
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.cursor = "auto";
      cancelAnimationFrame(animationId);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          zIndex: -1,
          pointerEvents: "auto",
          display: "block",
          cursor: isDraggingRef.current ? "grabbing" : "grab",
        }}
      />

      {/* HUD Toggle Button */}
      <button 
        onClick={() => setHudOpen(!hudOpen)}
        className={`hud-toggle-btn ${hudOpen ? "open" : "collapsed"}`}
        title={hudOpen ? "Close Space Radar HUD" : "Open Space Radar HUD"}
      >
        {hudOpen ? "✕ Close Radar" : "🛰️ Space Radar"}
      </button>

      {/* Cybernetic HUD Radar Overlay */}
      {hudOpen && (
        <div className="space-hud">
          <div className="hud-metric">
            <span className="hud-label">COSMIC COORDINATES</span>
            <span className="hud-value neon-cyan">
              X: {coordinates.x} | Y: {coordinates.y}
            </span>
          </div>
          <div className="hud-metric">
            <span className="hud-label">NEAREST SECTOR</span>
            <span className="hud-value neon-pink">{nearestPlanet.toUpperCase()}</span>
          </div>
          <div className="hud-metric hidden-mobile">
            <span className="hud-label">NAVIGATION STAT</span>
            <span className="hud-value">DRAG TO FLY THROUGH SYSTEM</span>
          </div>
        </div>
      )}
    </>
  );
};

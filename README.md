# 🛰️ AMR - Autonomous Market Researcher & Trend Analysis Hub

AMR is a premium, autonomous, multi-agent market intelligence platform. It deploys a specialized crew of AI agents to research any market sector, scrape real-time news, compute public sentiment, monitor competitor standings, synthesize comprehensive strategic intelligence reports, and compile interactive graphical infographics—all viewable on a state-of-the-art live dashboard.

---

## ⚡ Main Features

*   **🕵️ Multi-Agent Crew Execution**: Leverages [CrewAI](https://crewai.com) to orchestrate collaborative tasks between a *Real-Time Market Intelligence Specialist*, *News Sentiment Expert*, *Competitive Researcher*, and *Strategic Synthesizer*.
*   **📊 Interactive SVG Infographics**: Custom, zero-dependency radial segment breakdowns (donut charts) and progress meters with micro-animations and segment hover highlighting.
*   **⚙️ Custom Analysis Personas**: Tailor report styles and fallback calculations dynamically using specialized lenses:
    *   `Standard Analyst` (General Market Overview)
    *   `Venture Capitalist` (Investment & High CAGR Focus)
    *   `Technical Specialist` (Hardware & Systems Architecture Focus)
    *   `Risk Assessor` (Threats, Compliance & Mitigation Focus)
*   **📡 Agent Workflow Visualizer**: Displays a live, animated multi-node agent flowchart indicating which agent is actively gathering intelligence, completing research, or transmitting raw data streams.
*   **💬 Crew Chat Console**: A follow-up chat console allowing users to directly interview the senior research synthesizers about findings in the generated report.
*   **💾 Analysis History & Side-by-Side Comparison**: Automatically caches previous runs in local storage and includes a dual-column comparison layout to evaluate two market reports side-by-side.

---

## 🛠️ Technology Stack

*   **Backend API**: FastAPI (Python), Uvicorn server, LiteLLM, Google Gemini 1.5 Flash.
*   **Frontend Dashboard**: React (TypeScript), Vite, TailwindCSS (for structure), Vanilla HSL Hued CSS styling.
*   **Multi-Agent Framework**: CrewAI.
*   **Fallback Intelligence**: Rule-based sector classifiers and LLM synthesizers to handle rate limits gracefully.

---

## 🚀 Installation & Setup

### Prerequisites
*   Python `>= 3.10` and `< 3.14`
*   Node.js `>= 18`
*   [UV Package Manager](https://docs.astral.sh/uv/) (Recommended for ultra-fast python setup)

### 1. Backend Setup (FastAPI)
Navigate to the backend project directory:
```bash
cd autonomous_market_research_trend_analysis
```

Create a virtual environment and install Python dependencies:
```bash
uv venv
.venv\Scripts\activate      # On Windows
source .venv/bin/activate    # On macOS/Linux

uv pip install -r requirements.txt
```

Create a `.env` file in the inner project folder and add your API keys:
```env
GEMINI_API_KEY=your_gemini_api_key_here
SERPLY_API_KEY=your_serply_api_key_here
```

Launch the FastAPI backend server:
```bash
$env:PYTHONPATH="src"
.venv\Scripts\python.exe -m uvicorn autonomous_market_research_trend_analysis_hub.api:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend Setup (React + Vite)
Navigate to the frontend folder:
```bash
cd frontend
```

Install NPM packages:
```bash
npm install
```

Launch the Vite frontend development server:
```bash
npm run dev
```
Open `http://localhost:5173/` in your browser.

---

## 📸 Dashboard Interface

Here is a view of the completed side-by-side market comparison console and active dashboard interface:

<img src="/C:/Users/Anvay Sharma/.gemini/antigravity-ide/brain/b4b17718-3089-4549-874a-0a00f74caf24/live_dashboard_view_1781176370203.png" alt="AMR Live Dashboard Console" width="100%" />

---

## 📂 Project Structure

```
autonomous_market_research_trend_analysis/
├── README.md                      # Primary repository documentation
├── autonomous_market_research_trend_analysis/  # Core project package
│   ├── .env                       # Local API secrets
│   ├── output.md                  # Pre-compiled static EV report
│   ├── requirements.txt           # Python backend dependencies
│   ├── pyproject.toml             # Poetry project config
│   ├── frontend/                  # React dashboard codebase
│   │   ├── src/
│   │   │   ├── components/        # Agent visualizer, interactive infographic
│   │   │   ├── App.tsx            # Main App React Layout
│   │   │   └── App.css            # Custom CSS style system
│   └── src/
│       └── autonomous_market_research_trend_analysis_hub/
│           ├── api.py             # FastAPI App router
│           ├── crew.py            # CrewAI Agents and Tasks definitions
│           ├── main.py            # CLI entrypoint for local execution
│           ├── config/            # Yaml configs for agents and tasks
│           └── tools/             # Search utilities and Pillow infographic
```

Let's explore and build smart market intelligence together!

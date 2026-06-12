#!/usr/bin/env python
import os
import sys

# Reconfigure stdout/stderr to support unicode/emojis on Windows consoles without codec crash
if sys.stdout is not None:
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass
if sys.stderr is not None:
    try:
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

# Force UTF-8 environment variable for any spawned subprocesses
os.environ["PYTHONIOENCODING"] = "utf-8"
# Disable OpenTelemetry and CrewAI telemetry/tracing to avoid API calls and unicode trace failures
os.environ["OTEL_SDK_DISABLED"] = "true"
os.environ["CREWAI_TELEMETRY_OPT_OUT"] = "true"

from autonomous_market_research_trend_analysis_hub.crew import (
    AutonomousMarketResearchTrendAnalysisHubCrew,
)

# This main file is intended to be a way for your to run your
# crew locally, so refrain from adding unnecessary logic into this file.
# Replace with inputs you want to test with, it will automatically
# interpolate any tasks and agents information

def run():
    """
    Run the crew.
    """
    market_sector = sys.argv[1] if len(sys.argv) > 1 else "Electric Vehicles"
    run_crew(market_sector)


def run_crew(market_sector, persona="Standard Analyst"):
    """
    Run the crew with dynamic input from UI
    """

    inputs = {
        "market_sector": market_sector,
        "persona": persona,
    }

    # Run crew
    result = (
        AutonomousMarketResearchTrendAnalysisHubCrew().crew().kickoff(inputs=inputs)
    )

    # Save output to markdown file
    output_file = "report.md"
    with open(output_file, "w", encoding="utf-8") as f:
        f.write(str(result))  # ensure it's string

    return "strategic_market_analysis_report.md"


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: main.py <command> [<args>]")
        sys.exit(1)

    command = sys.argv[1]
    if command == "run":
        market_sector = sys.argv[2] if len(sys.argv) > 2 else "Electric Vehicles"
        run_crew(market_sector)

    else:
        print(f"Unknown command: {command}")
        sys.exit(1)

import os
import json
import litellm

# Set global litellm retries to handle Gemini API rate limits automatically
litellm.num_retries = 6

# from crewai.schema import SchemaConverter
from dotenv import load_dotenv
from crewai import LLM
from crewai import Agent, Crew, Process, Task

# from langchain_groq import ChatGroq
from crewai.project import CrewBase, agent, crew, task
from autonomous_market_research_trend_analysis_hub.tools.search_tools import FallbackWebSearchTool, FallbackNewsSearchTool

load_dotenv()


@CrewBase
class AutonomousMarketResearchTrendAnalysisHubCrew:
    """AutonomousMarketResearchTrendAnalysisHub crew"""

    @agent
    def real_time_market_intelligence_specialist(self) -> Agent:

        return Agent(
            config=self.agents_config["real_time_market_intelligence_specialist"],
            tools=[FallbackWebSearchTool()],
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=3,
            max_execution_time=None,
            # llm=LLM(model="groq/llama-3.1-8b-instant", temperature=0.7),
            llm=LLM(
                model="gemini/gemini-1.5-flash",
                temperature=0.7,
            ),
        )

    @agent
    def news_sentiment_analysis_expert(self) -> Agent:

        return Agent(
            config=self.agents_config["news_sentiment_analysis_expert"],
            tools=[FallbackNewsSearchTool()],
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=3,
            max_execution_time=None,
            # llm=LLM(model="groq/llama-3.1-8b-instant", temperature=0.7),
            llm=LLM(
                model="gemini/gemini-1.5-flash",
                temperature=0.7,
            ),
        )

    @agent
    def competitive_intelligence_researcher(self) -> Agent:

        return Agent(
            config=self.agents_config["competitive_intelligence_researcher"],
            tools=[FallbackWebSearchTool()],
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=3,
            max_execution_time=None,
            # llm=LLM(model="groq/llama-3.1-8b-instant", temperature=0.7),
            llm=LLM(
                model="gemini/gemini-1.5-flash",
                temperature=0.7,
            ),
        )

    @agent
    def strategic_research_synthesizer(self) -> Agent:

        return Agent(
            config=self.agents_config["strategic_research_synthesizer"],
            tools=[],
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=3,
            max_execution_time=None,
            # llm=LLM(model="groq/llama-3.1-8b-instant", temperature=0.7),
            llm=LLM(
                model="gemini/gemini-1.5-flash",
                temperature=0.7,
            ),
        )

    @agent
    def infographic_generator(self) -> Agent:
        return Agent(
            config=self.agents_config["infographic_generator"],
            tools=[],
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=3,
            max_execution_time=None,
            llm=LLM(
                model="gemini/gemini-1.5-flash",
                temperature=0.7,
            ),
        )

    @task
    def real_time_market_data_collection(self) -> Task:
        return Task(
            config=self.tasks_config["real_time_market_data_collection"],
            markdown=False,
        )

    @task
    def news_sentiment_trend_analysis(self) -> Task:
        return Task(
            config=self.tasks_config["news_sentiment_trend_analysis"],
            markdown=False,
        )

    @task
    def competitive_landscape_monitoring(self) -> Task:
        return Task(
            config=self.tasks_config["competitive_landscape_monitoring"],
            markdown=False,
        )

    @task
    def strategic_market_analysis_report(self) -> Task:
        return Task(
            config=self.tasks_config["strategic_market_analysis_report"],
            markdown=False,
            output_file="strategic_market_analysis_report.md",
        )

    @task
    def generate_infographic_visual(self) -> Task:
        return Task(
            config=self.tasks_config["generate_infographic_visual"],
            markdown=False,
            output_file="infographic_data.json",
        )


    @crew
    def crew(self) -> Crew:
        """Creates the AutonomousMarketResearchTrendAnalysisHub crew"""
        return Crew(
            agents=self.agents,  # Automatically created by the @agent decorator
            tasks=self.tasks,  # Automatically created by the @task decorator
            process=Process.sequential,
            verbose=True,
            max_rpm=2,
            cache=False,
        )

    def _load_response_format(self, name):
        with open(os.path.join(self.base_directory, "config", f"{name}.json")) as f:
            json_schema = json.loads(f.read())

        return SchemaConverter.build(json_schema)

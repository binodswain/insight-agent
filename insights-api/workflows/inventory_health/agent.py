"""Inventory Health Monitor Workflow - Sequential Agent Orchestrator"""
import logging
from typing import AsyncGenerator
from typing_extensions import override
from google.adk.agents import BaseAgent, LlmAgent, SequentialAgent
from google.adk.agents.invocation_context import InvocationContext
from google.adk.events import Event
from google.genai import types

from .agents import (
    stock_analyzer_agent,
    pricing_analyzer_agent,
    sales_performance_analyzer_agent,
    action_recommender_agent
)

logger = logging.getLogger(__name__)

class InventoryHealthWorkflowAgent(BaseAgent):
    """
    Custom workflow agent for comprehensive inventory health monitoring.
    
    Architecture:
    1. Stage 1 (Sequential): Run all analyzer agents in sequence
       - StockAnalyzerAgent
       - PricingAnalyzerAgent
       - SalesPerformanceAnalyzerAgent
    2. Stage 2 (Sequential): Generate action recommendations
       - ActionRecommenderAgent
    """
    
    # Field declarations for Pydantic
    stock_analyzer: LlmAgent
    pricing_analyzer: LlmAgent
    sales_performance_analyzer: LlmAgent
    action_recommender: LlmAgent
    sequential_analyzer: SequentialAgent
    
    model_config = {"arbitrary_types_allowed": True}
    
    def __init__(self, name: str = "InventoryHealthWorkflow"):
        """Initialize the Inventory Health Monitor Workflow Agent"""
        
        # Create sequential agent for ordered analysis
        sequential_analyzer = SequentialAgent(
            name="SequentialInventoryAnalyzers",
            sub_agents=[
                stock_analyzer_agent,
                pricing_analyzer_agent,
                sales_performance_analyzer_agent
            ]
        )
        
        # Define sub-agents list for framework
        sub_agents_list = [
            sequential_analyzer,
            action_recommender_agent
        ]
        
        super().__init__(
            name=name,
            stock_analyzer=stock_analyzer_agent,
            pricing_analyzer=pricing_analyzer_agent,
            sales_performance_analyzer=sales_performance_analyzer_agent,
            action_recommender=action_recommender_agent,
            sequential_analyzer=sequential_analyzer,
            sub_agents=sub_agents_list
        )
    
    @override
    async def _run_async_impl(
        self, ctx: InvocationContext
    ) -> AsyncGenerator[Event, None]:
        """
        Execute the inventory health monitoring workflow with progress tracking.
        
        Yields events for real-time progress updates to the UI.
        """
        logger.info(f"[{self.name}] Starting Inventory Health Monitor Workflow")
        
        # Yield workflow start event
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="🏥 Starting Inventory Health Monitor Workflow...")]
            )
        )
        
        # Stage 1: Run all analyzers in sequence
        logger.info(f"[{self.name}] Stage 1: Running sequential inventory analysis...")
        
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="📊 Stage 1: Analyzing inventory health (Stock → Pricing → Sales Performance)...")]
            )
        )
        
        async for event in self.sequential_analyzer.run_async(ctx):
            # Forward all events from sequential analysis
            logger.debug(f"[{self.name}] Event from {event.author}")
            yield event
        
        # Check if we have results before proceeding
        stock_results = ctx.session.state.get("stock_analysis_results")
        pricing_results = ctx.session.state.get("pricing_analysis_results")
        sales_results = ctx.session.state.get("sales_performance_results")
        
        logger.info(f"[{self.name}] Sequential analysis completed")
        logger.info(f"  - Stock analysis: {'✓' if stock_results else '✗'}")
        logger.info(f"  - Pricing analysis: {'✓' if pricing_results else '✗'}")
        logger.info(f"  - Sales performance: {'✓' if sales_results else '✗'}")
        
        # Yield stage completion event
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="✅ Stage 1 Complete: All analyses finished!")]
            )
        )
        
        # Stage 2: Generate action recommendations
        logger.info(f"[{self.name}] Stage 2: Generating action recommendations...")
        
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="💡 Stage 2: Synthesizing insights and generating action plan...")]
            )
        )
        
        async for event in self.action_recommender.run_async(ctx):
            logger.debug(f"[{self.name}] Event from ActionRecommender")
            yield event
        
        # Final completion event
        action_plan = ctx.session.state.get("inventory_action_plan")
        if action_plan:
            logger.info(f"[{self.name}] Workflow completed successfully")
            yield Event(
                author=self.name,
                content=types.Content(
                    role="model",
                    parts=[types.Part(text="✨ Workflow Complete! Inventory Health Report and Action Plan Generated.")]
                )
            )
        else:
            logger.warning(f"[{self.name}] Action plan generation may have failed")
            yield Event(
                author=self.name,
                content=types.Content(
                    role="model",
                    parts=[types.Part(text="⚠️ Workflow completed but action plan may be incomplete.")]
                )
            )
        
        logger.info(f"[{self.name}] Inventory Health Workflow finished")


# Create the workflow agent instance
inventory_health_workflow_agent = InventoryHealthWorkflowAgent(
    name="InventoryHealthWorkflow"
)

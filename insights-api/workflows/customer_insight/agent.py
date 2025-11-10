"""Customer Insight & Segmentation Engine Workflow - Sequential + Parallel + Sequential Pattern"""
import logging
from typing import AsyncGenerator
from typing_extensions import override
from google.adk.agents import BaseAgent, LlmAgent, ParallelAgent, SequentialAgent
from google.adk.agents.invocation_context import InvocationContext
from google.adk.events import Event
from google.genai import types

from .agents import (
    order_history_analyzer_agent,
    review_analyzer_agent,
    behavior_analyzer_agent,
    value_segmenter_agent,
    engagement_segmenter_agent,
    recommendation_engine_agent,
    campaign_planner_agent
)

logger = logging.getLogger(__name__)

class CustomerInsightWorkflowAgent(BaseAgent):
    """
    Custom workflow agent for customer insight and segmentation.
    
    Architecture:
    1. Stage 1 (Sequential): Collect all customer data in order
       - OrderHistoryAnalyzerAgent
       - ReviewAnalyzerAgent
       - BehaviorAnalyzerAgent
    2. Stage 2 (Parallel): Run segmentation simultaneously
       - ValueSegmenterAgent
       - EngagementSegmenterAgent
    3. Stage 3 (Sequential): Generate actionable plans
       - RecommendationEngineAgent
       - CampaignPlannerAgent
    """
    
    # Field declarations for Pydantic
    order_history_analyzer: LlmAgent
    review_analyzer: LlmAgent
    behavior_analyzer: LlmAgent
    value_segmenter: LlmAgent
    engagement_segmenter: LlmAgent
    recommendation_engine: LlmAgent
    campaign_planner: LlmAgent
    sequential_data_collectors: SequentialAgent
    parallel_segmenters: ParallelAgent
    sequential_action_generators: SequentialAgent
    
    model_config = {"arbitrary_types_allowed": True}
    
    def __init__(self, name: str = "CustomerInsightWorkflow"):
        """Initialize the Customer Insight & Segmentation Workflow Agent"""
        
        # Stage 1: Sequential data collection
        sequential_data_collectors = SequentialAgent(
            name="SequentialDataCollectors",
            sub_agents=[
                order_history_analyzer_agent,
                review_analyzer_agent,
                behavior_analyzer_agent
            ]
        )
        
        # Stage 2: Parallel segmentation
        parallel_segmenters = ParallelAgent(
            name="ParallelSegmenters",
            sub_agents=[
                value_segmenter_agent,
                engagement_segmenter_agent
            ]
        )
        
        # Stage 3: Sequential action generation
        sequential_action_generators = SequentialAgent(
            name="SequentialActionGenerators",
            sub_agents=[
                recommendation_engine_agent,
                campaign_planner_agent
            ]
        )
        
        # Define sub-agents list for framework
        sub_agents_list = [
            sequential_data_collectors,
            parallel_segmenters,
            sequential_action_generators
        ]
        
        super().__init__(
            name=name,
            order_history_analyzer=order_history_analyzer_agent,
            review_analyzer=review_analyzer_agent,
            behavior_analyzer=behavior_analyzer_agent,
            value_segmenter=value_segmenter_agent,
            engagement_segmenter=engagement_segmenter_agent,
            recommendation_engine=recommendation_engine_agent,
            campaign_planner=campaign_planner_agent,
            sequential_data_collectors=sequential_data_collectors,
            parallel_segmenters=parallel_segmenters,
            sequential_action_generators=sequential_action_generators,
            sub_agents=sub_agents_list
        )
    
    @override
    async def _run_async_impl(
        self, ctx: InvocationContext
    ) -> AsyncGenerator[Event, None]:
        """
        Execute the customer insight and segmentation workflow with progress tracking.
        
        Yields events for real-time progress updates to the UI.
        """
        logger.info(f"[{self.name}] Starting Customer Insight & Segmentation Engine Workflow")
        
        # Yield workflow start event
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="👥 Starting Customer Insight & Segmentation Engine Workflow...")]
            )
        )
        
        # Stage 1: Collect all customer data sequentially
        logger.info(f"[{self.name}] Stage 1: Collecting customer data...")
        
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="📊 Stage 1: Analyzing customer data (Orders → Reviews → Behavior)...")]
            )
        )
        
        async for event in self.sequential_data_collectors.run_async(ctx):
            # Forward all events from data collection
            logger.debug(f"[{self.name}] Event from {event.author}")
            yield event
        
        # Check if we have results before proceeding
        order_results = ctx.session.state.get("order_history_analysis")
        review_results = ctx.session.state.get("review_analysis")
        behavior_results = ctx.session.state.get("behavior_analysis")
        
        logger.info(f"[{self.name}] Data collection completed")
        logger.info(f"  - Order history analysis: {'✓' if order_results else '✗'}")
        logger.info(f"  - Review analysis: {'✓' if review_results else '✗'}")
        logger.info(f"  - Behavior analysis: {'✓' if behavior_results else '✗'}")
        
        # Yield stage completion event
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="✅ Stage 1 Complete: Customer data analyzed!")]
            )
        )
        
        # Stage 2: Run segmentation in parallel
        logger.info(f"[{self.name}] Stage 2: Running parallel segmentation...")
        
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="🎯 Stage 2: Segmenting customers (Value + Engagement in parallel)...")]
            )
        )
        
        async for event in self.parallel_segmenters.run_async(ctx):
            logger.debug(f"[{self.name}] Event from parallel segmenters")
            yield event
        
        # Check segmentation results
        value_results = ctx.session.state.get("value_segmentation")
        engagement_results = ctx.session.state.get("engagement_segmentation")
        
        logger.info(f"[{self.name}] Segmentation completed")
        logger.info(f"  - Value segmentation: {'✓' if value_results else '✗'}")
        logger.info(f"  - Engagement segmentation: {'✓' if engagement_results else '✗'}")
        
        # Yield stage completion event
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="✅ Stage 2 Complete: Customer segments identified!")]
            )
        )
        
        # Stage 3: Generate actionable plans sequentially
        logger.info(f"[{self.name}] Stage 3: Generating recommendations and campaigns...")
        
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="💡 Stage 3: Creating recommendations and campaign plans...")]
            )
        )
        
        async for event in self.sequential_action_generators.run_async(ctx):
            logger.debug(f"[{self.name}] Event from action generators")
            yield event
        
        # Final completion event
        recommendations = ctx.session.state.get("personalized_recommendations")
        campaigns = ctx.session.state.get("campaign_plans")
        
        if recommendations and campaigns:
            logger.info(f"[{self.name}] Workflow completed successfully")
            yield Event(
                author=self.name,
                content=types.Content(
                    role="model",
                    parts=[types.Part(text="✨ Workflow Complete! Customer Insights, Segmentation, and Campaign Plans Generated.")]
                )
            )
        else:
            logger.warning(f"[{self.name}] Workflow completed but some results may be missing")
            yield Event(
                author=self.name,
                content=types.Content(
                    role="model",
                    parts=[types.Part(text="⚠️ Workflow completed but some results may be incomplete.")]
                )
            )
        
        logger.info(f"[{self.name}] Customer Insight Workflow finished")


# Create the workflow agent instance
customer_insight_workflow_agent = CustomerInsightWorkflowAgent(
    name="CustomerInsightWorkflow"
)

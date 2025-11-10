"""Data Quality Workflow - Custom Agent Orchestrator"""
import logging
from typing import AsyncGenerator
from typing_extensions import override
from google.adk.agents import BaseAgent, LlmAgent, ParallelAgent
from google.adk.agents.invocation_context import InvocationContext
from google.adk.events import Event
from google.genai import types

from .agents import (
    null_check_agent,
    integrity_check_agent,
    business_rule_agent,
    report_generator_agent
)

logger = logging.getLogger(__name__)

class DataQualityWorkflowAgent(BaseAgent):
    """
    Custom workflow agent for comprehensive data quality assurance.
    
    Architecture:
    1. Stage 1 (Parallel): Run all checker agents simultaneously
       - NullCheckAgent
       - IntegrityCheckAgent
       - BusinessRuleAgent
    2. Stage 2 (Sequential): Generate consolidated report
       - ReportGeneratorAgent
    """
    
    # Field declarations for Pydantic
    null_checker: LlmAgent
    integrity_checker: LlmAgent
    business_rule_checker: LlmAgent
    report_generator: LlmAgent
    parallel_checker: ParallelAgent
    
    model_config = {"arbitrary_types_allowed": True}
    
    def __init__(self, name: str = "DataQualityWorkflow"):
        """Initialize the Data Quality Workflow Agent"""
        
        # Create parallel agent for simultaneous checks
        parallel_checker = ParallelAgent(
            name="ParallelDataCheckers",
            sub_agents=[
                null_check_agent,
                integrity_check_agent,
                business_rule_agent
            ]
        )
        
        # Define sub-agents list for framework
        sub_agents_list = [
            parallel_checker,
            report_generator_agent
        ]
        
        super().__init__(
            name=name,
            null_checker=null_check_agent,
            integrity_checker=integrity_check_agent,
            business_rule_checker=business_rule_agent,
            report_generator=report_generator_agent,
            parallel_checker=parallel_checker,
            sub_agents=sub_agents_list
        )
    
    @override
    async def _run_async_impl(
        self, ctx: InvocationContext
    ) -> AsyncGenerator[Event, None]:
        """
        Execute the data quality workflow with progress tracking.
        
        Yields events for real-time progress updates to the UI.
        """
        logger.info(f"[{self.name}] Starting Data Quality Assurance Workflow")
        
        # Yield workflow start event
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="🚀 Starting Data Quality Assurance Workflow...")]
            )
        )
        
        # Stage 1: Run all checkers in parallel
        logger.info(f"[{self.name}] Stage 1: Running parallel data quality checks...")
        
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="📊 Stage 1: Running parallel checks (Null Values, Integrity, Business Rules)...")]
            )
        )
        
        async for event in self.parallel_checker.run_async(ctx):
            # Forward all events from parallel checks
            logger.debug(f"[{self.name}] Event from {event.author}")
            yield event
        
        # Check if we have results before proceeding
        null_results = ctx.session.state.get("null_check_results")
        integrity_results = ctx.session.state.get("integrity_check_results")
        business_results = ctx.session.state.get("business_rule_results")
        
        logger.info(f"[{self.name}] Parallel checks completed")
        logger.info(f"  - Null check: {'✓' if null_results else '✗'}")
        logger.info(f"  - Integrity check: {'✓' if integrity_results else '✗'}")
        logger.info(f"  - Business rules: {'✓' if business_results else '✗'}")
        
        # Yield stage completion event
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="✅ Stage 1 Complete: All checks finished!")]
            )
        )
        
        # Stage 2: Generate consolidated report
        logger.info(f"[{self.name}] Stage 2: Generating consolidated report...")
        
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="📝 Stage 2: Generating comprehensive report...")]
            )
        )
        
        async for event in self.report_generator.run_async(ctx):
            logger.debug(f"[{self.name}] Event from ReportGenerator")
            yield event
        
        # Final completion event
        final_report = ctx.session.state.get("data_quality_report")
        if final_report:
            logger.info(f"[{self.name}] Workflow completed successfully")
            yield Event(
                author=self.name,
                content=types.Content(
                    role="model",
                    parts=[types.Part(text="✨ Workflow Complete! Data Quality Report Generated.")]
                )
            )
        else:
            logger.warning(f"[{self.name}] Report generation may have failed")
            yield Event(
                author=self.name,
                content=types.Content(
                    role="model",
                    parts=[types.Part(text="⚠️ Workflow completed but report may be incomplete.")]
                )
            )
        
        logger.info(f"[{self.name}] Data Quality Workflow finished")


# Create the workflow agent instance
data_quality_workflow_agent = DataQualityWorkflowAgent(
    name="DataQualityWorkflow"
)

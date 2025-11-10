"""Order Anomaly Detection & Fraud Prevention Workflow - Parallel + Sequential Pattern"""
import logging
from typing import AsyncGenerator
from typing_extensions import override
from google.adk.agents import BaseAgent, LlmAgent, ParallelAgent, SequentialAgent
from google.adk.agents.invocation_context import InvocationContext
from google.adk.events import Event
from google.genai import types

from .agents import (
    fraud_detector_agent,
    calculation_validator_agent,
    status_anomaly_detector_agent,
    risk_classifier_agent,
    auto_remediator_agent
)

logger = logging.getLogger(__name__)

class OrderAnomalyWorkflowAgent(BaseAgent):
    """
    Custom workflow agent for order anomaly detection and fraud prevention.
    
    Architecture:
    1. Stage 1 (Parallel): Run all detector agents simultaneously for speed
       - FraudDetectorAgent
       - CalculationValidatorAgent
       - StatusAnomalyDetectorAgent
    2. Stage 2 (Sequential): Classify and remediate
       - RiskClassifierAgent (analyze all findings)
       - AutoRemediatorAgent (fix safe issues)
    """
    
    # Field declarations for Pydantic
    fraud_detector: LlmAgent
    calculation_validator: LlmAgent
    status_anomaly_detector: LlmAgent
    risk_classifier: LlmAgent
    auto_remediator: LlmAgent
    parallel_detectors: ParallelAgent
    sequential_actions: SequentialAgent
    
    model_config = {"arbitrary_types_allowed": True}
    
    def __init__(self, name: str = "OrderAnomalyWorkflow"):
        """Initialize the Order Anomaly Detection Workflow Agent"""
        
        # Create parallel agent for simultaneous detection
        parallel_detectors = ParallelAgent(
            name="ParallelAnomalyDetectors",
            sub_agents=[
                fraud_detector_agent,
                calculation_validator_agent,
                status_anomaly_detector_agent
            ]
        )
        
        # Create sequential agent for ordered action
        sequential_actions = SequentialAgent(
            name="SequentialActions",
            sub_agents=[
                risk_classifier_agent,
                auto_remediator_agent
            ]
        )
        
        # Define sub-agents list for framework
        sub_agents_list = [
            parallel_detectors,
            sequential_actions
        ]
        
        super().__init__(
            name=name,
            fraud_detector=fraud_detector_agent,
            calculation_validator=calculation_validator_agent,
            status_anomaly_detector=status_anomaly_detector_agent,
            risk_classifier=risk_classifier_agent,
            auto_remediator=auto_remediator_agent,
            parallel_detectors=parallel_detectors,
            sequential_actions=sequential_actions,
            sub_agents=sub_agents_list
        )
    
    @override
    async def _run_async_impl(
        self, ctx: InvocationContext
    ) -> AsyncGenerator[Event, None]:
        """
        Execute the order anomaly detection workflow with progress tracking.
        
        Yields events for real-time progress updates to the UI.
        """
        logger.info(f"[{self.name}] Starting Order Anomaly Detection & Fraud Prevention Workflow")
        
        # Yield workflow start event
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="🔍 Starting Order Anomaly Detection & Fraud Prevention Workflow...")]
            )
        )
        
        # Stage 1: Run all detectors in parallel for speed
        logger.info(f"[{self.name}] Stage 1: Running parallel anomaly detection...")
        
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="🚀 Stage 1: Running parallel detection (Fraud + Calculations + Status)...")]
            )
        )
        
        async for event in self.parallel_detectors.run_async(ctx):
            # Forward all events from parallel detection
            logger.debug(f"[{self.name}] Event from {event.author}")
            yield event
        
        # Check if we have results before proceeding
        fraud_results = ctx.session.state.get("fraud_detection_results")
        calculation_results = ctx.session.state.get("calculation_validation_results")
        status_results = ctx.session.state.get("status_anomaly_results")
        
        logger.info(f"[{self.name}] Parallel detection completed")
        logger.info(f"  - Fraud detection: {'✓' if fraud_results else '✗'}")
        logger.info(f"  - Calculation validation: {'✓' if calculation_results else '✗'}")
        logger.info(f"  - Status anomaly detection: {'✓' if status_results else '✗'}")
        
        # Yield stage completion event
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="✅ Stage 1 Complete: All detections finished!")]
            )
        )
        
        # Stage 2: Classify risks and apply auto-remediation
        logger.info(f"[{self.name}] Stage 2: Classifying risks and applying remediation...")
        
        yield Event(
            author=self.name,
            content=types.Content(
                role="model",
                parts=[types.Part(text="⚖️ Stage 2: Classifying risks and generating action plan...")]
            )
        )
        
        async for event in self.sequential_actions.run_async(ctx):
            logger.debug(f"[{self.name}] Event from sequential actions")
            yield event
        
        # Final completion event
        risk_classification = ctx.session.state.get("risk_classification_results")
        remediation_results = ctx.session.state.get("auto_remediation_results")
        
        if risk_classification and remediation_results:
            logger.info(f"[{self.name}] Workflow completed successfully")
            yield Event(
                author=self.name,
                content=types.Content(
                    role="model",
                    parts=[types.Part(text="✨ Workflow Complete! Order Anomaly Report and Remediation Results Generated.")]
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
        
        logger.info(f"[{self.name}] Order Anomaly Detection Workflow finished")


# Create the workflow agent instance
order_anomaly_workflow_agent = OrderAnomalyWorkflowAgent(
    name="OrderAnomalyWorkflow"
)

# api_service.py

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from google.adk.runners import Runner
from google.adk.sessions import DatabaseSessionService, InMemorySessionService
from coordinator_agent.agent import coordinator_agent
from schema_agent.agent import root_agent as schema_root_agent
from schema_agent.output_schema import ERSchema, GraphSchema, GraphNode, GraphEdge
from google.genai.types import Content, Part
from schema_service import SchemaService
from workflows.data_quality.agent import data_quality_workflow_agent
from workflows.inventory_health.agent import inventory_health_workflow_agent
from workflows.order_anomaly.agent import order_anomaly_workflow_agent
from workflows.customer_insight.agent import customer_insight_workflow_agent
# from opentelemetry import trace
# from opentelemetry.exporter.cloud_trace import CloudTraceSpanExporter
# from opentelemetry.sdk.trace import export
# from opentelemetry.sdk.trace import TracerProvider
import os
from typing import Optional
from dotenv import load_dotenv
import re
import logging
import traceback

# Load environment variables from .env file
# In Cloud Run, ENV_FILE env var points to the mounted secret
# Locally, load from current directory or sql_agent directory
env_file = os.getenv("ENV_FILE")
if env_file and os.path.exists(env_file):
    load_dotenv(env_file)
else:
    load_dotenv()  # This will look for .env in current directory
    load_dotenv(os.path.join(os.path.dirname(__file__), 'sql_agent', '.env'))  # Also check sql_agent directory

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

APP_NAME = "insights_api"

# Telemetry commented out for now
# # Initialize OpenTelemetry
# project_id = os.getenv("GOOGLE_CLOUD_PROJECT_ID", "hackathon-476317")
# provider = TracerProvider()
# processor = export.BatchSpanProcessor(
#     CloudTraceSpanExporter(project_id=project_id)
# )
# provider.add_span_processor(processor)
# trace.set_tracer_provider(provider)

# Initialize session service and runner
# DatabaseSessionService connects to PostgreSQL for persistent session storage
# Falls back to InMemorySessionService if SESSION_DATABASE_URL is not set
session_db_url = os.getenv("SESSION_DATABASE_URL")
if session_db_url:
    logger.info("Using DatabaseSessionService for persistent session storage")
    session_service = DatabaseSessionService(db_url=session_db_url)
else:
    logger.warning("SESSION_DATABASE_URL not set. Using InMemorySessionService (sessions will not persist)")
    session_service = InMemorySessionService()

runner = Runner(agent=coordinator_agent, app_name=APP_NAME, session_service=session_service)
schema_runner = Runner(agent=schema_root_agent, app_name=APP_NAME, session_service=session_service)
workflow_runner = Runner(agent=data_quality_workflow_agent, app_name=APP_NAME, session_service=session_service)
inventory_workflow_runner = Runner(agent=inventory_health_workflow_agent, app_name=APP_NAME, session_service=session_service)
order_anomaly_workflow_runner = Runner(agent=order_anomaly_workflow_agent, app_name=APP_NAME, session_service=session_service)
customer_insight_workflow_runner = Runner(agent=customer_insight_workflow_agent, app_name=APP_NAME, session_service=session_service)

# Reporting agent runner
from reporting_agent.agent import reporting_agent
reporting_runner = Runner(agent=reporting_agent, app_name=APP_NAME, session_service=session_service)

# Initialize schema service
schema_service = SchemaService()

# Initialize report persistence service
from report_persistence_service import ReportPersistenceService
report_persistence = ReportPersistenceService()

# Initialize FastAPI app
app = FastAPI(title="Insights API", version="1.0.0")

# Create an API router that will be mounted at /api prefix
from fastapi import APIRouter
api_router = APIRouter()

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str
    user_id: Optional[str] = "default_user"
    session_id: Optional[str] = "default_session"


class ChatResponse(BaseModel):
    response: str
    user_id: str
    session_id: str


class SchemaRequest(BaseModel):
    table_name: Optional[str] = None
    message: Optional[str] = None
    user_id: Optional[str] = "default_user"
    session_id: Optional[str] = "default_session"


class MessageItem(BaseModel):
    role: str
    text: str
    timestamp: Optional[str] = None


class ChatHistoryResponse(BaseModel):
    session_id: str
    user_id: str
    messages: list[MessageItem]
    

class SessionMetadata(BaseModel):
    session_id: str
    user_id: str
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
    message_count: int = 0
    last_message_preview: Optional[str] = None


class SessionListResponse(BaseModel):
    sessions: list[SessionMetadata]


@api_router.get("/")
async def root():
    return {"message": "Insights API is running", "status": "healthy"}


@api_router.get("/health")
async def health_check():
    return {"status": "healthy"}


@api_router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Send a message to the Coordinator agent which routes to either SQL agent or Schema agent.
    """
    try:
        logger.info(f"Received /chat request from user_id={request.user_id}, session_id={request.session_id}")
        logger.debug(f"Message: {request.message}")
        
        # Get or create session
        session = await session_service.get_session(
            app_name=APP_NAME, user_id=request.user_id, session_id=request.session_id
        )
        if session is None:
            logger.info(f"Creating new session for user_id={request.user_id}, session_id={request.session_id}")
            # Fetch database schema summary for context
            try:
                schema_summary = await schema_service.get_schema_summary()
                initial_state = {
                    "database_schema": schema_summary,
                    "schema_loaded": True
                }
                logger.info("Schema summary loaded successfully for new session")
            except Exception as e:
                # If schema fetch fails, create session without schema context
                logger.warning(f"Could not fetch schema for session context: {e}")
                initial_state = {
                    "schema_loaded": False,
                    "schema_error": str(e)
                }
            
            session = await session_service.create_session(
                app_name=APP_NAME, 
                user_id=request.user_id, 
                session_id=request.session_id,
                state=initial_state
            )
        else:
            logger.info(f"Using existing session for user_id={request.user_id}, session_id={request.session_id}")

        # Create user content
        user_content = Content(
            role="user", parts=[Part(text=request.message)]
        )

        # Run the agent
        logger.info("Running coordinator agent...")
        final_response_content = "No response"
        async for event in runner.run_async(
            user_id=request.user_id, session_id=request.session_id, new_message=user_content
        ):
            if event.is_final_response() and event.content and event.content.parts:
                final_response_content = event.content.parts[0].text

        logger.info(f"Successfully processed /chat request, response length: {len(final_response_content)}")
        return ChatResponse(
            response=final_response_content,
            user_id=request.user_id,
            session_id=request.session_id
        )

    except Exception as e:
        logger.error(f"Error in /chat endpoint: {str(e)}")
        logger.error(f"Exception type: {type(e).__name__}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error processing message: {str(e)}")


@api_router.get("/er-diagram")
async def get_er_diagram():
    """
    Get ER diagram data by directly querying database schema metadata.
    This is a fast, deterministic alternative to the agent-based /schema endpoint.
    
    Returns GraphSchema format with nodes and edges ready for ReactFlow visualization.
    """
    try:
        logger.info("Received /er-diagram request")
        er_data = await schema_service.get_er_diagram()
        logger.info(f"Successfully fetched ER diagram data with {len(er_data.get('nodes', []))} nodes and {len(er_data.get('edges', []))} edges")
        return er_data
    except Exception as e:
        logger.error(f"Error in /er-diagram endpoint: {str(e)}")
        logger.error(f"Exception type: {type(e).__name__}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error fetching ER diagram: {str(e)}")


@api_router.post("/schema", response_model=ChatResponse)
async def schema(request: SchemaRequest):
    """
    Send a message to the schema agent to generate sample queries in natural language English.
    """
    try:
        logger.info(f"Received /schema request from user_id={request.user_id}, session_id={request.session_id}")
        logger.debug(f"Table name: {request.table_name}, Message: {request.message}")
        
        session = await session_service.get_session(
            app_name=APP_NAME, user_id=request.user_id, session_id=request.session_id
        )
        if session is None:
            logger.info(f"Creating new session for user_id={request.user_id}, session_id={request.session_id}")
            # Fetch database schema summary for context
            try:
                schema_summary = await schema_service.get_schema_summary()
                initial_state = {
                    "database_schema": schema_summary,
                    "schema_loaded": True
                }
                logger.info("Schema summary loaded successfully for new session")
            except Exception as e:
                # If schema fetch fails, create session without schema context
                logger.warning(f"Could not fetch schema for session context: {e}")
                initial_state = {
                    "schema_loaded": False,
                    "schema_error": str(e)
                }
            
            session = await session_service.create_session(
                app_name=APP_NAME, 
                user_id=request.user_id, 
                session_id=request.session_id,
                state=initial_state
            )
        else:
            logger.info(f"Using existing session for user_id={request.user_id}, session_id={request.session_id}")

        message = request.message
        if message is None:
            if request.table_name:
                message = f"Please analyze the '{request.table_name}' table and generate sample queries in natural language English that are specifically relevant to this table."
            else:
                message = "Please analyze the database schema and generate sample queries in natural language English."
        
        logger.info(f"Generated message for schema agent: {message[:100]}...")

        user_content = Content(
            role="user", parts=[Part(text=message)]
        )

        logger.info("Running schema agent...")
        final_response_content = "No response"
        async for event in schema_runner.run_async(
            user_id=request.user_id, session_id=request.session_id, new_message=user_content
        ):
            logger.debug(f"Schema agent event: {event}")
            if event.is_final_response() and event.content and event.content.parts:
                final_response_content = event.content.parts[0].text

        logger.info(f"Successfully processed /schema request, response length: {len(final_response_content)}")
        return ChatResponse(
            response=final_response_content,
            user_id=request.user_id,
            session_id=request.session_id
        )

    except Exception as e:
        logger.error(f"Error in /schema endpoint: {str(e)}")
        logger.error(f"Exception type: {type(e).__name__}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error processing schema request: {str(e)}")


@api_router.get("/chat/history/{session_id}", response_model=ChatHistoryResponse)
async def get_chat_history(session_id: str, user_id: str = "default_user"):
    """
    Retrieve conversation history for a specific session.
    Creates the session if it doesn't exist and returns empty message array.
    """
    try:
        logger.info(f"Received /chat/history request for user_id={user_id}, session_id={session_id}")
        
        # Get the session
        session = await session_service.get_session(
            app_name=APP_NAME, user_id=user_id, session_id=session_id
        )
        
        if session is None:
            logger.info(f"Session not found, creating new session: user_id={user_id}, session_id={session_id}")
            
            # Fetch database schema summary for context
            try:
                schema_summary = await schema_service.get_schema_summary()
                initial_state = {
                    "database_schema": schema_summary,
                    "schema_loaded": True
                }
                logger.info("Schema summary loaded successfully for new session")
            except Exception as e:
                # If schema fetch fails, create session without schema context
                logger.warning(f"Could not fetch schema for session context: {e}")
                initial_state = {
                    "schema_loaded": False,
                    "schema_error": str(e)
                }
            
            # Create the session
            session = await session_service.create_session(
                app_name=APP_NAME, 
                user_id=user_id, 
                session_id=session_id,
                state=initial_state
            )
            
            logger.info(f"Session created successfully: user_id={user_id}, session_id={session_id}")
            
            # Return empty messages for new session
            return ChatHistoryResponse(
                session_id=session_id,
                user_id=user_id,
                messages=[]
            )
        
        # Extract messages from session events (conversation history)
        messages = []
        if hasattr(session, 'events') and session.events:
            for event in session.events:
                if hasattr(event, 'content') and event.content:
                    content = event.content
                    if content.role and content.parts:
                        # Extract text from parts
                        text_parts = []
                        for part in content.parts:
                            if hasattr(part, 'text') and part.text:
                                text_parts.append(part.text)
                        
                        if text_parts:
                            # Get timestamp from event (Unix timestamp as float)
                            timestamp_str = None
                            if hasattr(event, 'timestamp') and event.timestamp:
                                # Convert Unix timestamp to ISO format string
                                from datetime import datetime
                                timestamp_str = datetime.fromtimestamp(event.timestamp).isoformat()
                            
                            messages.append(MessageItem(
                                role=content.role,
                                text="\n".join(text_parts),
                                timestamp=timestamp_str
                            ))
        
        logger.info(f"Successfully retrieved {len(messages)} messages from session history")
        return ChatHistoryResponse(
            session_id=session_id,
            user_id=user_id,
            messages=messages
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in /chat/history endpoint: {str(e)}")
        logger.error(f"Exception type: {type(e).__name__}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error retrieving chat history: {str(e)}")


@api_router.get("/sessions/{user_id}", response_model=SessionListResponse)
async def list_sessions(user_id: str):
    """
    List all sessions for a specific user.
    Returns session metadata including message count and last message preview.
    """
    try:
        logger.info(f"Received /sessions request for user_id={user_id}")
        
        # Get all sessions for the user
        # list_sessions returns a ListSessionsResponse object with session_ids attribute
        sessions_response = await session_service.list_sessions(
            app_name=APP_NAME, user_id=user_id
        )
        
        session_metadata_list = []
        
        # Try to access session IDs - handle different possible return formats
        session_list = []
        session_ids_to_fetch = []
        
        if hasattr(sessions_response, 'session_ids'):
            # If response has session_ids attribute, it's a list of ID strings
            session_ids_to_fetch = sessions_response.session_ids
        elif hasattr(sessions_response, 'sessions'):
            # If response has sessions, extract their IDs
            # Note: sessions from list_sessions don't include events, so we need to fetch them individually
            session_ids_to_fetch = [s.id if hasattr(s, 'id') else str(s) for s in sessions_response.sessions]
        elif isinstance(sessions_response, list):
            # Response is already a list of sessions
            session_ids_to_fetch = [s.id if hasattr(s, 'id') else str(s) for s in sessions_response]
        else:
            # Try to iterate directly
            try:
                session_ids_to_fetch = [s.id if hasattr(s, 'id') else str(s) for s in list(sessions_response)]
            except Exception as e:
                logger.error(f"Cannot extract sessions from response type: {type(sessions_response)}, error: {e}")
                raise
        
        # Fetch full session details (with events) for each session ID
        for sid in session_ids_to_fetch:
            session = await session_service.get_session(
                app_name=APP_NAME, user_id=user_id, session_id=sid
            )
            if session:
                session_list.append(session)
        
        logger.info(f"Found {len(session_list)} session(s)")
        
        for session in session_list:
            # Extract session_id from Session object
            session_id = session.id if hasattr(session, 'id') else str(session)
            
            if session:
                message_count = 0
                last_message_preview = None
                created_at = None
                updated_at = None
                
                # Count events and get last message
                if hasattr(session, 'events') and session.events:
                    message_count = len(session.events)
                    
                    # Get last user message for preview
                    for event in reversed(session.events):
                        if hasattr(event, 'content') and event.content:
                            content = event.content
                            if content.role == "user" and content.parts:
                                for part in content.parts:
                                    if hasattr(part, 'text') and part.text:
                                        last_message_preview = part.text[:100]  # First 100 chars
                                        break
                                if last_message_preview:
                                    break
                
                # Try to get timestamps from session metadata if available
                if hasattr(session, 'created_at'):
                    created_at = str(session.created_at)
                if hasattr(session, 'updated_at'):
                    updated_at = str(session.updated_at)
                
                session_metadata_list.append(SessionMetadata(
                    session_id=session_id,
                    user_id=user_id,
                    created_at=created_at,
                    updated_at=updated_at,
                    message_count=message_count,
                    last_message_preview=last_message_preview or "No messages"
                ))
        
        logger.info(f"Successfully retrieved {len(session_metadata_list)} sessions for user_id={user_id}")
        return SessionListResponse(sessions=session_metadata_list)
        
    except Exception as e:
        logger.error(f"Error in /sessions endpoint: {str(e)}")
        logger.error(f"Exception type: {type(e).__name__}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error listing sessions: {str(e)}")


@api_router.delete("/session/{user_id}/{session_id}")
async def delete_session(user_id: str, session_id: str):
    """
    Delete a specific session.
    """
    try:
        logger.info(f"Received request to delete session: user_id={user_id}, session_id={session_id}")
        await session_service.delete_session(
            app_name=APP_NAME, user_id=user_id, session_id=session_id
        )
        logger.info(f"Successfully deleted session: user_id={user_id}, session_id={session_id}")
        return {"message": "Session deleted successfully"}
    except Exception as e:
        logger.error(f"Error in /session delete endpoint: {str(e)}")
        logger.error(f"Exception type: {type(e).__name__}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error deleting session: {str(e)}")


# ============================================================================
# WORKFLOW ENDPOINTS
# ============================================================================

class WorkflowRequest(BaseModel):
    user_id: Optional[str] = "default_user"
    session_id: Optional[str] = None


from fastapi.responses import StreamingResponse
import json
import asyncio


@api_router.post("/workflow/data-quality")
async def run_data_quality_workflow_stream(request: WorkflowRequest):
    """
    Execute Data Quality Assurance Workflow with Server-Sent Events streaming.
    
    Returns a stream of events showing real-time progress as agents execute.
    """
    try:
        # Generate unique session ID if not provided
        import uuid
        session_id = request.session_id or f"workflow_dq_{uuid.uuid4().hex[:8]}"
        user_id = request.user_id
        
        logger.info(f"Starting Data Quality Workflow: user_id={user_id}, session_id={session_id}")
        
        async def event_generator():
            """Generate Server-Sent Events from workflow execution"""
            try:
                # Create or get session
                session = await session_service.get_session(
                    app_name=APP_NAME, user_id=user_id, session_id=session_id
                )
                if session is None:
                    logger.info(f"Creating new workflow session: {session_id}")
                    session = await session_service.create_session(
                        app_name=APP_NAME,
                        user_id=user_id,
                        session_id=session_id,
                        state={"workflow_type": "data_quality"}
                    )
                
                # Send initial event
                yield f"data: {json.dumps({'type': 'start', 'message': 'Workflow starting...', 'session_id': session_id})}\n\n"
                
                # Create initial user message
                user_content = Content(
                    role="user",
                    parts=[Part(text="Execute data quality assurance checks on the ecommerce database")]
                )
                
                # Run workflow and stream events
                async for event in workflow_runner.run_async(
                    user_id=user_id,
                    session_id=session_id,
                    new_message=user_content
                ):
                    # Extract event details
                    event_data = {
                        'type': 'progress',
                        'agent': event.author if hasattr(event, 'author') else 'unknown',
                        'message': '',
                        'is_final': event.is_final_response() if hasattr(event, 'is_final_response') else False
                    }
                    
                    # Extract message content
                    if hasattr(event, 'content') and event.content:
                        if hasattr(event.content, 'parts') and event.content.parts:
                            for part in event.content.parts:
                                if hasattr(part, 'text') and part.text:
                                    event_data['message'] = part.text
                                    break
                    
                    # Send event to client
                    if event_data['message']:
                        logger.debug(f"Streaming event from {event_data['agent']}: {event_data['message'][:100]}...")
                        yield f"data: {json.dumps(event_data)}\n\n"
                    
                    # Small delay to prevent overwhelming the client
                    await asyncio.sleep(0.01)
                
                # Get final results from session state
                final_session = await session_service.get_session(
                    app_name=APP_NAME, user_id=user_id, session_id=session_id
                )
                
                final_report = final_session.state.get("data_quality_report", "Report not generated")
                null_results = final_session.state.get("null_check_results", "No results")
                integrity_results = final_session.state.get("integrity_check_results", "No results")
                business_results = final_session.state.get("business_rule_results", "No results")
                
                # Send final complete event with all results
                complete_event = {
                    'type': 'complete',
                    'message': 'Workflow completed successfully',
                    'session_id': session_id,
                    'data': {
                        'report': final_report,
                        'null_check': null_results,
                        'integrity_check': integrity_results,
                        'business_rules': business_results
                    }
                }
                yield f"data: {json.dumps(complete_event)}\n\n"
                
                logger.info(f"Data Quality Workflow completed: session_id={session_id}")
                
            except Exception as e:
                logger.error(f"Error in workflow execution: {str(e)}")
                logger.error(f"Traceback:\n{traceback.format_exc()}")
                error_event = {
                    'type': 'error',
                    'message': f"Workflow error: {str(e)}"
                }
                yield f"data: {json.dumps(error_event)}\n\n"
        
        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no"  # Disable nginx buffering
            }
        )
        
    except Exception as e:
        logger.error(f"Error in /workflow/data-quality endpoint: {str(e)}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error starting workflow: {str(e)}")


@api_router.post("/workflow/inventory-health")
async def run_inventory_health_workflow_stream(request: WorkflowRequest):
    """
    Execute Inventory Health Monitor Workflow with Server-Sent Events streaming.
    
    Returns a stream of events showing real-time progress as agents execute.
    """
    try:
        # Generate unique session ID if not provided
        import uuid
        session_id = request.session_id or f"workflow_ih_{uuid.uuid4().hex[:8]}"
        user_id = request.user_id
        
        logger.info(f"Starting Inventory Health Workflow: user_id={user_id}, session_id={session_id}")
        
        async def event_generator():
            """Generate Server-Sent Events from workflow execution"""
            try:
                # Create or get session
                session = await session_service.get_session(
                    app_name=APP_NAME, user_id=user_id, session_id=session_id
                )
                if session is None:
                    logger.info(f"Creating new workflow session: {session_id}")
                    session = await session_service.create_session(
                        app_name=APP_NAME,
                        user_id=user_id,
                        session_id=session_id,
                        state={"workflow_type": "inventory_health"}
                    )
                
                # Send initial event
                yield f"data: {json.dumps({'type': 'start', 'message': 'Workflow starting...', 'session_id': session_id})}\n\n"
                
                # Create initial user message
                user_content = Content(
                    role="user",
                    parts=[Part(text="Analyze inventory health including stock levels, pricing issues, and sales performance")]
                )
                
                # Run workflow and stream events
                async for event in inventory_workflow_runner.run_async(
                    user_id=user_id,
                    session_id=session_id,
                    new_message=user_content
                ):
                    # Extract event details
                    event_data = {
                        'type': 'progress',
                        'agent': event.author if hasattr(event, 'author') else 'unknown',
                        'message': '',
                        'is_final': event.is_final_response() if hasattr(event, 'is_final_response') else False
                    }
                    
                    # Extract message content
                    if hasattr(event, 'content') and event.content:
                        if hasattr(event.content, 'parts') and event.content.parts:
                            for part in event.content.parts:
                                if hasattr(part, 'text') and part.text:
                                    event_data['message'] = part.text
                                    break
                    
                    # Send event to client
                    if event_data['message']:
                        logger.debug(f"Streaming event from {event_data['agent']}: {event_data['message'][:100]}...")
                        yield f"data: {json.dumps(event_data)}\n\n"
                    
                    # Small delay to prevent overwhelming the client
                    await asyncio.sleep(0.01)
                
                # Get final results from session state
                final_session = await session_service.get_session(
                    app_name=APP_NAME, user_id=user_id, session_id=session_id
                )
                
                stock_results = final_session.state.get("stock_analysis_results", "No results")
                pricing_results = final_session.state.get("pricing_analysis_results", "No results")
                sales_results = final_session.state.get("sales_performance_results", "No results")
                action_plan = final_session.state.get("inventory_action_plan", "Action plan not generated")
                
                # Send final complete event with all results
                # Use action_plan as the primary report (it's the consolidated markdown report)
                complete_event = {
                    'type': 'complete',
                    'message': 'Workflow completed successfully',
                    'session_id': session_id,
                    'data': {
                        'report': action_plan,
                        'action_plan': action_plan,
                        'stock_analysis': stock_results,
                        'pricing_analysis': pricing_results,
                        'sales_performance': sales_results
                    }
                }
                yield f"data: {json.dumps(complete_event)}\n\n"
                
                logger.info(f"Inventory Health Workflow completed: session_id={session_id}")
                
            except Exception as e:
                logger.error(f"Error in workflow execution: {str(e)}")
                logger.error(f"Traceback:\n{traceback.format_exc()}")
                error_event = {
                    'type': 'error',
                    'message': f"Workflow error: {str(e)}"
                }
                yield f"data: {json.dumps(error_event)}\n\n"
        
        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no"  # Disable nginx buffering
            }
        )
        
    except Exception as e:
        logger.error(f"Error in /workflow/inventory-health endpoint: {str(e)}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error starting workflow: {str(e)}")


@api_router.post("/workflow/order-anomaly")
async def run_order_anomaly_workflow_stream(request: WorkflowRequest):
    """
    Execute Order Anomaly Detection & Fraud Prevention Workflow with Server-Sent Events streaming.
    
    Returns a stream of events showing real-time progress as agents execute.
    """
    try:
        # Generate unique session ID if not provided
        import uuid
        session_id = request.session_id or f"workflow_oa_{uuid.uuid4().hex[:8]}"
        user_id = request.user_id
        
        logger.info(f"Starting Order Anomaly Workflow: user_id={user_id}, session_id={session_id}")
        
        async def event_generator():
            """Generate Server-Sent Events from workflow execution"""
            try:
                # Create or get session
                session = await session_service.get_session(
                    app_name=APP_NAME, user_id=user_id, session_id=session_id
                )
                if session is None:
                    logger.info(f"Creating new workflow session: {session_id}")
                    session = await session_service.create_session(
                        app_name=APP_NAME,
                        user_id=user_id,
                        session_id=session_id,
                        state={"workflow_type": "order_anomaly"}
                    )
                
                # Send initial event
                yield f"data: {json.dumps({'type': 'start', 'message': 'Workflow starting...', 'session_id': session_id})}\n\n"
                
                # Create initial user message
                user_content = Content(
                    role="user",
                    parts=[Part(text="Analyze orders for anomalies including fraud patterns, calculation errors, and status issues")]
                )
                
                # Run workflow and stream events
                async for event in order_anomaly_workflow_runner.run_async(
                    user_id=user_id,
                    session_id=session_id,
                    new_message=user_content
                ):
                    # Extract event details
                    event_data = {
                        'type': 'progress',
                        'agent': event.author if hasattr(event, 'author') else 'unknown',
                        'message': '',
                        'is_final': event.is_final_response() if hasattr(event, 'is_final_response') else False
                    }
                    
                    # Extract message content
                    if hasattr(event, 'content') and event.content:
                        if hasattr(event.content, 'parts') and event.content.parts:
                            for part in event.content.parts:
                                if hasattr(part, 'text') and part.text:
                                    event_data['message'] = part.text
                                    break
                    
                    # Send event to client
                    if event_data['message']:
                        logger.debug(f"Streaming event from {event_data['agent']}: {event_data['message'][:100]}...")
                        yield f"data: {json.dumps(event_data)}\n\n"
                    
                    # Small delay to prevent overwhelming the client
                    await asyncio.sleep(0.01)
                
                # Get final results from session state
                final_session = await session_service.get_session(
                    app_name=APP_NAME, user_id=user_id, session_id=session_id
                )
                
                fraud_results = final_session.state.get("fraud_detection_results", "No results")
                calculation_results = final_session.state.get("calculation_validation_results", "No results")
                status_results = final_session.state.get("status_anomaly_results", "No results")
                risk_classification = final_session.state.get("risk_classification_results", "No classification")
                remediation_results = final_session.state.get("auto_remediation_results", "No remediation applied")
                
                # Send final complete event with all results
                # Use risk_classification as the primary report (it's the consolidated markdown report)
                complete_event = {
                    'type': 'complete',
                    'message': 'Workflow completed successfully',
                    'session_id': session_id,
                    'data': {
                        'report': risk_classification,
                        'risk_classification': risk_classification,
                        'fraud_detection': fraud_results,
                        'calculation_validation': calculation_results,
                        'status_anomaly': status_results,
                        'auto_remediation': remediation_results
                    }
                }
                yield f"data: {json.dumps(complete_event)}\n\n"
                
                logger.info(f"Order Anomaly Workflow completed: session_id={session_id}")
                
            except Exception as e:
                logger.error(f"Error in workflow execution: {str(e)}")
                logger.error(f"Traceback:\n{traceback.format_exc()}")
                error_event = {
                    'type': 'error',
                    'message': f"Workflow error: {str(e)}"
                }
                yield f"data: {json.dumps(error_event)}\n\n"
        
        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no"  # Disable nginx buffering
            }
        )
        
    except Exception as e:
        logger.error(f"Error in /workflow/order-anomaly endpoint: {str(e)}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error starting workflow: {str(e)}")


@api_router.post("/workflow/customer-insight")
async def run_customer_insight_workflow_stream(request: WorkflowRequest):
    """
    Execute Customer Insight & Segmentation Engine Workflow with Server-Sent Events streaming.
    
    Returns a stream of events showing real-time progress as agents execute.
    """
    try:
        # Generate unique session ID if not provided
        import uuid
        session_id = request.session_id or f"workflow_ci_{uuid.uuid4().hex[:8]}"
        user_id = request.user_id
        
        logger.info(f"Starting Customer Insight Workflow: user_id={user_id}, session_id={session_id}")
        
        async def event_generator():
            """Generate Server-Sent Events from workflow execution"""
            try:
                # Create or get session
                session = await session_service.get_session(
                    app_name=APP_NAME, user_id=user_id, session_id=session_id
                )
                if session is None:
                    logger.info(f"Creating new workflow session: {session_id}")
                    session = await session_service.create_session(
                        app_name=APP_NAME,
                        user_id=user_id,
                        session_id=session_id,
                        state={"workflow_type": "customer_insight"}
                    )
                
                # Send initial event
                yield f"data: {json.dumps({'type': 'start', 'message': 'Workflow starting...', 'session_id': session_id})}\n\n"
                
                # Create initial user message
                user_content = Content(
                    role="user",
                    parts=[Part(text="Analyze customer insights including purchase history, reviews, behavior, segmentation, and generate personalized recommendations and campaigns")]
                )
                
                # Run workflow and stream events
                async for event in customer_insight_workflow_runner.run_async(
                    user_id=user_id,
                    session_id=session_id,
                    new_message=user_content
                ):
                    # Extract event details
                    event_data = {
                        'type': 'progress',
                        'agent': event.author if hasattr(event, 'author') else 'unknown',
                        'message': '',
                        'is_final': event.is_final_response() if hasattr(event, 'is_final_response') else False
                    }
                    
                    # Extract message content
                    if hasattr(event, 'content') and event.content:
                        if hasattr(event.content, 'parts') and event.content.parts:
                            for part in event.content.parts:
                                if hasattr(part, 'text') and part.text:
                                    event_data['message'] = part.text
                                    break
                    
                    # Send event to client
                    if event_data['message']:
                        logger.debug(f"Streaming event from {event_data['agent']}: {event_data['message'][:100]}...")
                        yield f"data: {json.dumps(event_data)}\n\n"
                    
                    # Small delay to prevent overwhelming the client
                    await asyncio.sleep(0.01)
                
                # Get final results from session state
                final_session = await session_service.get_session(
                    app_name=APP_NAME, user_id=user_id, session_id=session_id
                )
                
                order_history = final_session.state.get("order_history_analysis", "No results")
                review_analysis = final_session.state.get("review_analysis", "No results")
                behavior_analysis = final_session.state.get("behavior_analysis", "No results")
                value_segmentation = final_session.state.get("value_segmentation", "No segmentation")
                engagement_segmentation = final_session.state.get("engagement_segmentation", "No segmentation")
                recommendations = final_session.state.get("personalized_recommendations", "No recommendations")
                campaigns = final_session.state.get("campaign_plans", "No campaign plans")
                
                # Send final complete event with all results
                # Use campaign_plans as the primary report (it's the consolidated markdown report)
                complete_event = {
                    'type': 'complete',
                    'message': 'Workflow completed successfully',
                    'session_id': session_id,
                    'data': {
                        'report': campaigns,
                        'campaign_plans': campaigns,
                        'personalized_recommendations': recommendations,
                        'value_segmentation': value_segmentation,
                        'engagement_segmentation': engagement_segmentation,
                        'order_history': order_history,
                        'review_analysis': review_analysis,
                        'behavior_analysis': behavior_analysis
                    }
                }
                yield f"data: {json.dumps(complete_event)}\n\n"
                
                logger.info(f"Customer Insight Workflow completed: session_id={session_id}")
                
            except Exception as e:
                logger.error(f"Error in workflow execution: {str(e)}")
                logger.error(f"Traceback:\n{traceback.format_exc()}")
                error_event = {
                    'type': 'error',
                    'message': f"Workflow error: {str(e)}"
                }
                yield f"data: {json.dumps(error_event)}\n\n"
        
        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no"  # Disable nginx buffering
            }
        )
        
    except Exception as e:
        logger.error(f"Error in /workflow/customer-insight endpoint: {str(e)}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error starting workflow: {str(e)}")


# ============================================================================
# Report Persistence Endpoints
# ============================================================================

class ReportSaveRequest(BaseModel):
    report_id: Optional[str] = None  # If provided, update existing report
    name: str
    nodes: list
    edges: list
    user_id: str
    session_id: str


class ReportListResponse(BaseModel):
    reports: list


@api_router.post("/reports/save")
async def save_report(request: ReportSaveRequest):
    """
    Save a report layout to the database.
    Stores the React Flow nodes, edges, and metadata in dedicated PostgreSQL tables.
    """
    try:
        # Use database persistence service
        report_id = await report_persistence.save_report({
            "report_id": request.report_id,
            "name": request.name,
            "nodes": request.nodes,
            "edges": request.edges,
            "user_id": request.user_id,
            "session_id": request.session_id,
        })
        
        logger.info(f"Saved report to database: report_id={report_id}, user_id={request.user_id}")

        return {
            "status": "success",
            "report_id": report_id,
            "message": f"Report '{request.name}' saved successfully",
        }

    except Exception as e:
        logger.error(f"Error saving report: {str(e)}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error saving report: {str(e)}")


# New Reporting endpoints and models
class ReportingValidateRequest(BaseModel):
    query: str
    user_id: Optional[str] = "default_user"
    session_id: Optional[str] = None
    max_preview_rows: Optional[int] = 10


class ReportingValidateResponse(BaseModel):
    valid: bool
    message: Optional[str] = None
    sql: Optional[str] = None
    preview_rows: list[dict] = []
    columns: list[str] = []


class ReportingExecuteRequest(BaseModel):
    sql: str
    user_id: Optional[str] = "default_user"
    session_id: Optional[str] = None
    limit: Optional[int] = 100


class ReportingExecuteResponse(BaseModel):
    chartType: Optional[str] = "bar"
    xAxis: Optional[str] = None
    yAxis: Optional[str] = None
    query: Optional[str] = None
    chartData: list[dict] = []


@api_router.post("/reporting/validate", response_model=ReportingValidateResponse)
async def reporting_validate(request: ReportingValidateRequest):
    """
    Validate a natural language or SQL query by calling the reporting agent.
    Returns whether the query is valid, a translated SQL, and a small preview of rows.
    """
    try:
        logger.info(f"Received reporting.validate request for user_id={request.user_id}")
        # Run the reporting agent
        from google.genai.types import Content, Part
        user_content = Content(role="user", parts=[Part(text=request.query)])
        final_json = None
        # Prefer using local helper validate_query_with_agent when available
        try:
            from reporting_agent.agent import validate_query_with_agent
            parsed = validate_query_with_agent(request.query, max_preview=request.max_preview_rows)
            final_json = parsed
        except Exception:
            final_json = None

        if final_json is None:
            # Fallback to runner if helper not available
            async for event in reporting_runner.run_async(
                user_id=request.user_id, session_id=request.session_id, new_message=user_content
            ):
                if event.is_final_response() and event.content and event.content.parts:
                    text = event.content.parts[0].text
                    # Agent might return a fenced JSON block; try to extract it
                    import re, json
                    m = re.search(r"```json\n([\s\S]*?)\n```", text)
                    json_text = m.group(1) if m else text
                    try:
                        parsed = json.loads(json_text)
                        final_json = parsed
                    except Exception:
                        # If parsing fails, try to find inline JSON object
                        try:
                            parsed = json.loads(text)
                            final_json = parsed
                        except Exception:
                            final_json = {"valid": False, "message": "Agent did not return valid JSON"}

        if final_json is None:
            return ReportingValidateResponse(valid=False, message="No response from reporting agent")

        # Normalize response
        valid = bool(final_json.get("valid", False))
        message = final_json.get("message")
        sql = final_json.get("sql")
        preview_rows = final_json.get("preview_rows", []) or []
        columns = list(preview_rows[0].keys()) if preview_rows else []

        return ReportingValidateResponse(valid=valid, message=message, sql=sql, preview_rows=preview_rows, columns=columns)

    except Exception as e:
        logger.error(f"Error in reporting.validate endpoint: {str(e)}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/reporting/execute", response_model=ReportingExecuteResponse)
async def reporting_execute(request: ReportingExecuteRequest):
    """
    Execute a saved SQL (read-only) and return chart JSON for frontend consumption.
    """
    try:
        logger.info(f"Executing reporting SQL for user_id={request.user_id}")
        sql = request.sql.strip()
        # Basic safety checks: only allow SELECT statements
        import re
        if not re.match(r"(?i)^\s*select\b", sql):
            raise HTTPException(status_code=400, detail="Only SELECT queries are allowed for reporting execute")

        # Ensure LIMIT is applied to avoid huge results
        if re.search(r"(?i)\blimit\b", sql) is None:
            sql = f"{sql} LIMIT {int(request.limit or 100)}"

        # Use the sql_agent tools via reporting_runner's tools if possible
        # Fallback: try to run through sql_agent via Runner or toolbox tool
        from toolbox_core import ToolboxSyncClient
        toolbox = ToolboxSyncClient("https://toolbox-31621698983.us-central1.run.app")
        tools = toolbox.load_toolset('ecommerce-toolset')

        # Find a query execution tool in tools
        exec_tool = None
        for t in tools:
            if hasattr(t, 'name') and 'query' in t.name.lower():
                exec_tool = t
                break

        rows = []
        if exec_tool:
            logger.info("Using toolbox query tool to execute SQL")
            result = exec_tool.run({'sql': sql})
            # The tool may return JSON string or a list of rows
            try:
                import json
                rows = json.loads(result) if isinstance(result, str) else result
            except Exception:
                # If tool returns string lines, try to parse CSV-like
                rows = result
        else:
            # No toolbox tool found - return empty
            logger.warning("No exec tool found in toolbox; returning empty results")
            rows = []

        # Build response matching ChartNode expectations
        chart_data = rows or []
        # default chart config - leave axes empty for user to select
        return ReportingExecuteResponse(chartType="bar", xAxis=None, yAxis=None, query=sql, chartData=chart_data)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error executing reporting SQL: {str(e)}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/reports/list")
async def list_reports(user_id: str, session_id: str = None):
    """
    List all saved reports for a user from the database.
    """
    try:
        # Use database persistence service
        report_list = await report_persistence.list_reports(user_id)

        logger.info(f"Listed {len(report_list)} reports for user_id={user_id}")

        return {"reports": report_list}

    except Exception as e:
        logger.error(f"Error listing reports: {str(e)}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error listing reports: {str(e)}")


# Execute all charts in a report with SSE stream
@api_router.get("/reports/{report_id}/execute")
async def execute_report(report_id: str, user_id: str, session_id: str):
    """
    Execute all charts in a report and return results as key-value pairs.
    Response format: { chart_id: chartData, chart_id2: chartData2, ... }
    """
    try:
        # Load report from database
        report = await report_persistence.load_report(report_id)
        if not report:
            raise HTTPException(status_code=404, detail=f"Report not found: {report_id}")
        
        # Get nodes from report
        nodes = report.get("nodes", [])

        # Build ordered list of chart nodes to execute for this report
        # Filter for 'chart' type nodes that have a query
        charts_to_run = [
            node for node in nodes 
            if node.get("type") == "chart" and node.get("data", {}).get("query")
        ]

        # Execute all charts and collect results
        results = {}
        errors = {}
        
        for node in charts_to_run:
            node_id = node.get("id")
            node_data = node.get("data", {})
            sql = node_data.get("query", "").strip()
            
            logger.info(f"Chart {node_id} query: '{sql[:100]}...' (length: {len(sql)})")
            
            if not sql:
                errors[node_id] = "No query defined for chart"
                continue
            
            try:
                # Validate SQL before execution
                import re
                if not re.match(r"(?i)^\s*select\b", sql):
                    logger.error(f"Non-SELECT query for chart {node_id}: '{sql[:100]}'")
                    errors[node_id] = "Only SELECT queries are allowed"
                    continue
                
                logger.info(f"Executing SELECT query for chart {node_id}")
                
                # Call reporting_execute handler internally
                from pydantic import BaseModel
                class ExecReq(BaseModel):
                    sql: str
                    user_id: str
                    session_id: str
                    limit: int = 100
                
                exec_req = ExecReq(sql=sql, user_id=user_id, session_id=session_id, limit=100)
                result = await reporting_execute(exec_req)
                results[node_id] = result.chartData
                logger.info(f"Successfully executed chart {node_id}: got {len(result.chartData)} rows")
            except HTTPException as he:
                logger.error(f"HTTP error executing chart {node_id}: {he.detail}")
                errors[node_id] = he.detail
            except Exception as e:
                logger.error(f"Error executing chart {node_id}: {str(e)}")
                logger.error(f"Traceback:\n{traceback.format_exc()}")
                errors[node_id] = str(e)
        
        return {
            "status": "success",
            "report_id": report_id,
            "data": results,
            "errors": errors if errors else None
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error executing report: {str(e)}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/reports/{report_id}")
async def get_report(report_id: str, user_id: str, session_id: str = None):
    """
    Load a specific report by ID from the database.
    """
    try:
        # Use database persistence service
        report = await report_persistence.load_report(report_id)
        
        if not report:
            raise HTTPException(status_code=404, detail=f"Report not found: {report_id}")
        
        logger.info(f"Loaded report: report_id={report_id}, user_id={user_id}")
        
        return report
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error loading report: {str(e)}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error loading report: {str(e)}")


@api_router.delete("/reports/{report_id}")
async def delete_report(report_id: str, user_id: str, session_id: str = None):
    """
    Delete a saved report from the database.
    """
    try:
        # Use database persistence service
        deleted = await report_persistence.delete_report(report_id, user_id)
        
        if not deleted:
            raise HTTPException(status_code=404, detail=f"Report not found: {report_id}")
        
        logger.info(f"Deleted report: report_id={report_id}, user_id={user_id}")
        
        return {
            "status": "success",
            "message": f"Report deleted successfully"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting report: {str(e)}")
        logger.error(f"Traceback:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error deleting report: {str(e)}")


# ============================================================================
# Mount API Router at /api prefix
# ============================================================================
# All API routes are now accessible under /api prefix (e.g., /api/health, /api/chat)
app.include_router(api_router, prefix="/api")
logger.info("API router mounted at /api prefix")

# Add a root-level health check for container health checks (bypasses /api prefix)
@app.get("/health")
async def root_health_check():
    """Root-level health check endpoint for container orchestration."""
    return {"status": "healthy"}


# ============================================================================
# Static File Serving (Must be mounted AFTER all API routes)
# ============================================================================
# Mount static files for serving the React frontend
# This must be done AFTER all API route definitions to prevent route conflicts
from fastapi.staticfiles import StaticFiles
from pathlib import Path

static_dir = os.getenv("STATIC_FILES_DIR", "/app/static")
static_path = Path(static_dir)

if static_path.exists() and static_path.is_dir():
    logger.info(f"Mounting static files from {static_dir}")
    # html=True enables SPA routing - serves index.html for all non-file paths
    # This allows React Router to handle client-side routing
    app.mount("/", StaticFiles(directory=static_dir, html=True), name="static")
    logger.info("Static files mounted successfully - frontend will be served at /")
else:
    logger.warning(f"Static directory not found: {static_dir}")
    logger.warning("Running in API-only mode - frontend will not be available")


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8000"))
    logger.info(f"Starting server on port {port}")
    uvicorn.run(app, host="0.0.0.0", port=port)

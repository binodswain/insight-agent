# main.py

from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from coordinator_agent.agent import coordinator_agent
from google.genai.types import Content, Part
from schema_service import SchemaService
# from opentelemetry import trace
# from opentelemetry.exporter.cloud_trace import CloudTraceSpanExporter
# from opentelemetry.sdk.trace import export
# from opentelemetry.sdk.trace import TracerProvider
import os
from dotenv import load_dotenv

# Load environment variables from .env file (checks root first, then sql_agent)
load_dotenv()  # This will look for .env in current directory
load_dotenv(os.path.join(os.path.dirname(__file__), 'sql_agent', '.env'))  # Also check sql_agent directory

APP_NAME = "insights_api"
USER_ID = "u_123"
SESSION_ID = "s_123"

# Telemetry commented out for now
# provider = TracerProvider()
# processor = export.BatchSpanProcessor(
#     CloudTraceSpanExporter(project_id="hackathon-476317")
# )
# provider.add_span_processor(processor)
# trace.set_tracer_provider(provider)

session_service = InMemorySessionService()
runner = Runner(agent=coordinator_agent, app_name=APP_NAME, session_service=session_service)
schema_service = SchemaService()


async def main():
    session = await session_service.get_session(
        app_name=APP_NAME, user_id=USER_ID, session_id=SESSION_ID
    )
    if session is None:
        # Fetch database schema summary for context
        try:
            schema_summary = await schema_service.get_schema_summary()
            initial_state = {
                "database_schema": schema_summary,
                "schema_loaded": True
            }
        except Exception as e:
            # If schema fetch fails, create session without schema context
            print(f"Warning: Could not fetch schema for session context: {e}")
            initial_state = {
                "schema_loaded": False,
                "schema_error": str(e)
            }
        
        session = await session_service.create_session(
            app_name=APP_NAME, 
            user_id=USER_ID, 
            session_id=SESSION_ID,
            state=initial_state
        )

    user_content = Content(
        role="user", parts=[Part(text="What are the top 5 products by sales?")]
    )

    final_response_content = "No response"
    async for event in runner.run_async(
        user_id=USER_ID, session_id=SESSION_ID, new_message=user_content
    ):
        if event.is_final_response() and event.content and event.content.parts:
            final_response_content = event.content.parts[0].text

    print(final_response_content)


if __name__ == "__main__":
    import asyncio

    asyncio.run(main())

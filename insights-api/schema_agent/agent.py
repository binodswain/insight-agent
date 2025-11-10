from google.adk.agents.llm_agent import Agent
from .output_schema import ERSchema
import datetime
import sys
import os

# Add parent directory to path for tools import
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import the instruction prompt from the instructions module. Use a
# relative import when used as a package, and fall back to a plain import
# when running in a different context.
try:
    from .instructions import return_instructions_root
except Exception:
    from instructions import return_instructions_root

# Import custom schema tools
try:
    from tools.schema_tools import (
        get_database_schema,
        list_database_tables,
        get_table_relationships
    )
except ImportError:
    try:
        from ..tools.schema_tools import (
            get_database_schema,
            list_database_tables,
            get_table_relationships
        )
    except ImportError:
        # Fallback: try toolbox if custom tools not available
        from toolbox_core import ToolboxSyncClient
        toolbox = ToolboxSyncClient("https://toolbox-31621698983.us-central1.run.app")
        tools = toolbox.load_toolset('pg-toolset')
        get_database_schema = None
        list_database_tables = None
        get_table_relationships = None

# Use custom schema tools instead of external toolbox
# These tools directly query the database via SchemaService
if get_database_schema is not None:
    tools = [
        get_database_schema,
        list_database_tables,
        get_table_relationships
    ]
# else: tools is already set from toolbox fallback

# Schema-focused agent with Pydantic output schema enforcement
# Note: This agent is now a subagent of coordinator_agent
root_agent = Agent(
    model='gemini-2.5-pro',
    name='schema_agent',
    description='Inspects database schema and generates sample queries in natural language English.',
    instruction=return_instructions_root(),
    tools=tools,
    output_schema=ERSchema,
)

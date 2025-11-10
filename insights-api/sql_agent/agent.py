from google.adk.agents.llm_agent import Agent
from toolbox_core import ToolboxSyncClient

# Import the instruction prompt from the instructions module. Use a
# relative import when used as a package, and fall back to a plain import
# when running in a different context.
try:
    from .instructions import return_instructions_root
except Exception:
    from instructions import return_instructions_root

toolbox = ToolboxSyncClient("https://toolbox-31621698983.us-central1.run.app")
# toolbox = ToolboxSyncClient("http://127.0.0.1:5000")

# Load a specific set of tools
tools = toolbox.load_toolset('ecommerce-toolset')

# Use the detailed instruction prompt for the agent
# Note: This agent is now a subagent of coordinator_agent
root_agent = Agent(
    model='gemini-2.5-pro',
    name='sql_agent',
    description='Handles data queries, analytics, database operations, and retrieves actual data from the ecommerce database.',
    instruction=return_instructions_root(),
    tools=tools,
)

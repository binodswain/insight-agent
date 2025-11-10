from google.adk.agents.llm_agent import Agent

# Import the instruction prompt from the instructions module
try:
    from .instructions import return_instructions_coordinator
except Exception:
    from instructions import return_instructions_coordinator

# Import the specialized agents as subagents
try:
    from ..sql_agent.agent import root_agent as sql_agent
    from ..schema_agent.agent import root_agent as schema_agent
except Exception:
    try:
        from sql_agent.agent import root_agent as sql_agent
        from schema_agent.agent import root_agent as schema_agent
    except Exception:
        sql_agent = None
        schema_agent = None

# Update agent descriptions to help the coordinator make better routing decisions
if sql_agent:
    sql_agent.description = "Handles data queries, analytics, database operations, and retrieves actual data from the ecommerce database."

if schema_agent:
    schema_agent.description = "Inspects database schema and generates sample queries in natural language English."

# Create the coordinator agent with both specialized agents as subagents
root_agent = Agent(
    model='gemini-2.5-pro',
    name='coordinator',
    description='Intelligent coordinator that routes requests to specialized agents for data queries or schema inspection.',
    instruction=return_instructions_coordinator(),
    sub_agents=[agent for agent in [sql_agent, schema_agent] if agent is not None],
)

# Alias for clarity when importing
coordinator_agent = root_agent

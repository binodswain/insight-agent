from google.adk.agents.llm_agent import Agent
from toolbox_core import ToolboxSyncClient

# This agent will validate NL/SQL queries and produce a safe SELECT SQL plus a preview
# It uses the same toolbox ecommerce-toolset so it can call SQL execution tools if available.
try:
    from .instructions import reporting_instructions
except Exception:
    # Fallback if running as script
    def reporting_instructions():
        return """
        You are a reporting agent specialized in translating user requests into safe, read-only SQL
        suitable for visual reporting. Follow these rules and produce a JSON object as the final
        assistant message (either raw JSON or a fenced ```json ... ``` block).

        Rules:
        1) If the user provides a SQL query, validate it for safety (must be a single SELECT only).
        2) If the user provides natural language, translate it to a clear, efficient SELECT query.
        3) Never produce DML/DDL (INSERT/UPDATE/DELETE/CREATE/ALTER/DROP/etc.). If requested, refuse
           and return {"valid": false, "message": "Only read-only SELECT queries are allowed."}.
        4) Do not return or reference sensitive columns (password, ssn, token, secret). If such columns
           are required by the user's request, return valid=false and explain.
        5) When providing a preview of results, always include a LIMIT clause (e.g., LIMIT 10).

        Output schema (final assistant message must be parseable JSON matching this):
        {
          "valid": true|false,
          "message": "human readable message",
          "sql": "SELECT ...",
          "preview_rows": [ {"col": val, ...}, ... ]
        }

        Example (Natural language -> SQL):
        User: "Top 10 products by revenue in the last 30 days"
        Assistant final JSON:
        {
          "valid": true,
          "message": "Translated to SQL and executed preview",
          "sql": "SELECT p.name AS product, SUM(oi.price * oi.quantity) AS revenue FROM order_items oi JOIN products p ON oi.product_id = p.id JOIN orders o ON oi.order_id = o.id WHERE o.created_at >= CURRENT_DATE - INTERVAL '30 days' GROUP BY p.name ORDER BY revenue DESC LIMIT 10",
          "preview_rows": [ {"product": "Widget A", "revenue": 12345.67}, ... ]
        }

        If translation is ambiguous, ask for clarification in the message and return valid=false with guidance.
        """

# Use the same toolbox service used by sql_agent to run read-only queries if available
toolbox = ToolboxSyncClient("https://toolbox-31621698983.us-central1.run.app")
# Load ecommerce tools; toolbox.load_toolset returns a dict-like object with tools
try:
    tools = toolbox.load_toolset('ecommerce-toolset')
except Exception:
    tools = []

# Provide a helper function the Runner can call to execute SQL using the toolbox query tool
def _execute_sql_preview(sql: str, max_rows: int = 10):
    exec_tool = None
    for t in tools:
        # tools may be dict or objects; try to inspect name or key
        name = getattr(t, 'name', None) or (t.get('name') if isinstance(t, dict) else None)
        if name and 'query' in name.lower():
            exec_tool = t
            break
    if exec_tool is None:
        return []

    try:
        # Some tools expose a run method
        if hasattr(exec_tool, 'run'):
            result = exec_tool.run({'sql': sql, 'limit': max_rows})
        elif hasattr(exec_tool, '__call__'):
            result = exec_tool({'sql': sql, 'limit': max_rows})
        else:
            result = None

        # Try to parse JSON string
        import json
        if isinstance(result, str):
            try:
                return json.loads(result)
            except Exception:
                return []
        return result or []
    except Exception:
        return []

# Wrap the agent with a simple handler function that can be called by Runner
reporting_agent = Agent(
    model='gemini-2.5-pro',
    name='reporting_agent',
    description='Validates chart/report queries (NL->SQL translation and read-only SQL validation).',
    instruction=reporting_instructions(),
    tools=tools,
)

# Expose helper for local use (non-runner invocation)
def validate_query_with_agent(text: str, max_preview: int = 10):
    import re, json

    # If the input looks like SQL, validate locally and run preview using toolbox
    if re.match(r"(?i)^\s*select\b", text.strip()):
        sql = text.strip()
        # Disallow multiple statements by rejecting semicolons (except within strings) - simple heuristic
        if ';' in sql.replace("''", "").replace('""', ''):
            return {"valid": False, "message": "Multiple statements are not allowed."}

        # Disallow dangerous keywords
        forbidden = [r"\binsert\b", r"\bupdate\b", r"\bdelete\b", r"\balter\b", r"\bdrop\b", r"\bcreate\b", r"\bgrant\b", r"\brevoke\b"]
        for kw in forbidden:
            if re.search(kw, sql, flags=re.IGNORECASE):
                return {"valid": False, "message": "Only read-only SELECT queries are allowed."}

        # Basic sensitive column check
        sensitive_cols = ["password", "ssn", "secret", "token"]
        if any(re.search(rf"\b{col}\b", sql, flags=re.IGNORECASE) for col in sensitive_cols):
            return {"valid": False, "message": "Query requests sensitive columns and is not allowed."}

        # Ensure LIMIT for preview
        if not re.search(r"(?i)\blimit\b", sql):
            preview_sql = f"{sql} LIMIT {max_preview}"
        else:
            preview_sql = sql

        preview = _execute_sql_preview(preview_sql, max_rows=max_preview)
        return {"valid": True, "message": "Validated SELECT query.", "sql": sql, "preview_rows": preview}

    # If not SQL, return None to let api_service fallback to runner-based NL->SQL translation
    return None


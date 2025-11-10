# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Insight Agent** is a full-stack AI-powered database analytics web application that combines:
- **Frontend**: React 19 with Vite for modern UI development
- **Backend**: FastAPI with Google Gemini AI agents for intelligent data analysis
- **Database**: PostgreSQL with ecommerce schema
- **Deployment**: Docker containerization for Cloud Run

The application enables users to explore ecommerce data through natural language queries, visualize database relationships, and run specialized analytics workflows.

## Architecture Overview

### High-Level Data Flow

```
React UI (Frontend)
    ↓ (HTTP/WebSocket)
FastAPI Backend (api_service.py)
    ↓
Agent Coordinator (routes queries)
    ├→ SQL Agent (executes queries)
    ├→ Schema Agent (generates ER diagrams)
    └→ Workflow Agents (specialized analysis)
        ↓
PostgreSQL Database
```

### Key Components

1. **Frontend** (`insights-app/`)
   - Main routing/layout: `App.jsx` (1058 lines)
   - Components: ERDiagram, Chat interfaces, Workflows
   - Styling: Tailwind CSS 4 + custom CSS
   - Build: Vite with hot module replacement

2. **Backend** (`insights-api/`)
   - API routes: `api_service.py` (1038 lines) with 15+ endpoints
   - Agents: Coordinator, SQL, Schema agents
   - Workflows: Data Quality, Inventory Health, Order Anomaly, Customer Insights
   - Database: PostgreSQL with ecommerce schema

3. **Agent Architecture** (Google ADK Framework)
   - **Coordinator Agent**: Routes user queries to appropriate sub-agents
   - **SQL Agent**: Executes database queries and retrieves data
   - **Schema Agent**: Generates database schema visualizations
   - **Workflow Agents**: Multi-agent orchestrators for complex analysis tasks
   - Uses `ToolboxSyncClient` to load SQL tools from remote toolbox service

4. **Workflows** (Specialized Multi-Agent Systems)
   - **Data Quality**: Null value detection, integrity checks, business rule validation
   - **Inventory Health**: Stock analysis, pricing issues, sales performance
   - **Order Anomaly**: Fraud detection, calculation validation, status anomalies
   - **Customer Insights**: Segmentation, behavior analysis, campaign recommendations
   - All workflows use parallel/sequential agent orchestration for scalability

## Common Development Commands

```bash
# Installation
make install                # Install backend + frontend
make install-backend        # Python dependencies only
make install-frontend       # Node dependencies only

# Development
make run-all               # Start both backend + frontend (hot-reload)
make run-dev               # Backend only with auto-reload
make run-frontend          # Frontend only with Vite dev server
make run-main              # Run backend main.py directly

# Testing & Maintenance
make test                  # Run pytest on insights-api/tests
make clean                 # Remove cache/compiled files

# Docker
make docker-build          # Build Docker image
make docker-up             # Start services with docker-compose
make docker-down           # Stop Docker services
make docker-logs           # View Docker logs (streaming)
make docker-restart        # Restart containers
make docker-rebuild        # Full rebuild + restart
```

## Key File Locations & Purposes

### Backend (`insights-api/`)

| File | Purpose |
|------|---------|
| `api_service.py` | Main FastAPI app with all API endpoints (1038 lines) |
| `coordinator_agent/agent.py` | Main agent that routes queries to sub-agents |
| `sql_agent/agent.py` | Executes SQL queries on PostgreSQL database |
| `schema_agent/agent.py` | Generates ER diagrams and schema analysis |
| `workflows/data_quality/agent.py` | Data quality workflow orchestrator |
| `workflows/inventory_health/agent.py` | Inventory analysis workflow |
| `workflows/order_anomaly/agent.py` | Order anomaly detection workflow |
| `workflows/customer_insight/agent.py` | Customer segmentation workflow |
| `requirements.txt` | Python dependencies |
| `main.py` | Development entry point |

### Frontend (`insights-app/`)

| File | Purpose |
|------|---------|
| `src/App.jsx` | Main component with routing, layout, chat sidebar (1058 lines) |
| `src/components/Workflow.jsx` | Data Quality workflow UI with markdown rendering |
| `src/components/InventoryHealthWorkflow.jsx` | Inventory analysis UI |
| `src/components/OrderAnomalyWorkflow.jsx` | Order anomaly UI |
| `src/components/CustomerInsightWorkflow.jsx` | Customer insights UI |
| `src/components/ERDiagram.jsx` | ER diagram visualization |
| `src/components/ChatHistory.jsx` | Conversation history browser |
| `package.json` | Frontend dependencies (React, Vite, TailwindCSS, etc.) |

### Database

| File | Purpose |
|------|---------|
| `ecommerce_schema.sql` | Full PostgreSQL schema with tables, relationships, indexes |
| `DATABASE_SCHEMA_REFERENCE.md` | Documentation of database structure |

## Development Workflow

### Running the Application

1. **Full-Stack Development**:
   ```bash
   make run-all
   ```
   - Backend: http://localhost:8000 (FastAPI with auto-reload)
   - Frontend: http://localhost:5173 (Vite dev server)
   - Logs appear in same terminal; use Ctrl+C to stop both

2. **Backend Only**:
   ```bash
   make run-dev
   ```
   - Backend API at http://localhost:8000
   - FastAPI docs at http://localhost:8000/docs

3. **Frontend Only**:
   ```bash
   make run-frontend
   ```
   - Frontend at http://localhost:5173

### Important API Endpoints

| Endpoint | Method | Purpose | Returns |
|----------|--------|---------|---------|
| `/chat` | POST | Send message to coordinator agent | Streamed text response |
| `/er-diagram` | GET | Get database ER diagram data | JSON with nodes/edges |
| `/chat/history/{session_id}` | GET | Load conversation history | List of messages |
| `/sessions/{user_id}` | GET | List all sessions for user | Session metadata |
| `/workflow/data-quality` | POST | Run data quality checks | Server-Sent Events stream |
| `/workflow/inventory-health` | POST | Analyze inventory health | Server-Sent Events stream |
| `/workflow/order-anomaly` | POST | Detect order anomalies | Server-Sent Events stream |
| `/workflow/customer-insight` | POST | Analyze customer insights | Server-Sent Events stream |

### Setting Up Environment

1. Copy environment template:
   ```bash
   cp insights-api/.env.example insights-api/.env
   ```

2. Add required variables in `insights-api/.env`:
   ```
   GOOGLE_API_KEY=your_google_gemini_api_key_here
   ```

3. Optional: PostgreSQL connection (uses local SQLite session store if not set)

## Key Technical Patterns

### 1. Google ADK Agent Architecture
- Agents are defined at module level using `google.adk.agents.LlmAgent`
- Use `ToolboxSyncClient` (NOT `ToolboxClient`) for module-level tool initialization
- Agents support tool calling, streaming responses, and hierarchical composition
- Workflow agents use `ParallelAgent` and sequential composition

### 2. Streaming Responses
- API endpoints use Server-Sent Events (SSE) for real-time progress updates
- Frontend reads stream using `fetch` with `ReadableStream` decoder
- Workflow endpoints stream JSON events with progress, completion, and error types

### 3. Markdown Support
- Frontend uses `react-markdown` with `remark-gfm` plugin
- All workflow reports support GitHub Flavored Markdown (tables, lists, code blocks)
- CSS styling for markdown in `Workflow.css` includes proper typography

### 4. Database Access
- Uses toolbox service for SQL tool execution
- Supports PostgreSQL queries through ADK tools
- Session management with DatabaseSessionService for persistence

## Debugging & Troubleshooting

### Common Issues

1. **Async/Await Error**: "coroutine was never awaited"
   - Use `ToolboxSyncClient` instead of `ToolboxClient` for agent definitions
   - Module-level agent initialization must use synchronous clients

2. **Port Already in Use**
   - Kill existing process: `pkill -f uvicorn`
   - Or use different port: `--port 8001`

3. **Vite Port Already in Use**
   - Vite automatically tries next ports (5173, 5174, 5175, etc.)
   - Or kill: `pkill -f vite`

4. **PostgreSQL Connection Issues**
   - Check `DATABASE_URL` environment variable
   - Ensure PostgreSQL is running locally or accessible via URL
   - Falls back to in-memory session storage if not configured

### Debug Mode

- Backend: Add `--reload` flag to uvicorn (already in `make run-dev`)
- Frontend: Vite dev server has built-in source maps and HMR
- Check logs: `make docker-logs` for Docker-based deployments

## Database Schema

The application uses an ecommerce schema with:
- **Tables**: `products`, `users`, `orders`, `order_items`, `categories`, `reviews`, `shopping_cart`, `cart_items`
- **Relationships**: Foreign keys between orders/users, order_items/orders, products/categories, etc.
- **Data Quality**: Workflows detect NULL values, referential integrity issues, business rule violations

Full schema reference available in `DATABASE_SCHEMA_REFERENCE.md`

## Deployment

### Docker Deployment

```bash
make docker-build      # Build image
make docker-up         # Start services
make docker-down       # Stop services
```

### Cloud Run Deployment

1. Build and push Docker image to Google Container Registry
2. Deploy to Cloud Run with environment variables
3. Database connection via Cloud SQL Proxy
4. Use `deploy-gcp.sh` script for automated deployment

## Testing

Run backend tests:
```bash
make test              # Runs pytest on insights-api/tests/
```

## Key Dependencies

### Frontend
- **React 19**: UI framework
- **Vite 7**: Build tool with HMR
- **React Router**: Navigation
- **React Markdown**: Markdown rendering with GitHub Flavored Markdown
- **Tailwind CSS 4**: Styling
- **React Flow 12**: ER diagram visualization
- **React Query 5**: Data fetching
- **Lucide Icons**: Icon library

### Backend
- **FastAPI**: Web framework
- **Google ADK**: AI agent development kit
- **Gemini 2.5 Flash Lite**: LLM model
- **ToolboxClient**: Tool service integration
- **PostgreSQL**: Database
- **Pydantic**: Data validation

## Recent Changes to Track

### Fixed Issues
1. **Async/Await Error in Workflows** (Nov 9, 2025)
   - Changed `ToolboxClient` to `ToolboxSyncClient` in all workflow agent files
   - Fixed 6 files: data_quality, inventory_health, order_anomaly, customer_insight, schema_agent, sql_agent
   - Issue: Module-level agent initialization can't use async coroutines

2. **Markdown Support Added** (Nov 9, 2025)
   - Added `react-markdown` and `remark-gfm` to frontend
   - Updated all 4 workflow components to render markdown
   - Added comprehensive CSS styling for markdown in `Workflow.css`
   - Supports tables, lists, code blocks, blockquotes, task lists, strikethrough

## Documentation Resources

- `DEVELOPER_QUICK_START.md`: 5-minute quick start guide
- `COMPREHENSIVE_CODEBASE_ANALYSIS.md`: Deep technical analysis
- `ARCHITECTURE_VISUAL.txt`: ASCII diagrams of system architecture
- `DATABASE_SCHEMA_REFERENCE.md`: Database schema documentation
- `AGENTS.md`: Agent implementation details
- `ANALYSIS_SUMMARY.md`: Navigation guide to all documentation

## MCP Servers Configured

The project uses Model Context Protocol servers for integration:
- `toolbox-mcp`: For accessing remote SQL toolbox service
- `docs-mcp`: For documentation fetching (Google ADK, LangChain, etc.)

Configuration in `.mcp.json`

## Important Notes for Future Development

1. **Always use `ToolboxSyncClient` for agent definitions** - Module-level code cannot use async functions
2. **Workflows are complex multi-agent systems** - Use ParallelAgent for concurrent checks, sequential composition for dependent steps
3. **Streaming is critical for UX** - All long-running workflows use SSE for real-time progress
4. **Markdown is now the report standard** - Agents should output markdown-formatted reports for better UI rendering
5. **Frontend hot-reload works well** - CSS and component changes show instantly in `make run-all`
6. **Session persistence is optional** - Falls back to in-memory storage if DATABASE_URL not set

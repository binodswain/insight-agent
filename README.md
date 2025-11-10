# Insights Application

An AI-powered database insights application with a React frontend and FastAPI backend, featuring ER diagram visualization and natural language SQL querying.

## 🚀 Quick Start

### Option 1: Docker (Recommended for Production)

Run both frontend and backend in a single container:

```bash
# 1. Set up environment variables
cp insights-api/.env.example insights-api/.env
# Edit insights-api/.env with your GOOGLE_API_KEY

# 2. Build and run
docker-compose up --build

# Access the application at http://localhost
```

See [BUILD_AND_RUN.md](BUILD_AND_RUN.md) for detailed Docker instructions.

### Option 2: Local Development

For development with hot-reload:

```bash
# Install dependencies
make install

# Run both services
make run-all

# Frontend: http://localhost:5173
# Backend: http://localhost:8000
```

## 📋 Features

-   **Natural Language SQL Queries**: Ask questions in plain English
-   **ER Diagram Visualization**: Interactive database schema visualization
-   **Table Chat**: Context-aware queries for specific tables
-   **Real-time Reports**: Generate insights and analytics
-   **AI-Powered**: Uses Google's Generative AI for intelligent responses

## 🏗️ Architecture

### AI Agent System

The application uses **Google ADK (AI Development Kit)** with a multi-agent architecture powered by **Gemini 2.5 Pro**:

#### **Coordinator Agent**
*Central orchestrator using intelligent request routing*

-   **Model**: `gemini-2.5-pro`
-   **Role**: Analyzes user intent and delegates to specialized sub-agents
-   **Routing Logic**: Uses agent descriptions to determine optimal delegation
-   **Capabilities**:
    -   Natural language intent analysis
    -   Multi-agent result aggregation
    -   Context preservation across agent boundaries
    -   Dynamic sub-agent selection based on query type

#### **SQL Agent**
*Data query and analytics specialist*

-   **Model**: `gemini-2.5-pro`
-   **Tools**: `ecommerce-toolset` via Toolbox Core
-   **Database**: PostgreSQL with asyncpg connection pool
-   **Capabilities**:
    -   Natural language to SQL translation
    -   Query optimization and validation
    -   Result formatting and data visualization
    -   Aggregation, filtering, and join operations
    -   Time-series analysis and trend detection
    -   Error handling with user-friendly messages

#### **Schema Agent**
*Database structure analysis and visualization expert*

-   **Model**: `gemini-2.5-pro`
-   **Tools**: Custom schema tools (`schema_tools.py`)
    -   `get_database_schema()` - Retrieves table columns, types, and constraints
    -   `list_database_tables()` - Quick table discovery
    -   `get_table_relationships()` - Foreign key relationship mapping
-   **Output**: Structured Pydantic schema (`ERSchema`)
-   **Capabilities**:
    -   Dynamic schema introspection
    -   ER diagram generation with relationship visualization
    -   Primary key and foreign key analysis
    -   Sample query generation in natural language
    -   Schema documentation and metadata extraction

#### **Workflow Agents**
*Complex multi-step analysis orchestrators*

**Sequential & Parallel Execution Patterns:**

-   **Customer Insight Workflow**: Sequential → Parallel → Sequential pattern
    -   Customer segmentation analysis
    -   Purchase behavior profiling
    -   Churn prediction and retention insights
    -   Cross-sells and upsell opportunity identification

-   **Inventory Health Workflow**: Sequential orchestrator with 4 stages
    -   **Stage 1**: Stock level analysis (overstock/understock detection)
    -   **Stage 2**: Pricing analysis (margin optimization)
    -   **Stage 3**: Sales performance tracking
    -   **Stage 4**: Action recommendation generation
    -   Real-time progress tracking via event streaming

-   **Order Anomaly Detection**: Pattern recognition and alerting
    -   Statistical anomaly detection
    -   Fraud pattern identification
    -   Unusual order volume alerts
    -   Geographic and temporal analysis

-   **Data Quality Assessment**: Data integrity validation
    -   Missing data detection
    -   Constraint violation checks
    -   Referential integrity validation
    -   Data consistency scoring

### Docker Deployment

-   **Nginx** (port 80): Reverse proxy and static file server
-   **FastAPI Backend** (internal port 8000): API endpoints
-   **React Frontend**: Built static files served by nginx

### Request Routing

-   `/` → Frontend (React SPA)
-   `/api/*` → Backend API (FastAPI)
-   `/health` → Health check endpoint

## 📦 Project Structure

```
.
├── Dockerfile              # Multi-stage Docker build
├── docker-compose.yml      # Docker Compose configuration
├── nginx.conf             # Nginx reverse proxy config
├── entry.sh               # Container startup script
├── Makefile               # Local development commands
├── insights-api/          # FastAPI backend
│   ├── api_service.py     # Main API service
│   ├── coordinator_agent/ # Agent orchestration
│   ├── schema_agent/      # Schema analysis agent
│   └── sql_agent/         # SQL generation agent
└── insights-app/          # React frontend
    ├── src/
    │   ├── components/    # React components
    │   └── hooks/         # Custom React hooks
    └── package.json
```

## 🛠️ Development Commands

```bash
# Install dependencies
make install              # Install both frontend and backend
make install-backend      # Backend only
make install-frontend     # Frontend only

# Run services
make run-all             # Run both with hot-reload
make run-dev             # Backend only (dev mode)
make run-frontend        # Frontend only (dev mode)
make run                 # Backend only (production mode)

# Testing and cleanup
make test                # Run tests
make clean               # Clean temporary files
```

## 🔧 Configuration

### Backend (.env)

```bash
GOOGLE_API_KEY=your_api_key_here
GOOGLE_GENAI_USE_VERTEXAI=0
# Optional: Database configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ecommerce
DB_USER=postgres
DB_PASSWORD=password
```

### Frontend (.env)

```bash
VITE_API_URL=http://localhost:8000  # Dev
# or
VITE_API_URL=/api                    # Docker/Production
```

## 🐳 Docker Deployment

### Build and Run

```bash
docker-compose up --build -d
```

### View Logs

```bash
docker-compose logs -f
```

### Stop Services

```bash
docker-compose down
```

### Custom Port

Edit `docker-compose.yml`:

```yaml
ports:
    - "8080:80" # Use port 8080 instead of 80
```

## 🩺 Health Checks

```bash
# Docker deployment
curl http://localhost/health

# Local development
curl http://localhost:8000/health
```

## 📚 API Documentation

-   **Swagger UI**: http://localhost/api/docs (Docker) or http://localhost:8000/docs (Local)
-   **ReDoc**: http://localhost/api/redoc (Docker) or http://localhost:8000/redoc (Local)
-   **Conversation History API**: See [CONVERSATION_HISTORY_API.md](CONVERSATION_HISTORY_API.md) for detailed documentation on session management and chat history endpoints

## 🔗 References

-   [ADK Deployment Guide](https://googleapis.github.io/genai-toolbox/how-to/deploy_toolbox/)
-   [ADK Analytics Agent Sample](https://github.com/google/adk-samples/blob/main/python/agents/data-science/data_science/sub_agents/analytics/agent.py)

## 📄 License

See LICENSE file for details.

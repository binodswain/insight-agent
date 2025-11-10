# Insights Application - Developer Guide

This file contains important information for developers working on the Insights Application project.

## Project Overview

**Purpose**: AI-powered database insights application with natural language SQL querying and ER diagram visualization

**Architecture**: Monorepo containing a Python FastAPI backend with AI agents and a React frontend

**Tech Stack**:
- **Backend**: Python 3.11+, FastAPI, Google ADK (AI Development Kit), asyncpg
- **Frontend**: React 19, Vite, TailwindCSS, React Flow
- **AI/LLM**: Google Generative AI (Gemini 2.5 Flash Lite)
- **Database**: PostgreSQL (ecommerce schema)
- **Deployment**: Docker, nginx reverse proxy, Google Cloud Run

## Repository Structure

```
.
├── insights-api/              # FastAPI backend service
│   ├── api_service.py        # Main API entry point (FastAPI app)
│   ├── main.py               # CLI runner for testing agents
│   ├── schema_service.py     # Database schema analysis service
│   ├── requirements.txt      # Python dependencies
│   ├── coordinator_agent/    # Coordinator agent (routes to sub-agents)
│   │   ├── agent.py
│   │   └── instructions.py
│   ├── schema_agent/         # Schema analysis & ER diagram generation
│   │   ├── agent.py
│   │   ├── instructions.py
│   │   └── output_schema.py
│   └── sql_agent/            # SQL query generation & execution
│       ├── agent.py
│       └── instructions.py
├── insights-app/             # React frontend application
│   ├── src/
│   │   ├── components/       # React components
│   │   │   ├── ChatInput.jsx
│   │   │   ├── ERDiagram.jsx
│   │   │   ├── Reports.jsx
│   │   │   ├── TableChat.jsx
│   │   │   └── Workflow.jsx
│   │   ├── hooks/           # Custom React hooks
│   │   ├── App.jsx          # Main app component
│   │   └── main.jsx         # Entry point
│   ├── package.json
│   └── vite.config.js
├── ecommerce_schema.sql      # PostgreSQL schema with sample data
├── Dockerfile                # Multi-stage production build
├── nginx.conf                # Reverse proxy configuration
├── entry.sh                  # Container startup script
├── Makefile                  # Development commands
└── GCP_DEPLOYMENT.md         # Cloud deployment guide
```

## Key Concepts

### Agent Architecture

The application uses Google ADK's agent framework with a coordinator pattern:

1. **Coordinator Agent** (`coordinator_agent`): Routes requests to specialized sub-agents
   - Model: `gemini-2.5-flash-lite`
   - Routes data queries to SQL agent
   - Routes schema requests to Schema agent

2. **SQL Agent** (`sql_agent`): Handles data queries and analytics
   - Generates and executes SQL queries from natural language
   - Uses `ecommerce-toolset` from toolbox-core
   - Connects to PostgreSQL database via asyncpg

3. **Schema Agent** (`schema_agent`): Analyzes database structure
   - Generates ER diagrams and relationship information
   - Uses `pg-toolset` for schema introspection
   - Returns structured output via Pydantic schema (`ERSchema`)

### API Endpoints

Key endpoints in `api_service.py`:

- `POST /chat` - Main chat interface with coordinator agent
- `POST /agent/schema` - Direct schema agent access
- `POST /agent/sql` - Direct SQL agent access
- `GET /er-diagram` - Generate ER diagram visualization
- `GET /schema/summary` - Get database schema summary
- `GET /health` - Health check endpoint

## Development Setup

### Prerequisites

- Python 3.11+
- Node.js 20+ with pnpm
- PostgreSQL database (optional for local testing)
- Google API key for Generative AI

### Installation

```bash
# Install all dependencies (backend + frontend)
make install

# Or install individually
make install-backend   # pip install
make install-frontend  # pnpm install
```

### Configuration

#### Backend Configuration

Create `insights-api/.env`:

```bash
GOOGLE_API_KEY=your_google_api_key_here
GOOGLE_GENAI_USE_VERTEXAI=0

# Optional database configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ecommerce
DB_USER=postgres
DB_PASSWORD=password
```

#### Frontend Configuration

Create `insights-app/.env`:

```bash
# For local development
VITE_API_URL=http://localhost:8000

# For Docker/production
VITE_API_URL=/api
```

### Running the Application

```bash
# Run both services with hot-reload (recommended for development)
make run-all

# Frontend: http://localhost:5173
# Backend API: http://localhost:8000
# API Docs: http://localhost:8000/docs

# Or run services individually
make run-dev        # Backend only (dev mode, port 8000)
make run-frontend   # Frontend only (dev mode, port 5173)
make run           # Backend only (production mode)
```

### Testing

```bash
# Run backend tests
make test

# Run frontend linter
cd insights-app && pnpm lint
```

### Cleanup

```bash
# Remove Python cache files and temporary files
make clean
```

## Docker Deployment

### Multi-Stage Build

The `Dockerfile` uses a multi-stage build:

1. **Stage 1**: Build frontend (Node.js Alpine)
2. **Stage 2**: Prepare backend dependencies (Python 3.11 Slim)
3. **Stage 3**: Final production image with nginx + FastAPI

### Architecture

- **Nginx** (port 8080): Reverse proxy and static file server
- **FastAPI** (internal port 8000): API backend
- **React**: Static files served by nginx from `/usr/share/nginx/html`

### Request Routing

- `/` → Frontend (React SPA)
- `/api/*` → Backend API (proxied to FastAPI, `/api` prefix stripped)
- `/health` → Health check (direct proxy to backend)

### Running with Docker

```bash
# Build and run
docker build -t insights-app .
docker run -p 8080:8080 --env-file insights-api/.env insights-app

# Access at http://localhost:8080

# Or use Docker Compose commands if docker-compose.yml exists
make docker-build
make docker-up
make docker-logs
make docker-down
```

### Cloud Run Deployment

See `GCP_DEPLOYMENT.md` for detailed Cloud Run deployment instructions.

Key considerations:
- Container must listen on `$PORT` environment variable (default 8080)
- Run as non-root user (UID 1000)
- Use Google Secret Manager for API keys
- Health checks on `/health` endpoint

## Best Practices

### Python Backend

1. **Agent Development**
   - Keep agent instructions clear and specific in `instructions.py`
   - Use relative imports with fallback for flexibility
   - Set descriptive agent names and descriptions for better routing
   - Use Pydantic schemas for structured outputs when needed

2. **API Service**
   - Use FastAPI dependency injection for services
   - Handle errors gracefully with appropriate HTTP status codes
   - Enable CORS for local development
   - Use async/await for all database and LLM operations

3. **Environment Variables**
   - Never commit `.env` files (use `.env.example` as template)
   - Load environment variables at startup using `python-dotenv`
   - Support both local and Vertex AI modes for Google Generative AI

4. **Database Access**
   - Use asyncpg for PostgreSQL connections
   - Load database credentials from environment variables
   - Handle connection errors gracefully

### React Frontend

1. **Component Structure**
   - Keep components focused and single-purpose
   - Use functional components with hooks
   - Store reusable components in `src/components/`
   - Use custom hooks for shared logic (see `src/hooks/`)

2. **Styling**
   - Use TailwindCSS utility classes
   - Keep component-specific styles in `.css` files alongside components
   - Use `class-variance-authority` and `clsx` for conditional styling

3. **API Calls**
   - Use React Query (`@tanstack/react-query`) for data fetching and caching
   - Handle loading and error states explicitly
   - Use environment variables for API URL configuration

4. **State Management**
   - Use React hooks (useState, useEffect) for local state
   - Use React Query for server state
   - Lift state up when needed by multiple components

### Docker & Deployment

1. **Docker Best Practices**
   - Use multi-stage builds to minimize image size
   - Run as non-root user for security
   - Use environment variables for configuration
   - Include health checks in Dockerfile
   - Use `.dockerignore` to exclude unnecessary files

2. **Nginx Configuration**
   - Configure appropriate timeouts for LLM operations (300s)
   - Disable caching for API endpoints to ensure fresh data
   - Use proper proxy headers for backend communication
   - Log to stdout/stderr for container visibility

3. **Startup Scripts**
   - Wait for services to be ready before declaring startup complete
   - Include health checks in startup validation
   - Use exec for final process to handle signals properly
   - Support dynamic port configuration via environment variables

## Common Development Tasks

### Adding a New Agent

1. Create agent directory: `insights-api/new_agent/`
2. Add `agent.py` with agent definition
3. Add `instructions.py` with agent instructions
4. Add `__init__.py` for package imports
5. Import and add to coordinator's sub_agents list
6. Update agent description for proper routing

### Adding a New API Endpoint

1. Add endpoint function in `insights-api/api_service.py`
2. Use appropriate HTTP method decorator (`@app.get`, `@app.post`, etc.)
3. Define request/response models with Pydantic
4. Add error handling with try/except
5. Test with FastAPI auto-generated docs at `/docs`

### Adding a New Frontend Component

1. Create component file in `insights-app/src/components/`
2. Use `.jsx` extension for JSX components
3. Import and use in `App.jsx` or parent component
4. Add styles with TailwindCSS or separate `.css` file
5. Use React hooks for state and side effects

### Updating Database Schema

1. Modify `ecommerce_schema.sql`
2. Update any affected agent instructions
3. Test schema queries with schema agent
4. Update documentation if schema changes affect API

## Troubleshooting

### Backend Issues

**Agent not responding or timing out:**
- Check `GOOGLE_API_KEY` is set correctly
- Verify network connectivity to Google AI API
- Check agent instructions for clarity
- Review logs for error messages

**Database connection errors:**
- Verify database credentials in `.env`
- Check database is running and accessible
- Verify asyncpg is installed
- Check network/firewall settings

**Import errors:**
- Ensure `PYTHONPATH` includes `insights-api` directory
- Check relative imports have fallback to absolute imports
- Verify all dependencies in `requirements.txt` are installed

### Frontend Issues

**API calls failing:**
- Verify `VITE_API_URL` is set correctly
- Check backend is running on expected port
- Review CORS configuration in backend
- Check network tab in browser DevTools

**Build errors:**
- Clear `node_modules` and reinstall: `rm -rf node_modules && pnpm install`
- Clear Vite cache: `rm -rf node_modules/.vite`
- Check for Node.js version compatibility

### Docker Issues

**Container fails to start:**
- Check logs: `docker logs <container-id>`
- Verify all environment variables are set
- Check port conflicts
- Verify file permissions

**Nginx errors:**
- Check nginx.conf syntax
- Verify backend is starting before nginx
- Check port configuration matches Cloud Run requirements
- Review startup script logs

**Health check failures:**
- Verify backend `/health` endpoint is responding
- Check timeout settings in health check
- Review backend startup logs for errors

## Additional Resources

- [Google ADK Documentation](https://googleapis.github.io/genai-toolbox/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [React Documentation](https://react.dev/)
- [Vite Documentation](https://vitejs.dev/)
- [Docker Best Practices](https://docs.docker.com/develop/dev-best-practices/)

## Important Files

- **README.md**: Quick start guide and basic usage
- **GCP_DEPLOYMENT.md**: Cloud Run deployment instructions
- **ARCHITECTURE.md**: Detailed architecture documentation
- **Makefile**: All available development commands
- **.env.example**: Template for environment variables
- **ecommerce_schema.sql**: Database schema definition

## Getting Help

- Review API documentation at `/docs` endpoint
- Check existing documentation files in repository
- Review agent instructions for understanding AI behavior
- Use `make help` to see all available commands

---

**Note**: This project uses Google's ADK (AI Development Kit) for building AI agents. Familiarity with agent-based architectures and LLM concepts is helpful for development.

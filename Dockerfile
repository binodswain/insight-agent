# Multi-stage Dockerfile for Insights Application
# Simplified: FastAPI serves both API endpoints and static files directly (no nginx)

# ============================================================================
# Stage 1: Build Frontend
# ============================================================================
FROM node:20-alpine AS frontend-builder

WORKDIR /app/insights-app

# Copy package files
COPY insights-app/package.json insights-app/pnpm-lock.yaml ./

# Install pnpm and dependencies
RUN npm install -g pnpm && pnpm install --frozen-lockfile

# Copy frontend source code
COPY insights-app/ ./

# Set build-time environment variable for API URL
# API will be available at /api (same origin, served by FastAPI)
ENV VITE_API_URL=/api

# Build the frontend application
RUN pnpm build

# Verify build output exists
RUN ls -la /app/insights-app/dist

# ============================================================================
# Stage 2: Build Python Dependencies
# ============================================================================
FROM python:3.11-slim AS backend-builder

WORKDIR /app

# Install system dependencies needed for building Python packages
RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements file
COPY insights-api/requirements.txt /app/insights-api/

# Install Python dependencies (suppress root user warning)
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir --root-user-action=ignore \
    -r /app/insights-api/requirements.txt

# ============================================================================
# Stage 3: Production Image
# ============================================================================
FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Install minimal runtime dependencies (curl for health checks)
RUN apt-get update && apt-get install -y \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy Python dependencies from builder stage
COPY --from=backend-builder /usr/local/lib/python3.11/site-packages \
    /usr/local/lib/python3.11/site-packages
COPY --from=backend-builder /usr/local/bin /usr/local/bin

# Copy backend application to /app/insights-api/
COPY insights-api/ /app/insights-api/

# Copy built frontend static files to /app/static/
COPY --from=frontend-builder /app/insights-app/dist /app/static

# Copy additional files
COPY ecommerce_schema.sql /app/

# Verify static files were copied
RUN ls -la /app/static && \
    echo "Static files copied successfully"

# Set environment variables
ENV PYTHONUNBUFFERED=1
ENV PYTHONPATH=/app:/app/insights-api
ENV STATIC_FILES_DIR=/app/static
ENV PORT=8080
ENV GOOGLE_GENAI_USE_VERTEXAI=0

# Expose port (Cloud Run will inject PORT environment variable)
EXPOSE 8080

# Health check - verify FastAPI is responding
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:${PORT:-8080}/health || exit 1

# Run FastAPI directly via Python (api_service.py has __main__ block with uvicorn)
# PYTHONPATH is already set to include /app/insights-api for imports
# The PORT environment variable will be set by Cloud Run (default: 8080)
CMD ["python", "/app/insights-api/api_service.py"]

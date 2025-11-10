#!/bin/sh
set -e

# Function to wait for service to be ready
wait_for_service() {
    local host=$1
    local port=$2
    local service_name=$3
    local health_path=$4
    local max_attempts=30
    local attempt=1
    
    echo "Waiting for $service_name to be ready on $host:$port..."
    
    while [ $attempt -le $max_attempts ]; do
        # First check if port is open
        if nc -z $host $port 2>/dev/null; then
            # If health path is provided, check health endpoint
            if [ -n "$health_path" ]; then
                if wget -q --spider "http://$host:$port$health_path" 2>/dev/null || \
                   curl -f -s "http://$host:$port$health_path" >/dev/null 2>&1; then
                    echo "$service_name is ready and healthy!"
                    return 0
                fi
                echo "Attempt $attempt/$max_attempts: $service_name port is open but health check failed..."
            else
                echo "$service_name is ready!"
                return 0
            fi
        else
            echo "Attempt $attempt/$max_attempts: $service_name port not open yet..."
        fi
        sleep 2
        attempt=$((attempt + 1))
    done
    
    echo "ERROR: $service_name failed to start within $((max_attempts * 2)) seconds"
    return 1
}

# Get port from environment variable (Cloud Run sets PORT)
export PORT=${PORT:-8080}

echo "Starting services on port $PORT..."

# Update nginx config with the correct port if needed
if [ "$PORT" != "8080" ]; then
    sed -i "s/listen 8080;/listen $PORT;/" /etc/nginx/nginx.conf
fi

echo "Starting FastAPI backend on port 8000..."
# Set PYTHONPATH to include insights-api directory for agent imports
# Adding current directory (.) allows Python to find api_service.py
export PYTHONPATH=/app/insights-api:.
# Change to insights-api directory where api_service.py and agent directories are located
cd /app/insights-api
# Use stdbuf for unbuffered output and sed to prefix logs with [BACKEND]
# Run uvicorn with api_service module (no package prefix needed since we're in that directory)
stdbuf -oL -eL python -m uvicorn api_service:app --host 0.0.0.0 --port 8000 --log-level info 2>&1 | sed 's/^/[BACKEND] /' &
BACKEND_PID=$!

# Wait for backend to be ready
wait_for_service localhost 8000 "Backend API" "/health"
BACKEND_READY=$?

# Check if backend started successfully
if [ $BACKEND_READY -ne 0 ]; then
    echo "ERROR: Backend failed to start"
    echo "Checking process status..."
    ps aux | grep -E "uvicorn|python"
    echo "Backend logs:"
    kill -0 $BACKEND_PID 2>/dev/null || echo "Backend process is not running"
    kill $BACKEND_PID 2>/dev/null
    exit 1
fi

echo "All services are ready. Starting Nginx on port $PORT..."
echo "Frontend available at: http://localhost:$PORT"
echo "Backend API available at: http://localhost:$PORT/api"
echo "[NGINX] Starting nginx in foreground mode..."

# Start Nginx in foreground (this keeps the container running)
# Nginx logs will appear with their own formatting
exec nginx -g "daemon off;"

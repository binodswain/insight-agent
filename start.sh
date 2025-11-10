#!/bin/bash
# Quick start script for Insights Application

set -e

echo "=========================================="
echo "Insights Application - Quick Start"
echo "=========================================="
echo ""

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Error: Docker is not installed."
    echo "Please install Docker from https://www.docker.com/get-started"
    exit 1
fi

# Check if docker-compose is available
if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null 2>&1; then
    echo "❌ Error: docker-compose is not available."
    echo "Please install docker-compose or use Docker Desktop"
    exit 1
fi

# Check if .env file exists
if [ ! -f "insights-api/.env" ]; then
    echo "⚠️  Warning: insights-api/.env file not found"
    echo ""
    echo "Creating .env file from example..."
    cp insights-api/.env.example insights-api/.env
    echo ""
    echo "✏️  Please edit insights-api/.env and add your GOOGLE_API_KEY"
    echo ""
    read -p "Press Enter after you've added your API key, or Ctrl+C to exit..."
fi

echo ""
echo "🏗️  Building and starting the application..."
echo "This may take a few minutes on the first run..."
echo ""

# Use docker compose (new) or docker-compose (old)
if docker compose version &> /dev/null 2>&1; then
    docker compose up --build -d
else
    docker-compose up --build -d
fi

echo ""
echo "✅ Application is starting!"
echo ""
echo "📊 Checking service health..."
sleep 5

# Wait for the service to be ready
MAX_ATTEMPTS=30
ATTEMPT=0
while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do
    if curl -f http://localhost/health > /dev/null 2>&1; then
        echo "✅ Service is healthy and ready!"
        break
    fi
    ATTEMPT=$((ATTEMPT + 1))
    if [ $ATTEMPT -eq $MAX_ATTEMPTS ]; then
        echo "⚠️  Service is taking longer than expected to start."
        echo "   Check logs with: docker-compose logs -f"
        break
    fi
    sleep 2
done

echo ""
echo "=========================================="
echo "🎉 Application is running!"
echo "=========================================="
echo ""
echo "📱 Frontend:        http://localhost"
echo "🔧 API Docs:        http://localhost/api/docs"
echo "💚 Health Check:    http://localhost/health"
echo ""
echo "=========================================="
echo "Useful Commands:"
echo "=========================================="
echo "View logs:          docker-compose logs -f"
echo "Stop application:   docker-compose down"
echo "Restart:            docker-compose restart"
echo "=========================================="
echo ""

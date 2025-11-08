#!/bin/bash

echo "Starting Pharmaceutical Anti-Counterfeiting System..."
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js is not installed. Please install Node.js >= 18"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "ERROR: Node.js version must be >= 18. Current: $(node -v)"
    exit 1
fi

# Install dependencies for all frontends if needed
echo "Installing dependencies..."

if [ ! -d "consumer-portal/node_modules" ]; then
    echo "  Installing consumer-portal..."
    cd consumer-portal && npm install && cd ..
fi

if [ ! -d "collectors-app/node_modules" ]; then
    echo "  Installing collectors-app..."
    cd collectors-app && npm install && cd ..
fi

if [ ! -d "web-dashboard/node_modules" ]; then
    echo "  Installing web-dashboard..."
    cd web-dashboard && npm install && cd ..
fi

if [ ! -d "distribution-portal/node_modules" ]; then
    echo "  Installing distribution-portal..."
    cd distribution-portal && npm install && cd ..
fi

if [ ! -d "backend-api/node_modules" ]; then
    echo "  Installing backend-api..."
    cd backend-api && npm install && cd ..
fi

# Build frontends
echo ""
echo "Building frontend applications..."
cd consumer-portal && npm run build && cd ..
cd collectors-app && npm run build && cd ..
cd web-dashboard && npm run build && cd ..
cd distribution-portal && npm run build && cd ..

if [ ! -d "fabric-logs-viewer/node_modules" ]; then
    echo "  Installing fabric-logs-viewer..."
    cd fabric-logs-viewer && npm install && cd ..
fi
cd fabric-logs-viewer && npm run build && cd ..

echo ""
echo "Build complete!"
echo ""

# Check if port 4000 is already in use
PORT=${PORT:-4000}
if lsof -Pi :$PORT -sTCP:LISTEN -t >/dev/null 2>&1 ; then
    echo "WARNING: Port $PORT is already in use!"
    echo "A server is already running on port $PORT."
    echo ""
    echo "Options:"
    echo "  1. Stop the existing server: ./stop.sh"
    echo "  2. Use a different port: PORT=4001 ./start.sh"
    echo ""
    read -p "Do you want to kill the existing server and start a new one? (y/N): " -n 1 -r
    echo ""
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo "Stopping existing server on port $PORT..."
        PID=$(lsof -t -i:$PORT 2>/dev/null)
        if [ ! -z "$PID" ]; then
            kill $PID 2>/dev/null || true
            sleep 2
            # Force kill if still running
            if lsof -Pi :$PORT -sTCP:LISTEN -t >/dev/null 2>&1 ; then
                kill -9 $PID 2>/dev/null || true
                sleep 1
            fi
        fi
    else
        echo "Exiting. Please stop the existing server first or use a different port."
        exit 1
    fi
fi

# Start backend (which serves everything)
cd backend-api
echo "Starting unified server on port ${PORT:-4000}..."
echo ""
npm run dev


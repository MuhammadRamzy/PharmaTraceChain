#!/bin/bash

echo "Stopping Pharmaceutical Anti-Counterfeiting System..."
echo ""

PORT=${PORT:-4000}

# Find and kill process on port 4000
if lsof -Pi :$PORT -sTCP:LISTEN -t >/dev/null 2>&1 ; then
    PID=$(lsof -t -i:$PORT)
    echo "Found server running on port $PORT (PID: $PID)"
    echo "Stopping server..."
    kill $PID 2>/dev/null || true
    sleep 2
    
    # Check if still running
    if lsof -Pi :$PORT -sTCP:LISTEN -t >/dev/null 2>&1 ; then
        echo "Server still running, forcing kill..."
        kill -9 $PID 2>/dev/null || true
        sleep 1
    fi
    
    if lsof -Pi :$PORT -sTCP:LISTEN -t >/dev/null 2>&1 ; then
        echo "ERROR: Could not stop server on port $PORT"
        exit 1
    else
        echo "Server stopped successfully!"
    fi
else
    echo "No server running on port $PORT"
fi


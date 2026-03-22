#!/bin/bash

# VeriHire - Complete System Startup Script
# This script starts all required services for the voice agent integration

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Directories
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$PROJECT_ROOT/core"
VOICE_AGENT_DIR="$PROJECT_ROOT/vivek"
FRONTEND_DIR="$PROJECT_ROOT/frontend"
ADMIN_FRONTEND_DIR="$PROJECT_ROOT/admin-frontend"

# Log directory
LOG_DIR="$PROJECT_ROOT/logs"
mkdir -p "$LOG_DIR"

# PID file
PID_FILE="$PROJECT_ROOT/.verihire.pid"

# Function to print colored messages
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[!]${NC} $1"
}

# Function to check if a port is in use
# Function to check if a port is in use
check_port() {
    local port=$1
    
    # Try lsof first (if available)
    if command -v lsof >/dev/null 2>&1; then
        if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
            return 0
        fi
    fi
    
    # Try ss (socket statistics) - often available where lsof isn't
    if command -v ss >/dev/null 2>&1; then
        if ss -lptn "sport = :$port" 2>/dev/null | grep -q ":$port"; then
            return 0
        fi
    fi

    # Try netstat
    if command -v netstat >/dev/null 2>&1; then
        if netstat -tln 2>/dev/null | grep -q ":$port "; then
            return 0
        fi
    fi
    
    # Try nc (netcat) - good for connectivity check
    if command -v nc >/dev/null 2>&1; then
        if nc -z localhost $port >/dev/null 2>&1; then
            return 0
        fi
    fi
    
    # Try curl as a last resort (for HTTP services like frontend/backend)
    if command -v curl >/dev/null 2>&1; then
        if curl -s -o /dev/null -w "%{http_code}" http://localhost:$port >/dev/null 2>&1; then
            return 0
        fi
    fi

    return 1
}

# Function to wait for a service to be ready
wait_for_service() {
    local port=$1
    local service_name=$2
    local max_attempts=30
    local attempt=0
    
    print_status "Waiting for $service_name to start on port $port..."
    
    while [ $attempt -lt $max_attempts ]; do
        if check_port $port; then
            print_success "$service_name is ready!"
            return 0
        fi
        sleep 1
        attempt=$((attempt + 1))
    done
    
    print_error "$service_name failed to start within 30 seconds"
    return 1
}

# Function to check Neo4j
check_neo4j() {
    print_status "Checking Neo4j..."
    
    if check_port 7687; then
        print_success "Neo4j is running on port 7687"
        return 0
    else
        print_error "Neo4j is NOT running on port 7687"
        print_warning "Please start Neo4j manually:"
        echo "  - Neo4j Desktop: Start your database"
        echo "  - Command line: neo4j start"
        echo "  - Docker: docker run -p 7474:7474 -p 7687:7687 -e NEO4J_AUTH=neo4j/password neo4j:latest"
        return 1
    fi
}

# Function to start core backend
start_backend() {
    print_status "Starting Core Backend..."
    
    if check_port 8000; then
        print_warning "Port 8000 already in use (backend may already be running)"
        return 0
    fi
    
    cd "$BACKEND_DIR"
    
    # Check if node_modules exists
    if [ ! -d "node_modules" ]; then
        print_status "Installing backend dependencies..."
        npm install
    fi
    
    # Start backend in background
    npm run dev > "$LOG_DIR/backend.log" 2>&1 &
    local backend_pid=$!
    echo "BACKEND_PID=$backend_pid" >> "$PID_FILE"
    
    # Wait for backend to be ready
    if wait_for_service 8000 "Core Backend"; then
        print_success "Core Backend started (PID: $backend_pid)"
        return 0
    else
        print_error "Core Backend failed to start. Check logs: $LOG_DIR/backend.log"
        return 1
    fi
}

# Function to start voice agent
start_voice_agent() {
    print_status "Starting Voice Agent..."
    
    cd "$VOICE_AGENT_DIR"
    
    # Check if virtual environment exists
    if [ ! -d "venv" ]; then
        print_error "Virtual environment not found in $VOICE_AGENT_DIR"
        print_status "Creating virtual environment..."
        python3 -m venv venv
        source venv/bin/activate
        pip install -r requirements.txt
    else
        source venv/bin/activate
    fi
    
    # Start voice agent in background
    python3 main.py dev > "$LOG_DIR/voice-agent.log" 2>&1 &
    local agent_pid=$!
    echo "VOICE_AGENT_PID=$agent_pid" >> "$PID_FILE"
    
    # Give it a few seconds to initialize
    sleep 3
    
    # Check if process is still running
    if kill -0 $agent_pid 2>/dev/null; then
        print_success "Voice Agent started (PID: $agent_pid)"
        return 0
    else
        print_error "Voice Agent failed to start. Check logs: $LOG_DIR/voice-agent.log"
        return 1
    fi
}

# Function to start frontend
start_frontend() {
    print_status "Starting Frontend..."
    
    # Check if frontend is already running (from manual start or previous run)
    if check_port 3000; then
        print_warning "Port 3000 already in use - Frontend is already running!"
        print_status "Skipping frontend startup (already running)"
        return 0
    fi
    
    # Also check if next dev process is running
    if ps aux | grep -v grep | grep "next dev" > /dev/null; then
        print_warning "Frontend process detected - may be starting up"
        print_status "Waiting for it to become available..."
        sleep 5
        if check_port 3000; then
            print_success "Frontend is now accessible on port 3000"
            return 0
        fi
    fi
    
    cd "$FRONTEND_DIR"
    
    # Check if node_modules exists
    if [ ! -d "node_modules" ]; then
        print_status "Installing frontend dependencies..."
        npm install
    fi
    
    # Start frontend in background
    npm run dev > "$LOG_DIR/frontend.log" 2>&1 &
    local frontend_pid=$!
    echo "FRONTEND_PID=$frontend_pid" >> "$PID_FILE"
    
    # Wait for frontend to be ready (Next.js can take longer)
    print_status "Waiting for Frontend to compile and start (this may take up to 60s)..."
    local max_attempts=60
    local attempt=0
    
    while [ $attempt -lt $max_attempts ]; do
        if check_port 3000; then
            print_success "Frontend is ready!"
            print_success "Frontend started (PID: $frontend_pid)"
            return 0
        fi
        sleep 1
        attempt=$((attempt + 1))
        
        # Check if process died
        if ! kill -0 $frontend_pid 2>/dev/null; then
            print_error "Frontend process died. Check logs: $LOG_DIR/frontend.log"
            return 1
        fi
    done
    
    print_error "Frontend failed to start within 60 seconds"
    print_error "Check logs: $LOG_DIR/frontend.log"
    return 1
}

# Function to start admin frontend
start_admin_frontend() {
    print_status "Starting Admin Frontend..."
    
    if check_port 3001; then
        print_warning "Port 3001 already in use - Admin Frontend is already running!"
        return 0
    fi
    
    cd "$ADMIN_FRONTEND_DIR"
    
    if [ ! -d "node_modules" ]; then
        print_status "Installing admin frontend dependencies..."
        npm install
    fi
    
    npm run dev > "$LOG_DIR/admin-frontend.log" 2>&1 &
    local admin_pid=$!
    echo "ADMIN_FRONTEND_PID=$admin_pid" >> "$PID_FILE"
    
    print_status "Waiting for Admin Frontend to compile and start..."
    local max_attempts=60
    local attempt=0
    
    while [ $attempt -lt $max_attempts ]; do
        if check_port 3001; then
            print_success "Admin Frontend is ready!"
            print_success "Admin Frontend started (PID: $admin_pid)"
            return 0
        fi
        sleep 1
        attempt=$((attempt + 1))
        
        if ! kill -0 $admin_pid 2>/dev/null; then
            print_error "Admin Frontend process died. Check logs: $LOG_DIR/admin-frontend.log"
            return 1
        fi
    done
    
    print_error "Admin Frontend failed to start within 60 seconds"
    return 1
}

# Function to show system status
show_status() {
    echo ""
    echo "=========================================="
    echo "      VeriHire System Status"
    echo "=========================================="
    echo ""
    
    printf "%-20s %-10s %-10s\n" "Service" "Status" "Port"
    printf "%-20s %-10s %-10s\n" "-------" "------" "----"
    
    if nc -z localhost 7687 >/dev/null 2>&1; then
        printf "%-20s ${GREEN}%-10s${NC} %-10s\n" "Neo4j" "✓ Running" "7687"
    else
        printf "%-20s ${RED}%-10s${NC} %-10s\n" "Neo4j" "✗ Stopped" "7687"
    fi
    
    if check_port 8000; then
        printf "%-20s ${GREEN}%-10s${NC} %-10s\n" "Core Backend" "✓ Running" "8000"
    else
        printf "%-20s ${RED}%-10s${NC} %-10s\n" "Core Backend" "✗ Stopped" "8000"
    fi
    
    if [ -f "$PID_FILE" ] && grep -q "VOICE_AGENT_PID" "$PID_FILE"; then
        local pid=$(grep "VOICE_AGENT_PID" "$PID_FILE" | cut -d'=' -f2)
        if kill -0 $pid 2>/dev/null; then
            printf "%-20s ${GREEN}%-10s${NC} %-10s\n" "Voice Agent" "✓ Running" "N/A"
        else
            printf "%-20s ${RED}%-10s${NC} %-10s\n" "Voice Agent" "✗ Stopped" "N/A"
        fi
    else
        printf "%-20s ${RED}%-10s${NC} %-10s\n" "Voice Agent" "✗ Stopped" "N/A"
    fi
    
    if check_port 3000; then
        printf "%-20s ${GREEN}%-10s${NC} %-10s\n" "User Frontend" "✓ Running" "3000"
    else
        printf "%-20s ${RED}%-10s${NC} %-10s\n" "User Frontend" "✗ Stopped" "3000"
    fi
    
    if check_port 3001; then
        printf "%-20s ${GREEN}%-10s${NC} %-10s\n" "Admin Frontend" "✓ Running" "3001"
    else
        printf "%-20s ${RED}%-10s${NC} %-10s\n" "Admin Frontend" "✗ Stopped" "3001"
    fi
    
    echo ""
    echo "=========================================="
    echo ""
}

# Function to tail logs
tail_logs() {
    echo ""
    print_status "Tailing all logs (Ctrl+C to stop)..."
    echo ""
    
    tail -f "$LOG_DIR"/*.log 2>/dev/null || {
        print_warning "No logs found yet. Services may still be starting..."
    }
}

# Cleanup function
cleanup() {
    echo ""
    print_status "Shutting down services..."
    
    if [ -f "$PID_FILE" ]; then
        while IFS='=' read -r key value; do
            if [ -n "$value" ]; then
                if kill -0 $value 2>/dev/null; then
                    kill $value 2>/dev/null || true
                    print_success "Stopped process (PID: $value)"
                fi
            fi
        done < "$PID_FILE"
        rm "$PID_FILE"
    fi
    
    print_success "All services stopped"
    exit 0
}

# Main execution
main() {
    echo ""
    echo "=========================================="
    echo "  🚀 VeriHire - Starting All Services"
    echo "=========================================="
    echo ""
    
    # Clean up old PID file
    rm -f "$PID_FILE"
    
    # Check Neo4j first
    if ! check_neo4j; then
        print_error "Cannot proceed without Neo4j. Please start Neo4j first."
        exit 1
    fi
    
    echo ""
    
    # Start services
    start_backend || exit 1
    echo ""
    
    start_voice_agent || exit 1
    echo ""
    
    start_frontend || exit 1
    echo ""
    
    start_admin_frontend || exit 1
    echo ""
    
    # Show status
    show_status
    
    print_success "All services started successfully!"
    echo ""
    print_status "🌐 Access the application:"
    echo "   User Frontend:  http://localhost:3000"
    echo "   Admin Frontend: http://localhost:3001"
    echo "   Backend API:    http://localhost:8000/api"
    echo "   Neo4j:       http://localhost:7474"
    echo ""
    print_status "📋 Logs are saved in: $LOG_DIR"
    echo ""
    print_status "To stop all services: Press Ctrl+C or run: ./stop-all.sh"
    echo ""
    
    # Ask if user wants to tail logs
    print_status "Services are running in the background."
    print_status "To view logs: tail -f $LOG_DIR/*.log"
}

# Set up cleanup on script exit
trap cleanup SIGINT SIGTERM

# Run main function
main

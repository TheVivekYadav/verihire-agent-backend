#!/bin/bash

# VeriHire - Stop All Services Script

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$PROJECT_ROOT/.verihire.pid"

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

echo ""
echo "=========================================="
echo "  🛑 VeriHire - Stopping All Services"
echo "=========================================="
echo ""

if [ ! -f "$PID_FILE" ]; then
    print_error "No PID file found. Services may not be running."
    exit 1
fi

# Stop all processes from PID file
while IFS='=' read -r key value; do
    if [ -n "$value" ]; then
        service_name=$(echo $key | sed 's/_PID//' | tr '_' ' ')
        if kill -0 $value 2>/dev/null; then
            kill $value 2>/dev/null || true
            print_success "Stopped $service_name (PID: $value)"
        else
            print_status "$service_name (PID: $value) - already stopped"
        fi
    fi
done < "$PID_FILE"

# Clean up PID file
rm "$PID_FILE"

echo ""
print_success "All services stopped successfully!"
echo ""

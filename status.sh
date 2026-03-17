#!/bin/bash

# VeriHire - Check Status Script

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo ""
echo "=========================================="
echo "      VeriHire System Status"
echo "=========================================="
echo ""

printf "%-20s %-10s %-10s\n" "Service" "Status" "Port"
printf "%-20s %-10s %-10s\n" "-------" "------" "----"

# Check Neo4j
if nc -z localhost 7687 >/dev/null 2>&1; then
    printf "%-20s ${GREEN}%-10s${NC} %-10s\n" "Neo4j" "✓ Running" "7687"
else
    printf "%-20s ${RED}%-10s${NC} %-10s\n" "Neo4j" "✗ Stopped" "7687"
fi

# Check Core Backend
if lsof -Pi :8000 -sTCP:LISTEN -t >/dev/null 2>&1; then
    printf "%-20s ${GREEN}%-10s${NC} %-10s\n" "Core Backend" "✓ Running" "8000"
else
    printf "%-20s ${RED}%-10s${NC} %-10s\n" "Core Backend" "✗ Stopped" "8000"
fi

# Check Voice Agent
if ps aux | grep -v grep | grep "python3 main.py dev" > /dev/null; then
    printf "%-20s ${GREEN}%-10s${NC} %-10s\n" "Voice Agent" "✓ Running" "N/A"
else
    printf "%-20s ${RED}%-10s${NC} %-10s\n" "Voice Agent" "✗ Stopped" "N/A"
fi

# Check Frontend
if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null 2>&1; then
    printf "%-20s ${GREEN}%-10s${NC} %-10s\n" "Frontend" "✓ Running" "3000"
elif ps aux | grep -v grep | grep "next dev" > /dev/null; then
    printf "%-20s ${YELLOW}%-10s${NC} %-10s\n" "Frontend" "⚡ Starting" "3000"
else
    printf "%-20s ${RED}%-10s${NC} %-10s\n" "Frontend" "✗ Stopped" "3000"
fi

echo ""
echo "=========================================="
echo ""

# Show URLs if services are running
if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null 2>&1 || lsof -Pi :8000 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "🌐 Access URLs:"
    [ $(lsof -Pi :3000 -sTCP:LISTEN -t 2>/dev/null | wc -l) -gt 0 ] && echo "   Frontend:    http://localhost:3000"
    [ $(lsof -Pi :8000 -sTCP:LISTEN -t 2>/dev/null | wc -l) -gt 0 ] && echo "   Backend API: http://localhost:8000/api"
    [ $(nc -z localhost 7687 2>/dev/null && echo 1 || echo 0) -eq 1 ] && echo "   Neo4j:       http://localhost:7474"
    echo ""
fi

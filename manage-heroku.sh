#!/bin/bash

# Heroku App Names
BACKEND_APP="verihire-core-backend"
AGENT_APP="verihire-voice-agent"

function show_usage() {
    echo "Usage: ./manage-heroku.sh [start|stop|status]"
    echo ""
    echo "Commands:"
    echo "  start   - Scale UP all services (Costs money)"
    echo "  stop    - Scale DOWN all services (Stops billing)"
    echo "  status  - Show current status of dynos"
    exit 1
}

if [ -z "$1" ]; then
    show_usage
fi

ACTION=$1

if [ "$ACTION" == "start" ]; then
    echo "🚀 Starting services..."
    echo "Scaling up Backend Core..."
    heroku ps:scale web=1 --app $BACKEND_APP
    
    echo "Scaling up Voice Agent..."
    heroku ps:scale worker=1 --app $AGENT_APP
    
    echo "✅ All services started!"

elif [ "$ACTION" == "stop" ]; then
    echo "🛑 Stopping services..."
    echo "Scaling down Backend Core..."
    heroku ps:scale web=0 --app $BACKEND_APP
    
    echo "Scaling down Voice Agent..."
    heroku ps:scale worker=0 --app $AGENT_APP
    
    echo "✅ All services stopped. Billing paused."

elif [ "$ACTION" == "status" ]; then
    echo "📊 Backend Core Status:"
    heroku ps --app $BACKEND_APP
    echo ""
    echo "📊 Voice Agent Status:"
    heroku ps --app $AGENT_APP

else
    show_usage
fi

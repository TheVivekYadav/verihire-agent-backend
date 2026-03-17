#!/bin/bash

CONTAINER_NAME="verihire-neo4j"
PASSWORD="password"
NEO4J_PORT_HTTP=7474
NEO4J_PORT_BOLT=7687

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "Error: Docker is not installed or not in PATH."
    exit 1
fi

# Check if container is running
if [ "$(docker ps -q -f name=$CONTAINER_NAME)" ]; then
    echo "Container '$CONTAINER_NAME' is already running."
# Check if container exists but is stopped
elif [ "$(docker ps -aq -f name=$CONTAINER_NAME)" ]; then
    echo "Starting existing container '$CONTAINER_NAME'..."
    docker start $CONTAINER_NAME
else
    echo "Creating and starting new container '$CONTAINER_NAME'..."
    docker run -d \
        --name $CONTAINER_NAME \
        -p $NEO4J_PORT_HTTP:7474 -p $NEO4J_PORT_BOLT:7687 \
        -e NEO4J_AUTH=neo4j/$PASSWORD \
        -e NEO4J_PLUGINS='["apoc"]' \
        neo4j:5.15.0
fi

echo "Waiting for Neo4j to be ready..."
# Wait for the "Bolt enabled" message in logs
timeout=60
elapsed=0
while ! docker logs $CONTAINER_NAME 2>&1 | grep -q "Bolt enabled on"; do
    sleep 1
    elapsed=$((elapsed+1))
    if [ $elapsed -ge $timeout ]; then
        echo "Timed out waiting for Neo4j to start."
        exit 1
    fi
done

echo ""
echo "✅ Neo4j is up and running!"
echo "------------------------------------------------"
echo "NEO4J_URI=bolt://localhost:$NEO4J_PORT_BOLT"
echo "NEO4J_USERNAME=neo4j"
echo "NEO4J_PASSWORD=$PASSWORD"
echo "------------------------------------------------"
echo ""
echo "To use this in your application, add the above lines to your .env.local file."
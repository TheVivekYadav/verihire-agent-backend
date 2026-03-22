#!/bin/bash

set -e

cd ~/verihire-agent-backend || exit

echo "Checking for updates..."

git fetch origin main

LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)

if [ "$LOCAL" != "$REMOTE" ]; then
  echo "New changes found. Pulling..."
  git pull origin main

  echo "Rebuilding containers..."
  docker compose --profile db --profile main down
  docker compose --profile db --profile main up --build -d

  echo "Deployment done!"
  echo ""
  echo "Core logs (last 30 lines):"
  sleep 3
  docker logs verihire-agent-backend-core-1 --tail 30
else
  echo "No changes. Nothing to do."
fi

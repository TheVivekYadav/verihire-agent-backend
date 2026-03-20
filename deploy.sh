#!/bin/bash

cd ~/verihire-agent-backend || exit

echo "Checking for updates..."

git fetch origin main

LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)

if [ "$LOCAL" != "$REMOTE" ]; then
  echo "New changes found. Pulling..."

  git pull origin main

  echo "Rebuilding containers..."
  docker compose down
  docker compose up --build -d

  echo "Deployment done!"
else
  echo "No changes."
fi

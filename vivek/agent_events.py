import logging
import os
from typing import Any, Dict, Optional

import httpx


logger = logging.getLogger("generic-agent.events")

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")


async def log_agent_event(
    user_id: str,
    session_id: str,
    event: str,
    details: Optional[Dict[str, Any]] = None,
):
    agent_secret = os.getenv("AGENT_SECRET")
    headers = {
        "Content-Type": "application/json",
        "X-Agent-Secret": agent_secret or "",
    }
    payload = {
        "userId": user_id,
        "sessionId": session_id,
        "event": event,
        "details": details or {},
    }
    try:
        async with httpx.AsyncClient() as client:
            await client.post(
                f"{BACKEND_URL.rstrip('/')}/api/webhooks/agent/event",
                json=payload,
                headers=headers,
                timeout=5.0,
            )
    except Exception as exc:
        logger.debug("Could not persist agent event '%s': %s", event, exc)

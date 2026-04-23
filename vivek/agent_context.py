import logging
import os
from typing import Any, Awaitable, Callable, Dict, Optional

import httpx

from agent_events import BACKEND_URL, log_agent_event


logger = logging.getLogger("generic-agent.context")

AgentEventLogger = Callable[[str, str, str, Optional[Dict[str, Any]]], Awaitable[None]]

try:
    from memory_service import memory_service as _memory_service  # type: ignore[import]
except Exception:  # memory_service deps may not be installed in all envs
    _memory_service = None


async def fetch_rag_context(
    user_id: str,
    session_id: str,
    topic: str,
    interview_type_id: str,
    event_logger: Optional[AgentEventLogger] = None,
) -> str:
    """Fetch relevant knowledge-base entries for the current topic."""
    agent_secret = os.getenv("AGENT_SECRET")
    if not agent_secret:
        logger.warning("RAG: AGENT_SECRET not set - skipping knowledge-base lookup")
        return ""

    log_event = event_logger or log_agent_event
    headers = {
        "Content-Type": "application/json",
        "X-Agent-Secret": agent_secret,
    }
    payload = {
        "userId": user_id,
        "sessionId": session_id,
        "interviewTypeId": interview_type_id,
        "query": f"Key concepts, questions, and knowledge for {topic} interview",
    }

    try:
        async with httpx.AsyncClient() as client:
            rsp = await client.post(
                f"{BACKEND_URL.rstrip('/')}/api/webhooks/knowledge-search",
                json=payload,
                headers=headers,
                timeout=8.0,
            )

        if rsp.status_code == 200:
            context = rsp.json().get("context", "").strip()
            if context:
                logger.info(
                    "RAG: loaded %d chars of knowledge-base context for topic '%s'",
                    len(context),
                    topic,
                )
                await log_event(
                    user_id,
                    session_id,
                    "agent_rag_loaded",
                    {"topic": topic, "contextLength": len(context)},
                )
            else:
                logger.info("RAG: no knowledge-base entries found for topic '%s'", topic)
            return context

        logger.warning("RAG: knowledge-search returned %s - %s", rsp.status_code, rsp.text[:200])
    except Exception as exc:
        logger.warning("RAG: error fetching knowledge context: %s", exc)

    return ""


async def fetch_focused_rag_context(
    user_id: str,
    session_id: str,
    interview_type_id: str,
    query: str,
    event_logger: Optional[AgentEventLogger] = None,
) -> str:
    """Perform a targeted mid-session knowledge-base search for a specific query.

    Used by dynamic tools when they need contextual knowledge before calling a
    webhook — this prevents the agent from asking the candidate questions that
    it should be able to answer from its own knowledge base.

    Returns the context string, or an empty string if nothing found or on error.
    """
    agent_secret = os.getenv("AGENT_SECRET")
    if not agent_secret:
        logger.warning("RAG(focused): AGENT_SECRET not set - skipping")
        return ""

    log_event = event_logger or log_agent_event
    headers = {
        "Content-Type": "application/json",
        "X-Agent-Secret": agent_secret,
    }
    payload = {
        "userId": user_id,
        "sessionId": session_id,
        "interviewTypeId": interview_type_id,
        "query": query,
    }

    try:
        async with httpx.AsyncClient() as client:
            rsp = await client.post(
                f"{BACKEND_URL.rstrip('/')}/api/webhooks/knowledge-search",
                json=payload,
                headers=headers,
                timeout=6.0,
            )

        if rsp.status_code == 200:
            context = rsp.json().get("context", "").strip()
            if context:
                logger.info(
                    "RAG(focused): found %d chars for query: '%s…'",
                    len(context),
                    query[:60],
                )
                await log_event(
                    user_id,
                    session_id,
                    "agent_rag_focused",
                    {"query": query[:80], "contextLength": len(context)},
                )
            return context

        logger.warning(
            "RAG(focused): knowledge-search returned %s for query '%s'",
            rsp.status_code,
            query[:60],
        )
    except Exception as exc:
        logger.warning("RAG(focused): error: %s", exc)

    return ""


async def inject_past_memories(agent: Any, user_id: str, topic: str) -> None:
    """Append relevant memories to the agent instructions when available."""
    try:
        if _memory_service is None:
            return

        memories = await _memory_service.search(user_id, topic, limit=3)
        if not memories:
            return

        memory_lines = "\n".join(
            f"- {m.get('memory', str(m))}" for m in memories
        )
        memory_ctx = f"\nPast session context for this candidate:\n{memory_lines}\n"
        await agent.update_instructions(f"{agent.instructions}{memory_ctx}")
        logger.info("Injected %d past memories for user %s", len(memories), user_id)
    except Exception as mem_exc:
        logger.debug("Could not load past memories: %s", mem_exc)


async def fetch_and_inject_on_enter_context(
    agent: Any,
    user_id: str,
    session_id: str,
    topic: str,
    webhook_url: Optional[str],
    interview_type_id: Optional[str] = None,
    event_logger: Optional[AgentEventLogger] = None,
) -> None:
    """Fetch configured on-enter context and append it to the agent instructions."""
    if not webhook_url:
        return

    log_event = event_logger or log_agent_event

    try:
        payload: Dict[str, Any] = {
            "userId": user_id,
            "sessionId": session_id,
            "topic": topic,
        }
        if interview_type_id:
            payload["interviewTypeId"] = interview_type_id

        agent_secret = os.getenv("AGENT_SECRET")
        headers = {
            "Content-Type": "application/json",
            "X-Agent-Secret": agent_secret or "",
        }
        async with httpx.AsyncClient() as client:
            rsp = await client.post(
                webhook_url,
                json=payload,
                headers=headers,
                timeout=5.0,
            )
            if rsp.status_code == 200:
                data = rsp.json()
                context_str = data.get("context", "")
                if context_str:
                    await agent.update_instructions(f"{agent.instructions}\n\n{context_str}")
                    logger.info("Successfully fetched dynamic context")
                    await log_event(
                        user_id,
                        session_id,
                        "agent_context_loaded",
                        {"topic": topic, "hasContext": True},
                    )
            else:
                logger.warning("Failed to fetch context: %s %s", rsp.status_code, rsp.text)
                await log_event(
                    user_id,
                    session_id,
                    "agent_context_error",
                    {"statusCode": rsp.status_code, "response": rsp.text[:300]},
                )
    except Exception as e:
        logger.warning("Error fetching context from webhook %s: %s", webhook_url, e)
        await log_event(
            user_id,
            session_id,
            "agent_context_exception",
            {"error": str(e)},
        )

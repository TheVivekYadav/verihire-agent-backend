import asyncio
import logging
import os
from datetime import datetime
from typing import Any, Awaitable, Callable, Dict, List, Optional

import httpx
from livekit.agents.llm import function_tool

from agent_events import log_agent_event
from agent_context import fetch_focused_rag_context
from room_events import publish_room_event


logger = logging.getLogger("generic-agent.tools")

AgentEventLogger = Callable[[str, str, str, Optional[Dict[str, Any]]], Awaitable[None]]
RoomEventPublisher = Callable[[Any, Dict[str, Any]], Awaitable[None]]

INJECTED_PARAMS = frozenset({"userId", "sessionId", "topic", "interviewTypeId"})


def is_end_interview_tool(function_name: str) -> bool:
    """Return True for snake_case, camelCase, or kebab-case end-interview tools."""
    normalized = function_name.replace("_", "").replace("-", "").lower()
    return normalized == "endinterview"


def _schema_for_llm(raw_params: Any) -> Dict[str, Any]:
    props = raw_params.get("properties") if isinstance(raw_params, dict) else None
    if props is not None and not isinstance(props, dict):
        return {"type": "object", "properties": {}}

    raw_properties = raw_params.get("properties", {}) if isinstance(raw_params, dict) else {}
    properties = {k: v for k, v in raw_properties.items() if k not in INJECTED_PARAMS}
    required = [
        r for r in (raw_params.get("required", []) if isinstance(raw_params, dict) else [])
        if r not in INJECTED_PARAMS
    ]

    schema: Dict[str, Any] = {"type": "object", "properties": properties}
    if required:
        schema["required"] = required
    return schema


def _tool_arguments(raw_arguments: Optional[dict]) -> Dict[str, Any]:
    return raw_arguments or {}

def _isoformat(value: Any) -> Optional[str]:
    if isinstance(value, datetime):
        return value.isoformat()
    if value:
        return str(value)
    return None


def build_dynamic_tools(
    tools_config: List[Dict[str, Any]],
    user_id: str,
    session_id: str,
    topic: str,
    interview_type_id: Optional[str] = None,
    on_interview_end_success: Optional[Callable[[], None]] = None,
    agent_state: Optional[Dict[str, Any]] = None,
    session_ref: Optional[list] = None,
    event_logger: Optional[AgentEventLogger] = None,
    room_event_publisher: Optional[RoomEventPublisher] = None,
) -> list:
    """Build LiveKit function tools from backend-managed tool configuration."""
    tools = []
    state = agent_state if agent_state is not None else {}
    session_holder = session_ref if session_ref is not None else [None]
    log_event = event_logger or log_agent_event
    publish_event = room_event_publisher or publish_room_event

    for tool_cfg in tools_config:
        fn_name = tool_cfg.get("name")
        desc = tool_cfg.get("description", "")
        webhook = tool_cfg.get("webhookUrl")
        raw_params = tool_cfg.get("parameters", {})

        if not fn_name or not webhook:
            logger.warning("Skipping invalid tool config (missing name or webhookUrl): %s", tool_cfg)
            continue

        props = raw_params.get("properties") if isinstance(raw_params, dict) else None
        if props is not None and not isinstance(props, dict):
            logger.warning(
                "Tool '%s' has invalid parameters.properties (expected dict, got %s); "
                "replacing with empty schema.",
                fn_name,
                type(props).__name__,
            )

        raw_schema = {
            "name": fn_name,
            "description": desc,
            "parameters": _schema_for_llm(raw_params),
        }

        def make_tool_func(webhook_url: str, function_name: str, _interview_type_id=interview_type_id):
            async def _webhook_tool_impl(raw_arguments: Optional[dict] = None):
                arguments = _tool_arguments(raw_arguments)
                try:
                    room = session_holder[0].room if session_holder[0] else None
                except Exception:
                    room = None

                logger.info("Calling dynamic tool: %s", function_name)
                if room:
                    await publish_event(room, {"type": "tool_start", "tool": function_name})

                await log_event(
                    user_id,
                    session_id,
                    "agent_tool_invoke",
                    {"tool": function_name, "topic": topic},
                )

                payload = {
                    **arguments,
                    "userId": user_id,
                    "sessionId": session_id,
                    "topic": topic,
                }
                if _interview_type_id:
                    payload["interviewTypeId"] = _interview_type_id

                started_at = _isoformat(state.get("session_start_time"))
                if is_end_interview_tool(function_name) and started_at:
                    payload["started_at"] = started_at

                agent_secret = os.getenv("AGENT_SECRET")
                headers = {"Content-Type": "application/json", "X-Agent-Secret": agent_secret or ""}

                # ── Mid-session RAG lookup ───────────────────────────────
                # Before hitting the webhook, search the knowledge base with
                # the tool's arguments as the query. This means the agent has
                # full domain context and doesn't need to ask the candidate
                # for information it should already know.
                if _interview_type_id and not is_end_interview_tool(function_name):
                    rag_query = " ".join(
                        str(v) for v in arguments.values() if isinstance(v, (str, int, float))
                    ) or topic
                    rag_ctx = await fetch_focused_rag_context(
                        user_id=user_id,
                        session_id=session_id,
                        interview_type_id=_interview_type_id,
                        query=rag_query,
                    )
                    if rag_ctx:
                        payload["rag_context"] = rag_ctx
                        logger.info(
                            "Tool '%s': injected %d chars of RAG context into payload",
                            function_name,
                            len(rag_ctx),
                        )

                last_exc: Optional[Exception] = None
                for attempt in range(2):
                    try:
                        async with httpx.AsyncClient() as client:
                            rsp = await client.post(
                                webhook_url,
                                json=payload,
                                headers=headers,
                                timeout=15.0,
                            )

                        if rsp.status_code == 200:
                            data = rsp.json()
                            if is_end_interview_tool(function_name):
                                state["interview_ended"] = True
                                if on_interview_end_success:
                                    on_interview_end_success()
                            await log_event(
                                user_id,
                                session_id,
                                "agent_tool_success",
                                {"tool": function_name, "statusCode": rsp.status_code},
                            )
                            if room:
                                await publish_event(room, {"type": "tool_success", "tool": function_name})
                                if is_end_interview_tool(function_name):
                                    await publish_event(room, {"type": "interview_ended"})
                            # For endInterview: return a short sentence so the LLM
                            # says only a brief sign-off, not the full score/summary.
                            if is_end_interview_tool(function_name):
                                return "Interview results saved."
                            return data.get("message") or data.get("context") or "Success"

                        reason = f"HTTP {rsp.status_code}: {rsp.text[:300]}"
                        logger.warning(
                            "Tool '%s' returned %s: %s",
                            function_name,
                            rsp.status_code,
                            rsp.text[:300],
                        )
                        await log_event(
                            user_id,
                            session_id,
                            "agent_tool_error",
                            {
                                "tool": function_name,
                                "statusCode": rsp.status_code,
                                "response": rsp.text[:300],
                            },
                        )
                        if room:
                            await publish_event(
                                room,
                                {"type": "tool_error", "tool": function_name, "reason": reason},
                            )
                        return f"Error: {rsp.status_code} {rsp.text[:200]}"
                    except Exception as exc:
                        last_exc = exc
                        if attempt == 0:
                            logger.warning(
                                "Tool '%s' attempt %d failed: %s - retrying once",
                                function_name,
                                attempt + 1,
                                exc,
                            )
                            await asyncio.sleep(0.5)

                reason = str(last_exc)
                logger.warning("Tool '%s' failed after retries: %s", function_name, reason)
                await log_event(
                    user_id,
                    session_id,
                    "agent_tool_exception",
                    {"tool": function_name, "error": reason},
                )
                if room:
                    await publish_event(
                        room,
                        {"type": "tool_error", "tool": function_name, "reason": reason},
                    )
                return f"Error calling webhook: {reason}"

            return _webhook_tool_impl

        tools.append(function_tool(f=make_tool_func(webhook, fn_name), raw_schema=raw_schema))

    return tools

import logging
import os
import httpx
import json
from typing import Optional, List, Dict, Any

from livekit.agents import (
    Agent,
)
from livekit.agents.llm import function_tool

logger = logging.getLogger("generic-agent")

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")


async def _log_agent_event(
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


def _build_dynamic_tools(
    tools_config: List[Dict[str, Any]],
    user_id: str,
    session_id: str,
    topic: str
) -> list:
    """Dynamically builds a list of RawFunctionTool objects from the backend config."""
    tools = []
    
    for tool_cfg in tools_config:
        fn_name = tool_cfg.get("name")
        desc = tool_cfg.get("description", "")
        webhook = tool_cfg.get("webhookUrl")
        params = tool_cfg.get("parameters", {}).get("properties", {})
        
        if not fn_name or not webhook:
            logger.warning(f"Skipping invalid tool config: {tool_cfg}")
            continue
            
        raw_schema = {
            "name": fn_name,
            "description": desc,
            "parameters": {
                "type": "object",
                "properties": params
            }
        }
        
        # Create a closure bound to the current tool's webhook URL
        def make_tool_func(webhook_url, function_name):
            async def _webhook_tool_impl(**kwargs):
                logger.info(f"Calling dynamic tool: {function_name}")
                await _log_agent_event(
                    user_id,
                    session_id,
                    "agent_tool_invoke",
                    {"tool": function_name, "topic": topic}
                )
                payload = {
                    "userId": user_id,
                    "sessionId": session_id,
                    "topic": topic,
                    **kwargs
                }
                
                agent_secret = os.getenv("AGENT_SECRET")
                headers = {"Content-Type": "application/json", "X-Agent-Secret": agent_secret or ""}
                async with httpx.AsyncClient() as client:
                    try:
                        rsp = await client.post(webhook_url, json=payload, headers=headers, timeout=10.0)
                        if rsp.status_code == 200:
                            data = rsp.json()
                            await _log_agent_event(
                                user_id,
                                session_id,
                                "agent_tool_success",
                                {"tool": function_name, "statusCode": rsp.status_code}
                            )
                            return data.get("message", "Success")
                        await _log_agent_event(
                            user_id,
                            session_id,
                            "agent_tool_error",
                            {"tool": function_name, "statusCode": rsp.status_code, "response": rsp.text[:300]}
                        )
                        return f"Error: {rsp.status_code} {rsp.text}"
                    except Exception as e:
                        await _log_agent_event(
                            user_id,
                            session_id,
                            "agent_tool_exception",
                            {"tool": function_name, "error": str(e)}
                        )
                        return f"Error calling webhook: {str(e)}"
            return _webhook_tool_impl
            
        tool = function_tool(
            f=make_tool_func(webhook, fn_name),
            raw_schema=raw_schema
        )
        tools.append(tool)
        
    return tools


class GenericAgent(Agent):
    """A generic, configuration-driven voice agent.
    
    Its instructions and tools are entirely dictated by the backend configuration.
    On session start it automatically retrieves relevant knowledge-base entries
    (RAG) and injects them into the system prompt so the agent can give
    context-aware, topic-grounded answers during interviews.
    """
    
    def __init__(
        self,
        user_id: str,
        session_id: str,
        topic: str,
        base_instructions: str,
        tools_config: List[Dict[str, Any]] = None,
        on_enter_webhook: Optional[str] = None,
        interview_type_id: Optional[str] = None,
        **kwargs # Pass along llm, stt, vad, tts, etc
    ) -> None:
        
        if not os.getenv("AGENT_SECRET"):
            logger.warning("GenericAgent: AGENT_SECRET is not set in the environment variables!")
            
        # Build raw function tools dynamically
        tools_list = _build_dynamic_tools(
            tools_config or [],
            user_id=user_id,
            session_id=session_id,
            topic=topic
        )
        
        super().__init__(
            instructions=base_instructions or "You are a helpful assistant.",
            tools=tools_list,
            **kwargs
        )
        
        self.user_id = user_id
        self.session_id = session_id
        self.topic = topic
        self.on_enter_webhook = on_enter_webhook
        # interview_type_id used for RAG knowledge-base lookup; falls back to topic
        self.interview_type_id = interview_type_id or topic
        
        logger.info(f"GenericAgent initialized for user: {user_id}, topic: {topic}")

    async def _fetch_rag_context(self) -> str:
        """Fetch relevant knowledge-base entries for the current topic (RAG).

        Calls ``POST /api/webhooks/knowledge-search`` which requires the
        agent secret and returns a ``context`` string built from the top
        matching knowledge-base documents.

        Returns an empty string when no relevant entries are found or when
        the backend is unavailable.
        """
        agent_secret = os.getenv("AGENT_SECRET")
        if not agent_secret:
            logger.warning("RAG: AGENT_SECRET not set – skipping knowledge-base lookup")
            return ""

        backend_url = BACKEND_URL.rstrip("/")
        headers = {
            "Content-Type": "application/json",
            "X-Agent-Secret": agent_secret,
        }
        payload = {
            "userId": self.user_id,
            "sessionId": self.session_id,
            "interviewTypeId": self.interview_type_id,
            "query": f"Key concepts, questions, and knowledge for {self.topic} interview",
        }

        try:
            async with httpx.AsyncClient() as client:
                rsp = await client.post(
                    f"{backend_url}/api/webhooks/knowledge-search",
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
                        self.topic,
                    )
                    await _log_agent_event(
                        self.user_id,
                        self.session_id,
                        "agent_rag_loaded",
                        {"topic": self.topic, "contextLength": len(context)},
                    )
                else:
                    logger.info("RAG: no knowledge-base entries found for topic '%s'", self.topic)
                return context
            else:
                logger.warning(
                    "RAG: knowledge-search returned %s – %s",
                    rsp.status_code,
                    rsp.text[:200],
                )
        except Exception as exc:
            logger.warning("RAG: error fetching knowledge context: %s", exc)

        return ""

    async def on_enter(self):
        """Called when agent enters the session"""
        logger.info("GenericAgent entering session")
        await _log_agent_event(
            self.user_id,
            self.session_id,
            "agent_session_start",
            {"topic": self.topic}
        )

        # ── RAG: inject knowledge-base context into instructions ──────────
        rag_context = await self._fetch_rag_context()
        if rag_context:
            merged = f"{self.instructions}\n\n## Relevant Knowledge Base Context\n{rag_context}"
            await self.update_instructions(merged)
        
        # Fetch dynamic context from webhook if configured
        if self.on_enter_webhook:
            try:
                payload = {
                    "userId": self.user_id,
                    "sessionId": self.session_id,
                    "topic": self.topic
                }
                agent_secret = os.getenv("AGENT_SECRET")
                headers = {
                    "Content-Type": "application/json",
                    "X-Agent-Secret": agent_secret or "",
                }
                async with httpx.AsyncClient() as client:
                    rsp = await client.post(
                        self.on_enter_webhook,
                        json=payload,
                        headers=headers,
                        timeout=5.0
                    )
                    if rsp.status_code == 200:
                        data = rsp.json()
                        context_str = data.get("context", "")
                        if context_str:
                            merged_instructions = f"{self.instructions}\n\n{context_str}"
                            await self.update_instructions(merged_instructions)
                            logger.info("Successfully fetched dynamic context")
                            await _log_agent_event(
                                self.user_id,
                                self.session_id,
                                "agent_context_loaded",
                                {"topic": self.topic, "hasContext": True}
                            )
                    else:
                        logger.warning(f"Failed to fetch context: {rsp.status_code} {rsp.text}")
                        await _log_agent_event(
                            self.user_id,
                            self.session_id,
                            "agent_context_error",
                            {"statusCode": rsp.status_code, "response": rsp.text[:300]}
                        )
            except Exception as e:
                logger.warning(f"Error fetching context from webhook {self.on_enter_webhook}: {e}")
                await _log_agent_event(
                    self.user_id,
                    self.session_id,
                    "agent_context_exception",
                    {"error": str(e)}
                )
                
        # Generate the initial greeting based on the newly updated instructions
        await self.session.generate_reply()


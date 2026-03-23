import logging
import os
import httpx
import json
import asyncio
from typing import Optional, List, Dict, Any

from livekit.agents import (
    Agent,
    RunContext,
)
from livekit.agents.llm import function_tool

logger = logging.getLogger("generic-agent")

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")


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
                            return data.get("message", "Success")
                        return f"Error: {rsp.status_code} {rsp.text}"
                    except Exception as e:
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
    """
    
    def __init__(
        self,
        user_id: str,
        session_id: str,
        topic: str,
        base_instructions: str,
        tools_config: List[Dict[str, Any]] = None,
        on_enter_webhook: Optional[str] = None,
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
        
        logger.info(f"GenericAgent initialized for user: {user_id}, topic: {topic}")

    async def on_enter(self):
        """Called when agent enters the session"""
        logger.info("GenericAgent entering session")
        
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
                    else:
                        logger.warning(f"Failed to fetch context: {rsp.status_code} {rsp.text}")
            except Exception as e:
                logger.warning(f"Error fetching context from webhook {self.on_enter_webhook}: {e}")
                
        # Generate the initial greeting based on the newly updated instructions
        await self.session.generate_reply()

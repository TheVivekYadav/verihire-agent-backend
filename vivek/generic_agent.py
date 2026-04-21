import logging
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from livekit.agents import Agent

from agent_context import (
    fetch_and_inject_on_enter_context,
    fetch_rag_context,
    inject_past_memories,
)
from agent_events import log_agent_event as _log_agent_event
from dynamic_tools import build_dynamic_tools, is_end_interview_tool as _is_end_interview_tool
from room_events import publish_room_event as _publish_room_event, setup_floor_listener


logger = logging.getLogger("generic-agent")


def _build_dynamic_tools(
    tools_config: List[Dict[str, Any]],
    user_id: str,
    session_id: str,
    topic: str,
    interview_type_id: Optional[str] = None,
    **kwargs,
) -> list:
    """Compatibility wrapper for older tests/imports."""
    kwargs.setdefault("event_logger", _log_agent_event)
    kwargs.setdefault("room_event_publisher", _publish_room_event)
    return build_dynamic_tools(
        tools_config,
        user_id=user_id,
        session_id=session_id,
        topic=topic,
        interview_type_id=interview_type_id,
        **kwargs,
    )


def _with_tool_usage_guidance(
    base_instructions: Optional[str],
    tools_config: Optional[List[Dict[str, Any]]],
) -> str:
    instructions = base_instructions or "You are a helpful assistant."
    if any(_is_end_interview_tool(t.get("name", "")) for t in (tools_config or [])):
        instructions += (
            "\n\n## Tool Usage Instructions\n"
            "- You MUST call the `endInterview` tool when: the candidate asks to be scored, "
            "says 'end the interview', 'score me', or you have finished all planned questions.\n"
            "- Provide `score` (0-100), `summary` (written feedback), and `questions_asked` "
            "(list of every question with `question`, `answer`, `rating` 1-10, `feedback`).\n"
            "- Do NOT ask the candidate to wait - call the tool immediately.\n"
        )
    return instructions


class GenericAgent(Agent):
    """Configuration-driven voice agent with dynamic tools and context loading."""

    def __init__(
        self,
        user_id: str,
        session_id: str,
        topic: str,
        base_instructions: str,
        tools_config: List[Dict[str, Any]] = None,
        on_enter_webhook: Optional[str] = None,
        interview_type_id: Optional[str] = None,
        agent_role: str = "primary",
        **kwargs,
    ) -> None:
        if not os.getenv("AGENT_SECRET"):
            logger.warning("GenericAgent: AGENT_SECRET is not set in the environment variables!")

        self._agent_state: Dict[str, Any] = {
            "interview_ended": False,
            "session_start_time": None,
        }
        self._session_ref: list = [None]

        tools_list = _build_dynamic_tools(
            tools_config or [],
            user_id=user_id,
            session_id=session_id,
            topic=topic,
            interview_type_id=interview_type_id,
            agent_state=self._agent_state,
            session_ref=self._session_ref,
            on_interview_end_success=lambda: self._agent_state.__setitem__("interview_ended", True),
        )

        super().__init__(
            instructions=_with_tool_usage_guidance(base_instructions, tools_config),
            tools=tools_list,
            **kwargs,
        )

        self.user_id = user_id
        self.session_id = session_id
        self.topic = topic
        self.on_enter_webhook = on_enter_webhook
        self.interview_type_id = interview_type_id or topic
        self.agent_role = agent_role

        logger.info(
            "GenericAgent initialized for user=%s topic=%s interviewTypeId=%s role=%s",
            user_id,
            topic,
            self.interview_type_id,
            agent_role,
        )

    @property
    def interview_ended(self) -> bool:
        """Public flag used by the shutdown callback in main.py."""
        return bool(self._agent_state.get("interview_ended", False))

    async def on_enter(self):
        """Called when the agent enters the session."""
        logger.info("GenericAgent entering session (role=%s)", self.agent_role)

        self._agent_state["session_start_time"] = datetime.now(timezone.utc)
        self._session_ref[0] = self.session

        await _log_agent_event(
            self.user_id,
            self.session_id,
            "agent_session_start",
            {"topic": self.topic, "role": self.agent_role},
        )

        rag_context = await fetch_rag_context(
            self.user_id,
            self.session_id,
            self.topic,
            self.interview_type_id,
            event_logger=_log_agent_event,
        )
        if rag_context:
            await self.update_instructions(
                f"{self.instructions}\n\n## Relevant Knowledge Base Context\n{rag_context}"
            )

        await inject_past_memories(self, self.user_id, self.topic)
        await fetch_and_inject_on_enter_context(
            self,
            user_id=self.user_id,
            session_id=self.session_id,
            topic=self.topic,
            webhook_url=self.on_enter_webhook,
            interview_type_id=self.interview_type_id,
            event_logger=_log_agent_event,
        )

        setup_floor_listener(self, event_publisher=_publish_room_event)

        if self.agent_role == "secondary":
            room = getattr(self.session, "room", None)
            if room:
                my_identity = getattr(getattr(room, "local_participant", None), "identity", None)
                await _publish_room_event(
                    room,
                    {"type": "agent_ready", "role": "secondary", "identity": my_identity},
                )
            logger.info("Secondary agent ready - waiting for floor_cede")
            return

        await self.session.generate_reply()

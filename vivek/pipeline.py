"""Agent pipeline configuration and factory utilities.

Centralises room-name parsing, model defaults, and session creation so
that ``main.py`` stays thin and each concern can be tested independently.

Room name convention (set by the frontend connection-details API):
    ``<userId>-interview-<topic>[-<timestamp>]``

Where ``<topic>`` can be:
  * A built-in topic key  (e.g. ``python``, ``system_design``, ``dsa``)
  * A custom interview-type ID starting with ``custom_``
    (e.g. ``custom_1718000000_ab3c9d``)

Any room whose name does not match the pattern is dispatched to an
informational agent that politely tells the user to start a session from
the dashboard.
"""
from __future__ import annotations

import logging
import re
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Optional, Tuple

from livekit.agents import Agent, AgentSession
from livekit.plugins import deepgram, openai

from interview_agent import InterviewAgent, InterviewData

logger = logging.getLogger("verihire.pipeline")

# ---------------------------------------------------------------------------
# Model / plugin defaults – change here to affect the whole pipeline
# ---------------------------------------------------------------------------

LLM_MODEL: str = "gpt-4o-mini"
STT_MODEL: str = "nova-3"
TTS_VOICE: str = "alloy"


# ---------------------------------------------------------------------------
# Room-name parsing
# ---------------------------------------------------------------------------

class RoomKind(str, Enum):
    """Type of agent session to start based on the LiveKit room name."""
    INTERVIEW = "interview"
    UNKNOWN = "unknown"


@dataclass(frozen=True)
class RoomInfo:
    """Structured room metadata parsed from a LiveKit room name."""
    room_name: str
    kind: RoomKind
    user_id: str
    topic: str = "general"
    # Set when topic is a custom interview-type ID (starts with "custom_").
    # The InterviewAgent uses this to fetch knowledge-base context from the
    # backend before the first greeting.
    interview_type_id: Optional[str] = field(default=None)


# ``<userId>-interview-<topic>[-<timestamp>]``
# Topic may include underscores but NOT hyphens (use underscores for multi-
# word topics, e.g. ``system_design``).  An optional pure-digit suffix is
# treated as a timestamp and ignored.
_INTERVIEW_RE = re.compile(
    r"^(?P<user_id>.+?)-interview-(?P<topic>[^-]+(?:_[^-]+)*)(?:-\d+)?$"
)


def parse_room_name(room_name: str) -> RoomInfo:
    """Parse a LiveKit room name into structured :class:`RoomInfo`.

    Supported formats
    -----------------
    * ``<userId>-interview-<topic>[-<ts>]``   → :attr:`RoomKind.INTERVIEW`
    * Anything else                           → :attr:`RoomKind.UNKNOWN`

    Custom interview-type IDs start with ``custom_``.  When detected, the
    full topic string is also stored in :attr:`RoomInfo.interview_type_id`
    so the agent can fetch the associated knowledge base.
    """
    m = _INTERVIEW_RE.match(room_name)
    if m:
        topic = m.group("topic")
        interview_type_id: Optional[str] = topic if topic.startswith("custom_") else None
        return RoomInfo(
            room_name=room_name,
            kind=RoomKind.INTERVIEW,
            user_id=m.group("user_id"),
            topic=topic,
            interview_type_id=interview_type_id,
        )

    # Fallback – unrecognised format
    user_id = room_name.split("-")[0] if "-" in room_name else room_name
    logger.warning(
        "Unrecognised room name format '%s'; dispatching informational agent",
        room_name,
    )
    return RoomInfo(
        room_name=room_name,
        kind=RoomKind.UNKNOWN,
        user_id=user_id,
    )


# ---------------------------------------------------------------------------
# Session factory
# ---------------------------------------------------------------------------

class _InformationalAgent(Agent):
    """Minimal agent used when the room name cannot be parsed."""

    async def on_enter(self) -> None:
        await self.session.generate_reply(
            instructions=(
                "Politely inform the user that this session type is not recognised. "
                "Ask them to return to the VeriHire dashboard and start a new interview "
                "from there. Keep the message short and friendly, then say goodbye."
            ),
            allow_interruptions=False,
        )


def build_session(room_info: RoomInfo, vad: Any) -> Tuple[AgentSession, object]:
    """Build the ``(session, agent)`` pair for the given room.

    The caller is responsible for starting the returned session.
    """
    if room_info.kind == RoomKind.INTERVIEW:
        logger.info(
            "Creating InterviewAgent for user=%s topic=%s interview_type_id=%s",
            room_info.user_id,
            room_info.topic,
            room_info.interview_type_id,
        )
        session: AgentSession = AgentSession[InterviewData](
            vad=vad,
            llm=openai.LLM(model=LLM_MODEL),
            stt=deepgram.STT(model=STT_MODEL),
            tts=openai.TTS(voice=TTS_VOICE),
            userdata=InterviewData(topic=room_info.topic),
        )
        agent = InterviewAgent(
            user_id=room_info.user_id,
            topic=room_info.topic,
            interview_type_id=room_info.interview_type_id,
        )
    else:
        logger.warning(
            "Unknown room kind for room '%s'; starting informational agent",
            room_info.room_name,
        )
        session = AgentSession(
            vad=vad,
            llm=openai.LLM(model=LLM_MODEL),
            stt=deepgram.STT(model=STT_MODEL),
            tts=openai.TTS(voice=TTS_VOICE),
        )
        agent = _InformationalAgent(instructions="You are a helpful assistant.")

    return session, agent

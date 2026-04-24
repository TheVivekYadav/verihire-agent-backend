"""Agent pipeline configuration and factory utilities.

Centralises room-name parsing, model defaults, and session creation so
that ``main.py`` stays thin and each concern can be tested independently.
"""
from __future__ import annotations

import logging
import re
from dataclasses import dataclass
from enum import Enum
from typing import Any, Optional, Tuple

from livekit.agents import AgentSession
from livekit.plugins import deepgram, openai

from generic_agent import GenericAgent
from panel_context import PanelContext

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
    PROFILE = "profile"
    INTERVIEW = "interview"


@dataclass(frozen=True)
class RoomInfo:
    """Structured room metadata parsed from a LiveKit room name."""
    room_name: str
    kind: RoomKind
    user_id: str
    topic: str = "general"


# <userId>-interview-<topic>[-<timestamp>]
_INTERVIEW_RE = re.compile(
    r"^(?P<user_id>.+?)-interview-(?P<topic>[^-]+)(?:-\d+)?$"
)

# <userId>-profile
_PROFILE_RE = re.compile(r"^(?P<user_id>.+)-profile$")


def parse_room_name(room_name: str) -> RoomInfo:
    """Parse a LiveKit room name into structured :class:`RoomInfo`.

    Supported formats
    -----------------
    * ``<userId>-interview-<topic>[-<timestamp>]``  → :attr:`RoomKind.INTERVIEW`
    * ``<userId>-profile``                          → :attr:`RoomKind.PROFILE`
    * Anything else is treated as a profile session; the user ID is taken
      from the text before the first ``-`` character (or the whole name).
    """
    m = _INTERVIEW_RE.match(room_name)
    if m:
        return RoomInfo(
            room_name=room_name,
            kind=RoomKind.INTERVIEW,
            user_id=m.group("user_id"),
            topic=m.group("topic"),
        )

    m = _PROFILE_RE.match(room_name)
    if m:
        return RoomInfo(
            room_name=room_name,
            kind=RoomKind.PROFILE,
            user_id=m.group("user_id"),
        )

    # Fallback: anything before the first '-' is used as the user ID
    user_id = room_name.split("-")[0] if "-" in room_name else room_name
    logger.warning(
        "Unrecognised room name format '%s'; defaulting to PROFILE agent",
        room_name,
    )
    return RoomInfo(
        room_name=room_name,
        kind=RoomKind.PROFILE,
        user_id=user_id,
    )


# ---------------------------------------------------------------------------
# Session factory
# ---------------------------------------------------------------------------

def build_session(
    room_info: RoomInfo,
    vad: Any,
    agent_config: Optional[dict] = None,
    interview_type_id: Optional[str] = None,
    agent_role: str = "primary",
    panel_context: Optional[PanelContext] = None,
) -> Tuple[AgentSession, object]:
    """Build the ``(session, agent)`` pair for the given room.

    Parameters
    ----------
    room_info:
        Parsed room metadata produced by :func:`parse_room_name`.
    vad:
        Pre-warmed Silero VAD instance from the worker process's userdata.
    agent_config:
        Optional dict with keys ``llmModel``, ``sttModel``, ``ttsVoice``,
        and ``customInstructions`` loaded from a :class:`VoiceAgentConfig`
        stored in MongoDB.  When ``None`` the pipeline-level defaults are
        used (``LLM_MODEL``, ``STT_MODEL``, ``TTS_VOICE``).
    interview_type_id:
        Optional MongoDB InterviewType ``id`` string.  When provided the
        agent's on-enter webhook will forward it so the backend can inject
        the correct knowledge base entries into the session context.
    agent_role:
        ``"primary"`` (default) or ``"secondary"``.  Secondary agents wait
        for a ``floor_cede`` data-channel message before speaking.

    The caller is responsible for calling ``session.start()``.
    """
    llm_model: str = (agent_config or {}).get("llmModel", LLM_MODEL)
    stt_model: str = (agent_config or {}).get("sttModel", STT_MODEL)
    tts_voice: str = (agent_config or {}).get("ttsVoice", TTS_VOICE)
    custom_instructions: Optional[str] = (agent_config or {}).get("customInstructions")
    tools_config: list = (agent_config or {}).get("tools", [])
    on_enter_webhook: Optional[str] = (agent_config or {}).get("onEnterWebhook")
    # Prefer the explicit metadata value from the room/job. Fall back to the
    # agent config only when metadata did not provide an interview type.
    config_interview_type_id: Optional[str] = (agent_config or {}).get("interviewTypeId")
    resolved_interview_type_id = interview_type_id or config_interview_type_id

    logger.info(
        "Creating GenericAgent for user=%s topic=%s llm=%s interviewTypeId=%s role=%s",
        room_info.user_id,
        room_info.topic,
        llm_model,
        resolved_interview_type_id,
        agent_role,
    )

    session = AgentSession[dict](
        vad=vad,
        llm=openai.LLM(model=llm_model),
        stt=deepgram.STT(model=stt_model),
        tts=openai.TTS(voice=tts_voice),
        userdata={},
    )

    agent = GenericAgent(
        user_id=room_info.user_id,
        session_id=str(id(session)),
        topic=room_info.topic,
        base_instructions=custom_instructions,
        tools_config=tools_config,
        on_enter_webhook=on_enter_webhook,
        interview_type_id=resolved_interview_type_id,
        agent_role=agent_role,
        panel_context=panel_context,
    )

    return session, agent

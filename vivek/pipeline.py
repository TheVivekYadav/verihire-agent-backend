"""Agent pipeline configuration and factory utilities.

Centralises room-name parsing, model defaults, and session creation so
that ``main.py`` stays thin and each concern can be tested independently.

Note: The voice-based profile builder agent has been removed. Profile
building is now done via resume upload in the web application.
"""
from __future__ import annotations

import logging
import os
import re
from dataclasses import dataclass
from enum import Enum
from typing import Any, Optional, Tuple

import httpx

from livekit.agents import AgentSession
from livekit.plugins import deepgram, openai

from interview_agent import InterviewAgent, InterviewData

logger = logging.getLogger("verihire.pipeline")

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
AGENT_SECRET = os.getenv("AGENT_SECRET", "")

# ---------------------------------------------------------------------------
# Model / plugin defaults – overridden per-session by agent config from DB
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
# Agent config fetcher
# ---------------------------------------------------------------------------

async def fetch_agent_config(topic: str) -> Optional[dict]:
    """Fetch the agent configuration for a given interview topic from the backend.

    The backend resolves the topic ID → interview type → assigned agent config.
    Returns ``None`` when the topic has no assigned agent or the backend is
    unavailable, so callers fall back to the module-level defaults.
    """
    if not AGENT_SECRET:
        logger.warning("AGENT_SECRET is not set; skipping agent config fetch")
        return None
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{BACKEND_URL}/api/interview/agent-config",
                params={"topic": topic},
                headers={"X-Agent-Secret": AGENT_SECRET},
                timeout=5.0,
            )
            if response.status_code == 200:
                data = response.json()
                cfg = data.get("agentConfig")
                if cfg:
                    logger.info(
                        "Fetched agent config '%s' for topic '%s'",
                        cfg.get("name", "<unnamed>"),
                        topic,
                    )
                    return cfg
                logger.debug("No agent config assigned for topic '%s'; using defaults", topic)
                return None
            logger.warning(
                "Agent config endpoint returned %s for topic '%s'",
                response.status_code,
                topic,
            )
            return None
    except Exception as exc:
        logger.warning("Failed to fetch agent config for topic '%s': %s", topic, exc)
        return None


# ---------------------------------------------------------------------------
# Session factory
# ---------------------------------------------------------------------------

def build_session(
    room_info: RoomInfo,
    vad: Any,
    agent_config: Optional[dict] = None,
) -> Tuple[AgentSession, object]:
    """Build the ``(session, agent)`` pair for the given room.

    The caller is responsible for calling ``session.start()``.

    ``agent_config`` is an optional dict fetched from the backend by
    :func:`fetch_agent_config`. When provided, its fields override the
    module-level defaults (LLM model, STT model, TTS voice, temperature,
    system prompt template, and greeting).

    Profile rooms are no longer supported via voice agent (profile building
    is done through resume upload). If a profile room is received, this
    function raises :class:`ValueError`.
    """
    if room_info.kind == RoomKind.INTERVIEW:
        # Resolve per-session model settings, falling back to module defaults
        cfg = agent_config or {}
        llm_model = cfg.get("llmModel") or LLM_MODEL
        stt_model = cfg.get("sttModel") or STT_MODEL
        tts_voice = cfg.get("ttsVoice") or TTS_VOICE
        temperature: Optional[float] = cfg.get("temperature")
        system_prompt_override: Optional[str] = cfg.get("systemPromptTemplate") or None
        greeting: Optional[str] = cfg.get("greeting") or None

        logger.info(
            "Creating InterviewAgent for user=%s topic=%s llm=%s stt=%s tts=%s",
            room_info.user_id,
            room_info.topic,
            llm_model,
            stt_model,
            tts_voice,
        )
        llm_kwargs: dict = {"model": llm_model}
        if temperature is not None:
            llm_kwargs["temperature"] = temperature

        session: AgentSession = AgentSession[InterviewData](
            vad=vad,
            llm=openai.LLM(**llm_kwargs),
            stt=deepgram.STT(model=stt_model),
            tts=openai.TTS(voice=tts_voice),
            userdata=InterviewData(topic=room_info.topic),
        )
        agent = InterviewAgent(
            user_id=room_info.user_id,
            topic=room_info.topic,
            system_prompt_override=system_prompt_override,
            greeting=greeting,
        )
    else:
        # Profile builder agent has been removed; profile rooms are rejected.
        raise ValueError(
            f"Room '{room_info.room_name}' is a profile room, but the voice-based "
            "ProfileBuilderAgent has been removed. Profile building is now done via "
            "resume upload in the web application."
        )

    return session, agent


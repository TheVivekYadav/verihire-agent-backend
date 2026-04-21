import json
import logging
import os
from datetime import datetime, timezone
from dotenv import load_dotenv

import httpx
from livekit.agents import (
    JobContext,
    JobProcess,
    RoomInputOptions,
    RoomOutputOptions,
    WorkerOptions,
    cli,
    metrics,
)
from livekit.agents.voice import MetricsCollectedEvent
from livekit.plugins import silero

from pipeline import build_session, parse_room_name, RoomInfo, RoomKind

logger = logging.getLogger("verihire-voice-agent")

# Load environment variables
load_dotenv(dotenv_path=".env.local")

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
AGENT_SECRET = os.getenv("AGENT_SECRET", "")
DEFAULT_AGENT_CONFIG_ID = os.getenv("DEFAULT_AGENT_CONFIG_ID", "")
DEFAULT_INTERVIEW_AGENT_CONFIG_ID = os.getenv("DEFAULT_INTERVIEW_AGENT_CONFIG_ID", "agent_interview_sys123")
DEFAULT_PROFILE_AGENT_CONFIG_ID = os.getenv("DEFAULT_PROFILE_AGENT_CONFIG_ID", "agent_profile_sys123")


def _parse_metadata(raw_metadata: str | None, source: str) -> dict:
    if not raw_metadata:
        return {}
    try:
        parsed = json.loads(raw_metadata)
        return parsed if isinstance(parsed, dict) else {}
    except Exception as exc:
        logger.warning("Could not parse %s metadata: %s", source, exc)
        return {}


def _metadata_string_value(metadata: dict, key: str) -> str | None:
    value = metadata.get(key)
    if isinstance(value, str) and value.strip():
        return value.strip()
    return None


def _extract_agent_config_id(raw_metadata: str | None, source: str) -> str | None:
    parsed = _parse_metadata(raw_metadata, source)
    agent_config_id = _metadata_string_value(parsed, "agentConfigId")
    if raw_metadata and not agent_config_id:
        logger.info("%s metadata present but no agentConfigId found", source)
    return agent_config_id


def _extract_interview_type_id(raw_metadata: str | None, source: str = "metadata") -> str | None:
    parsed = _parse_metadata(raw_metadata, source)
    return _metadata_string_value(parsed, "interviewTypeId")


def _extract_candidate_user_id(raw_metadata: str | None, source: str = "metadata") -> str | None:
    parsed = _parse_metadata(raw_metadata, source)
    return (
        _metadata_string_value(parsed, "candidateUserId")
        or _metadata_string_value(parsed, "userId")
    )


def _extract_topic(raw_metadata: str | None, source: str = "metadata") -> str | None:
    parsed = _parse_metadata(raw_metadata, source)
    return _metadata_string_value(parsed, "topic")


def _extract_agent_role(raw_metadata: str | None) -> str:
    """Return 'secondary' if the job metadata requests a secondary role, else 'primary'."""
    parsed = _parse_metadata(raw_metadata, "Job")
    role = _metadata_string_value(parsed, "role")
    if role == "secondary":
        return "secondary"
    return "primary"


def _fallback_agent_config_id(kind: RoomKind) -> str:
    if DEFAULT_AGENT_CONFIG_ID:
        return DEFAULT_AGENT_CONFIG_ID
    if kind == RoomKind.PROFILE:
        return DEFAULT_PROFILE_AGENT_CONFIG_ID
    return DEFAULT_INTERVIEW_AGENT_CONFIG_ID


def setup_langfuse():    """Initializes OpenTelemetry export to Langfuse using LiveKit's built-in traces."""
    langfuse_public = os.getenv("LANGFUSE_PUBLIC_KEY")
    langfuse_secret = os.getenv("LANGFUSE_SECRET_KEY")
    langfuse_host = (
        os.getenv("LANGFUSE_HOST")
        or os.getenv("LANGFUSE_BASE_URL")
        or "https://cloud.langfuse.com"
    )
    
    if not langfuse_public or not langfuse_secret:
        logger.info(
            "Langfuse not configured (missing LANGFUSE_PUBLIC_KEY/LANGFUSE_SECRET_KEY), skipping observability export."
        )
        return

    logger.info("Initializing Langfuse exporter with host: %s", langfuse_host)
        
    try:
        from opentelemetry import trace
        from opentelemetry.sdk.trace import TracerProvider
        from opentelemetry.sdk.trace.export import BatchSpanProcessor
        from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
        import base64
        
        provider = TracerProvider()
        auth = base64.b64encode(f"{langfuse_public}:{langfuse_secret}".encode("utf-8")).decode("utf-8")
        
        otlp_exporter = OTLPSpanExporter(
            endpoint=f"{langfuse_host.rstrip('/')}/api/public/otlp/trace/v1/traces",
            headers={"Authorization": f"Basic {auth}"}
        )
        
        processor = BatchSpanProcessor(otlp_exporter)
        provider.add_span_processor(processor)
        
        trace.set_tracer_provider(provider)
        logger.info("Langfuse OpenTelemetry trace export initialized!")
    except ImportError as e:
        logger.warning(f"Failed to initialize Langfuse OpenTelemetry: {e}")


def prewarm(proc: JobProcess):
    """Prewarm function to load models before agent starts."""
    proc.userdata["vad"] = silero.VAD.load()
    logger.info("VAD model prewarmed")


def setup_data_tracks(session, room_info):
    """Register a data-channel listener and return a broadcast helper.

    Returns an async callable ``broadcast_state(payload: dict)`` that
    serialises *payload* to JSON and publishes it over the LiveKit data
    channel so the frontend can consume real-time interview events.
    """

    async def broadcast_state(payload: dict) -> None:
        """Publish *payload* to the LiveKit data channel, best-effort."""
        try:
            room = getattr(session, "room", None)
            local = getattr(room, "local_participant", None) if room else None
            if local is None:
                return
            data = json.dumps(payload).encode()
            await local.publish_data(data, reliable=True)
        except Exception as exc:
            logger.debug("Could not broadcast interview state: %s", exc)

    return broadcast_state


async def _fetch_agent_config(agent_config_id: str) -> dict | None:
    """Fetch a VoiceAgentConfig from the core backend by its ID.

    Returns the config dict on success or ``None`` if not found / on error.
    """
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{BACKEND_URL}/api/agents/config/{agent_config_id}",
                headers={"X-Agent-Secret": AGENT_SECRET},
                timeout=5.0,
            )
        if response.status_code == 200:
            return response.json().get("config")
        logger.warning(
            "Agent config %s not found (status %s)",
            agent_config_id,
            response.status_code,
        )
    except Exception as exc:
        logger.error("Error fetching agent config %s: %s", agent_config_id, exc)
    return None


async def entrypoint(ctx: JobContext):
    """Main entry point for the voice agent."""
    await ctx.connect()
    room_name = ctx.room.name
    logger.info("Connected to room: %s", room_name)

    room_info = parse_room_name(room_name)
    logger.info(
        "Dispatching %s agent for user=%s",
        room_info.kind.value,
        room_info.user_id,
    )

    # ── Resolve agent config from job metadata (preferred), then room metadata ──
    agent_config: dict | None = None
    job_metadata = getattr(getattr(ctx, "job", None), "metadata", None)
    room_metadata = ctx.room.metadata

    agent_config_id = _extract_agent_config_id(job_metadata, "Job")
    interview_type_id: str | None = _extract_interview_type_id(job_metadata, "Job")
    agent_role: str = _extract_agent_role(job_metadata)
    candidate_user_id = _extract_candidate_user_id(job_metadata, "Job")
    metadata_topic = _extract_topic(job_metadata, "Job")

    if not agent_config_id:
        if room_metadata:
            agent_config_id = _extract_agent_config_id(room_metadata, "Room")
        else:
            logger.info("No job/room metadata found")

    if not interview_type_id and room_metadata:
        interview_type_id = _extract_interview_type_id(room_metadata, "Room")

    if not candidate_user_id and room_metadata:
        candidate_user_id = _extract_candidate_user_id(room_metadata, "Room")

    if not metadata_topic and room_metadata:
        metadata_topic = _extract_topic(room_metadata, "Room")

    if interview_type_id:
        logger.info("Resolved interviewTypeId: %s", interview_type_id)

    if candidate_user_id or metadata_topic:
        room_info = RoomInfo(
            room_name=room_info.room_name,
            kind=room_info.kind,
            user_id=candidate_user_id or room_info.user_id,
            topic=metadata_topic or room_info.topic,
        )

    if not agent_config_id:
        agent_config_id = _fallback_agent_config_id(room_info.kind)
        logger.info("Falling back to default agent config id: %s", agent_config_id)

    logger.info("Loading agent config: %s", agent_config_id)
    agent_config = await _fetch_agent_config(agent_config_id)
    if agent_config:
        logger.info(
            "Using agent config '%s' (llm=%s, stt=%s, tts=%s)",
            agent_config.get("name"),
            agent_config.get("llmModel"),
            agent_config.get("sttModel"),
            agent_config.get("ttsVoice"),
        )

        room_info = RoomInfo(
            room_name=room_info.room_name,
            kind=RoomKind.INTERVIEW,
            user_id=room_info.user_id,
            topic=room_info.topic,
        )
    else:
        logger.warning("Agent config %s not found; using hardcoded defaults", agent_config_id)

    session, agent = build_session(
        room_info,
        ctx.proc.userdata["vad"],
        agent_config,
        interview_type_id=interview_type_id,
        agent_role=agent_role,
    )

    # Set up metrics collection
    usage_collector = metrics.UsageCollector()

    @session.on("metrics_collected")
    def _on_metrics_collected(ev: MetricsCollectedEvent):
        metrics.log_metrics(ev.metrics)
        usage_collector.collect(ev.metrics)

    async def log_usage():
        summary = usage_collector.get_summary()
        logger.info("Session usage summary: %s", summary)

    ctx.add_shutdown_callback(log_usage)

    # ── Incomplete-session guard ──────────────────────────────────────────────
    # If the browser is closed mid-session or the agent crashes before
    # end_interview is called, record a minimal entry so the credit isn't
    # silently lost.
    async def _on_shutdown_check_incomplete():
        if not getattr(agent, "interview_ended", False):
            logger.warning(
                "Session ended without end_interview for user=%s topic=%s; recording incomplete.",
                room_info.user_id,
                room_info.topic,
            )
            try:
                async with httpx.AsyncClient() as client:
                    await client.post(
                        f"{BACKEND_URL}/api/webhooks/interview/incomplete",
                        json={
                            "userId": room_info.user_id,
                            "topic": room_info.topic,
                            "sessionId": getattr(agent, "session_id", None),
                            "reason": "agent_shutdown_before_end_interview",
                        },
                        headers={"X-Agent-Secret": AGENT_SECRET},
                        timeout=5.0,
                    )
            except Exception as exc:
                logger.error("Failed to record incomplete session: %s", exc)

    ctx.add_shutdown_callback(_on_shutdown_check_incomplete)

    # Set up data-track broadcast helper (used to push real-time state to frontend)
    broadcast_state = setup_data_tracks(session, room_info)

    # Start the session
    await session.start(
        agent=agent,
        room=ctx.room,
        room_input_options=RoomInputOptions(),
        room_output_options=RoomOutputOptions(transcription_enabled=True),
    )

    # Broadcast interview_started event to the frontend after the session is live
    await broadcast_state({
        "type": "interview_started",
        "userId": room_info.user_id,
        "topic": room_info.topic,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })

    logger.info("Agent session started successfully")


if __name__ == "__main__":
    setup_langfuse()
    
    cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
            prewarm_fnc=prewarm,
            agent_name="verihire-voice-worker",
        )
    )

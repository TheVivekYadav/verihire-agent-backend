import json
import logging
import os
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


def setup_langfuse():
    """Initializes OpenTelemetry export to Langfuse using LiveKit's built-in traces."""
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

    # ── Resolve agent config from room metadata ──────────────────────────────
    agent_config: dict | None = None
    raw_metadata = ctx.room.metadata
    if raw_metadata:
        try:
            metadata = json.loads(raw_metadata)
            agent_config_id = metadata.get("agentConfigId")
            if agent_config_id:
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
                    
                    # Override the parsed room metadata if an explicit config is specified
                    room_info = RoomInfo(
                        room_name=room_info.room_name,
                        kind=RoomKind.INTERVIEW,
                        user_id=room_info.user_id,
                        topic=agent_config.get("name", room_info.topic)
                    )
                else:
                    logger.warning(
                        "Agent config %s not found; using defaults", agent_config_id
                    )
            else:
                logger.info("Room metadata present but no agentConfigId found; using default agent config")
        except (json.JSONDecodeError, AttributeError) as exc:
            logger.warning("Could not parse room metadata: %s", exc)
    else:
        logger.info("No room metadata found; using default agent config")

    session, agent = build_session(room_info, ctx.proc.userdata["vad"], agent_config)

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

    # Start the session
    await session.start(
        agent=agent,
        room=ctx.room,
        room_input_options=RoomInputOptions(),
        room_output_options=RoomOutputOptions(transcription_enabled=True),
    )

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

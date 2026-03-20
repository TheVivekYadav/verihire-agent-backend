import logging
from dotenv import load_dotenv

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

from pipeline import build_session, fetch_agent_config, parse_room_name

logger = logging.getLogger("verihire-voice-agent")

# Load environment variables
load_dotenv(dotenv_path=".env.local")


def prewarm(proc: JobProcess):
    """Prewarm function to load models before agent starts."""
    proc.userdata["vad"] = silero.VAD.load()
    logger.info("VAD model prewarmed")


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

    # Fetch per-topic agent config from the backend (falls back to defaults on
    # failure so a backend outage never prevents the agent from joining).
    agent_config = await fetch_agent_config(room_info.topic)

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
    cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
            prewarm_fnc=prewarm,
            agent_name="verihire-voice-worker",
        )
    )

import logging
import os
from dotenv import load_dotenv

from livekit import api
from livekit.agents import (
    AgentSession,
    JobContext,
    JobProcess,
    RoomInputOptions,
    RoomOutputOptions,
    WorkerOptions,
    cli,
    metrics,
)
from livekit.agents.job import get_job_context
from livekit.agents.voice import MetricsCollectedEvent
from livekit.plugins import deepgram, openai, silero

from profile_agent import ProfileBuilderAgent, ProfileData
from interview_agent import InterviewAgent, InterviewData

logger = logging.getLogger("verihire-voice-agent")

# Load environment variables
load_dotenv(dotenv_path=".env.local")


def prewarm(proc: JobProcess):
    """Prewarm function to load models before agent starts"""
    proc.userdata["vad"] = silero.VAD.load()
    logger.info("VAD model prewarmed")


async def entrypoint(ctx: JobContext):
    """Main entry point for the voice agent"""
    
    # Connect to the LiveKit room
    await ctx.connect()
    room_name = ctx.room.name
    logger.info(f"Connected to room: {room_name}")
    logger.info(f"Dispatching agent for room: {room_name}")
    
    if "interview" in room_name:
        # Format: userId-interview-topic-timestamp
        parts = room_name.split("-interview-")
        user_id = parts[0]
        rest = parts[1] if len(parts) > 1 else "general"
        # rest might be "topic-timestamp"
        topic = rest.split("-")[0]
        
        logger.info(f"Starting Interview Agent for user: {user_id}, topic: {topic}")
        
        session = AgentSession[InterviewData](
            vad=ctx.proc.userdata["vad"],
            llm=openai.LLM(model="gpt-4o-mini"),
            stt=deepgram.STT(model="nova-3"),
            tts=openai.TTS(voice="alloy"), 
            userdata=InterviewData(topic=topic),
        )
        
        agent = InterviewAgent(user_id=user_id, topic=topic)
        
    else:
        # Default to Profile Builder
        # Format: userId-profile
        user_id = room_name.split("-")[0] if "-" in room_name else "unknown_user"
        logger.info(f"Starting Profile Builder Agent for user: {user_id}")
        
        session = AgentSession[ProfileData](
            vad=ctx.proc.userdata["vad"],
            llm=openai.LLM(model="gpt-4o-mini"),
            stt=deepgram.STT(model="nova-3"),
            tts=openai.TTS(voice="alloy"),
            userdata=ProfileData(),
        )
        
        agent = ProfileBuilderAgent(user_id=user_id)
    
    # Set up metrics collection
    usage_collector = metrics.UsageCollector()
    
    @session.on("metrics_collected")
    def _on_metrics_collected(ev: MetricsCollectedEvent):
        metrics.log_metrics(ev.metrics)
        usage_collector.collect(ev.metrics)
    
    async def log_usage():
        summary = usage_collector.get_summary()
        logger.info(f"Session usage summary: {summary}")
    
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
    # Run the agent worker
    cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
            prewarm_fnc=prewarm,
            agent_name="verihire-voice-worker", # Generic name
        )
    )

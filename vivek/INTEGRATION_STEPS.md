"""
Integration code to add to vivek/main.py for real-time data track streaming.

This shows exactly where and how to integrate the DataTrackBroadcaster into your
existing entrypoint function for maximum benefit with minimum changes.

Copy the relevant sections into your main.py at the indicated lines.
"""

# ============================================================================
# ADD TO main.py AFTER EXISTING IMPORTS (around line 20)
# ============================================================================

from data_tracks import DataTrackBroadcaster, calculate_response_confidence


# ============================================================================
# ADD THIS NEW FUNCTION BEFORE entrypoint() (around line 130)
# ============================================================================

def setup_data_track_emission(session, room_info):
    """
    Set up data track broadcasting for real-time interview monitoring.
    
    Returns:
        A DataTrackBroadcaster instance ready to emit events.
    """
    broadcaster = DataTrackBroadcaster(session)
    logger.info(f"Data track broadcasting initialized for room: {room_info.room_name}")
    return broadcaster


# ============================================================================
# MODIFY entrypoint() FUNCTION - REPLACE SECTION STARTING AT LINE 247
# ============================================================================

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

    # ════════════════════════════════════════════════════════════════════════════
    # NEW: Initialize data track broadcasting for real-time monitoring
    # ════════════════════════════════════════════════════════════════════════════
    broadcaster = setup_data_track_emission(session, room_info)
    
    # Notify frontend that interview is starting
    await broadcaster.emit_interview_started(
        user_id=room_info.user_id,
        topic=room_info.topic,
        interview_type=room_info.kind.value,
    )

    # Set up metrics collection
    usage_collector = metrics.UsageCollector()

    @session.on("metrics_collected")
    def _on_metrics_collected(ev: MetricsCollectedEvent):
        metrics.log_metrics(ev.metrics)
        usage_collector.collect(ev.metrics)
        
        # ════════════════════════════════════════════════════════════════════════
        # NEW: Emit metrics to frontend via data track
        # ════════════════════════════════════════════════════════════════════════
        try:
            import asyncio
            # Get the current event loop
            loop = asyncio.get_event_loop()
            # Schedule the coroutine without blocking
            loop.create_task(broadcaster.emit_metrics(
                response_latency_ms=ev.metrics.latency,  # Approximate
                words_per_minute=int(ev.metrics.ttf_tokens / (ev.metrics.duration / 60)) if ev.metrics.duration > 0 else 0,
                average_confidence=0.95,  # Would come from STT confidence
                total_exchanges=0,  # Would increment from agent state
            ))
        except Exception as e:
            logger.warning(f"Could not emit metrics to data track: {e}")

    async def log_usage():
        summary = usage_collector.get_summary()
        logger.info("Session usage summary: %s", summary)

    ctx.add_shutdown_callback(log_usage)

    # ── Incomplete-session guard ──────────────────────────────────────────────
    async def _on_shutdown_check_incomplete():
        if not getattr(agent, "interview_ended", False):
            logger.warning(
                "Session ended without end_interview for user=%s topic=%s; recording incomplete.",
                room_info.user_id,
                room_info.topic,
            )
            
            # ════════════════════════════════════════════════════════════════════
            # NEW: Notify frontend that interview ended incompletely
            # ════════════════════════════════════════════════════════════════════
            try:
                await broadcaster.emit_error(
                    "Interview ended without completion",
                    error_type="warning"
                )
            except Exception as e:
                logger.warning(f"Could not emit error to data track: {e}")
            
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

    # Start the session
    await session.start(
        agent=agent,
        room=ctx.room,
        room_input_options=RoomInputOptions(),
        room_output_options=RoomOutputOptions(transcription_enabled=True),
    )

    logger.info("Agent session started successfully")


# ============================================================================
# ADD THIS TO generic_agent.py IF YOU WANT TRANSCRIPT STREAMING
# ============================================================================

"""
In vivek/generic_agent.py, add this method to the GenericAgent class 
(around line 100, after __init__):

    async def on_transcript_chunk(self, text: str, is_final: bool, confidence: float = 0.95):
        '''Called by LLM/STT to emit transcript in real-time.'''
        if hasattr(self, '_broadcaster') and self._broadcaster:
            await self._broadcaster.emit_transcript_chunk(
                text=text,
                is_final=is_final,
                confidence=confidence,
                speaker="agent" if self._is_agent_speaking else "candidate",
            )

Then in pipeline.py's build_session function (around line 170), add:

    # Inject broadcaster into agent for transcript streaming
    agent._broadcaster = broadcaster
    agent._is_agent_speaking = False
    
    # Hook into LLM callbacks to track when agent is speaking
    original_on_speaking = agent.on_speaking if hasattr(agent, 'on_speaking') else None
    
    @session.on("agent_speaking")
    def _on_agent_speaking():
        agent._is_agent_speaking = True
        if original_on_speaking:
            original_on_speaking()
"""


# ============================================================================
# FRONTEND INTEGRATION (React/TypeScript)
# ============================================================================

"""
Add this to frontend/hooks/useRoom.ts or frontend/components/interview/session-view.tsx:

import { useEffect, useState } from 'react';
import { useRoom } from 'livekit-react';

interface InterviewEvent {
  type: string;
  data: Record<string, any>;
  timestamp: string;
}

export function useInterviewDataTrack() {
  const room = useRoom();
  const [events, setEvents] = useState<InterviewEvent[]>([]);
  const [latestMetrics, setLatestMetrics] = useState<any>(null);
  const [transcripts, setTranscripts] = useState<string[]>([]);
  const [confidenceScore, setConfidenceScore] = useState<number | null>(null);

  useEffect(() => {
    if (!room) return;

    const handleDataReceived = (event: any) => {
      try {
        const payload = JSON.parse(new TextDecoder().decode(event.payload));
        
        if (payload.type === 'metrics_update') {
          setLatestMetrics(payload.data);
        } else if (payload.type === 'transcript_chunk') {
          if (payload.data.is_final) {
            setTranscripts(prev => [...prev, payload.data.text]);
          }
        } else if (payload.type === 'confidence_score') {
          setConfidenceScore(payload.data.score);
        } else if (payload.type === 'interview_ended') {
          console.log('Interview ended:', payload.data);
        } else if (payload.type === 'error') {
          console.warn('Interview error:', payload.data);
        }
        
        setEvents(prev => [...prev, payload]);
      } catch (e) {
        console.error('Failed to parse data track event:', e);
      }
    };

    room.on('data-received', handleDataReceived);
    return () => room.off('data-received', handleDataReceived);
  }, [room]);

  return { events, latestMetrics, transcripts, confidenceScore };
}

// Usage in component:
export function InterviewMonitor() {
  const { latestMetrics, confidenceScore } = useInterviewDataTrack();

  return (
    <div className="interview-metrics">
      <div className="metric">
        <span>Latency: {latestMetrics?.response_latency_ms?.toFixed(0)}ms</span>
      </div>
      <div className="metric">
        <span>Confidence: {confidenceScore?.toFixed(0)}%</span>
      </div>
      <div className="metric">
        <span>WPM: {latestMetrics?.words_per_minute}</span>
      </div>
    </div>
  );
}
"""

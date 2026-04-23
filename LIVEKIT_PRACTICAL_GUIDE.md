#!/usr/bin/env python3
"""
Practical example showing exactly how to integrate DataTrackBroadcaster into your existing code.
This is a simplified reference - copy patterns into your actual files.
"""

# ============================================================================
# FILE: vivek/main.py - Changes needed
# ============================================================================

# ADD THIS IMPORT near the top (after other imports around line 20)
from data_tracks import DataTrackBroadcaster

# ---- THEN in entrypoint() function, around line 247 where session is created ----

async def entrypoint(ctx: JobContext):
    """Main entry point for the voice agent."""
    await ctx.connect()
    room_name = ctx.room.name
    logger.info("Connected to room: %s", room_name)
    
    # ... [all your existing code for parsing metadata, resolving config, etc.] ...
    
    # After this line where you call build_session:
    session, agent = build_session(
        room_info,
        ctx.proc.userdata["vad"],
        agent_config,
        interview_type_id=interview_type_id,
        agent_role=agent_role,
    )
    
    # ADD THESE LINES (new functionality):
    # ================================================================
    broadcaster = DataTrackBroadcaster(session)
    
    # Notify frontend that interview is starting
    await broadcaster.emit_interview_started(
        user_id=room_info.user_id,
        topic=room_info.topic,
        interview_type=room_info.kind.value,
    )
    logger.info("Interview started broadcast sent")
    # ================================================================
    
    # Now continue with existing metrics collection code:
    usage_collector = metrics.UsageCollector()

    @session.on("metrics_collected")
    def _on_metrics_collected(ev: MetricsCollectedEvent):
        metrics.log_metrics(ev.metrics)
        usage_collector.collect(ev.metrics)
        
        # ADD THESE LINES (emit metrics to frontend):
        # ================================================================
        try:
            import asyncio
            loop = asyncio.get_event_loop()
            loop.create_task(
                broadcaster.emit_metrics(
                    response_latency_ms=getattr(ev.metrics, 'latency', 250),
                    words_per_minute=int((getattr(ev.metrics, 'ttf_tokens', 0) or 1) * 60 / max(1, getattr(ev.metrics, 'duration', 1))),
                    average_confidence=0.95,
                    total_exchanges=0,
                )
            )
        except Exception as e:
            logger.debug(f"Could not emit metrics: {e}")
        # ================================================================

    async def log_usage():
        summary = usage_collector.get_summary()
        logger.info("Session usage summary: %s", summary)

    ctx.add_shutdown_callback(log_usage)

    # ... [rest of existing code] ...


# ============================================================================
# FILE: vivek/generic_agent.py - OPTIONAL Enhancement
# ============================================================================

# If you want to emit transcript chunks in real-time:
# Add this method to the GenericAgent class (around line 100):

class GenericAgent(Agent):
    """Configuration-driven voice agent with dynamic tools and context loading."""

    def __init__(self, ...):
        # ... existing init code ...
        
        # Store reference to broadcaster (set by pipeline.py)
        self._broadcaster = None
        self._is_agent_speaking = False

    async def emit_transcript_chunk_if_enabled(
        self,
        text: str,
        is_final: bool,
        confidence: float = 0.95,
        speaker: str = "candidate"
    ):
        """Emit transcript to frontend if broadcaster is available."""
        if self._broadcaster:
            try:
                await self._broadcaster.emit_transcript_chunk(
                    text=text,
                    is_final=is_final,
                    confidence=confidence,
                    speaker=speaker,
                )
            except Exception as e:
                logger.warning(f"Failed to emit transcript: {e}")


# ============================================================================
# FILE: vivek/pipeline.py - Connect broadcaster to agent
# ============================================================================

# In the build_session function (around line 170), after creating the agent:

def build_session(
    room_info: RoomInfo,
    vad: Any,
    agent_config: Optional[dict] = None,
    interview_type_id: Optional[str] = None,
    agent_role: str = "primary",
    broadcaster = None,  # ADD THIS PARAMETER
) -> Tuple[AgentSession, object]:
    """Build the (session, agent) pair for the given room."""
    
    # ... existing code to create agent ...
    
    agent = GenericAgent(
        user_id=room_info.user_id,
        # ... other params ...
    )
    
    # ADD THIS (inject broadcaster into agent):
    if broadcaster:
        agent._broadcaster = broadcaster
    
    # ... rest of existing code ...


# ============================================================================
# FILE: frontend/hooks/useInterviewDataTrack.ts - React Hook (NEW FILE)
# ============================================================================

"""
Create this file: frontend/hooks/useInterviewDataTrack.ts
"""

import { useEffect, useState } from 'react';
import { RoomEvent } from 'livekit-client';

export interface InterviewMetrics {
  response_latency_ms: number;
  words_per_minute: number;
  average_confidence: number;
  total_exchanges: number;
}

export interface ConfidenceData {
  score: number;
  feedback: string;
}

export function useInterviewDataTrack(room: any) {
  const [metrics, setMetrics] = useState<InterviewMetrics | null>(null);
  const [confidence, setConfidence] = useState<ConfidenceData | null>(null);
  const [transcriptChunks, setTranscriptChunks] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!room) return;

    const handleDataReceived = (event: any) => {
      try {
        // Decode the data track payload
        const decoder = new TextDecoder();
        const text = decoder.decode(event.payload);
        const payload = JSON.parse(text);

        if (payload.type === 'metrics_update') {
          setMetrics(payload.data);
        } else if (payload.type === 'confidence_score') {
          setConfidence(payload.data);
        } else if (payload.type === 'transcript_chunk') {
          if (payload.data.is_final) {
            setTranscriptChunks(prev => [...prev, payload.data.text]);
          }
        } else if (payload.type === 'error') {
          setError(payload.data.message);
        } else if (payload.type === 'interview_ended') {
          console.log('Interview ended:', payload.data);
        }
      } catch (err) {
        console.warn('Failed to parse data track event:', err);
      }
    };

    room.on('data-received', handleDataReceived);
    return () => {
      room.off('data-received', handleDataReceived);
    };
  }, [room]);

  return { metrics, confidence, transcriptChunks, error };
}


# ============================================================================
# FILE: frontend/components/interview/metrics-display.tsx - Component (NEW FILE)
# ============================================================================

"""
Create this file: frontend/components/interview/metrics-display.tsx
Shows live metrics during interview
"""

export interface MetricsDisplayProps {
  latency?: number;
  confidence?: number;
  wpm?: number;
}

export function MetricsDisplay({ latency, confidence, wpm }: MetricsDisplayProps) {
  return (
    <div className="fixed bottom-4 right-4 bg-black/80 text-white rounded-lg p-4 space-y-2 text-sm font-mono">
      <div className="flex justify-between gap-4">
        <span>Latency:</span>
        <span className={latency && latency < 300 ? 'text-green-400' : 'text-yellow-400'}>
          {latency?.toFixed(0)}ms
        </span>
      </div>
      
      <div className="flex justify-between gap-4">
        <span>Confidence:</span>
        <span className={confidence && confidence > 80 ? 'text-green-400' : 'text-orange-400'}>
          {confidence?.toFixed(0)}%
        </span>
      </div>
      
      <div className="flex justify-between gap-4">
        <span>WPM:</span>
        <span className="text-blue-400">{wpm || 0}</span>
      </div>
    </div>
  );
}


# ============================================================================
# USAGE EXAMPLE in your interview component
# ============================================================================

"""
In frontend/components/app/session-view.tsx or wherever you render the interview:
"""

import { useInterviewDataTrack } from '@/hooks/useInterviewDataTrack';
import { MetricsDisplay } from './metrics-display';

export function InterviewSessionView() {
  const room = useRoom();
  const { metrics, confidence } = useInterviewDataTrack(room);

  return (
    <div className="interview-container">
      {/* Your existing interview UI */}
      
      {/* Add metrics display overlay */}
      <MetricsDisplay
        latency={metrics?.response_latency_ms}
        confidence={confidence?.score}
        wpm={metrics?.words_per_minute}
      />
    </div>
  );
}


# ============================================================================
# Testing: Verify everything works
# ============================================================================

"""
1. Start the full stack:
   - Terminal 1: cd core && npm run dev
   - Terminal 2: cd frontend && pnpm dev
   - Terminal 3: cd vivek && python main.py dev

2. In browser (http://localhost:3000):
   - Create/join interview
   - Open Developer Console (F12)
   - Look for console.log output showing data track events
   - Check metrics display in bottom-right corner

3. Verify in Agent Console:
   - Visit http://localhost:7880/dashboard
   - Find your room
   - See real-time metrics displayed
   - Confirm latency is < 400ms

4. Run specific test:
   cd vivek && python -m pytest tests/test_interview_agent.py -v -s
"""


# ============================================================================
# Minimal changes summary (tl;dr)
# ============================================================================

"""
KEY CHANGES NEEDED:

1. vivek/main.py
   - Add: from data_tracks import DataTrackBroadcaster
   - Add: broadcaster = DataTrackBroadcaster(session)
   - Add: await broadcaster.emit_interview_started(...)
   - In metrics callback: loop.create_task(broadcaster.emit_metrics(...))

2. vivek/data_tracks.py
   - Copy the file we created (already done!)

3. frontend/hooks/useInterviewDataTrack.ts
   - Create this new file (code provided above)
   - Hook into room.on('data-received', ...)

4. frontend/components/interview/metrics-display.tsx
   - Create this new component (code provided above)
   - Shows latency, confidence, WPM

5. Add to your interview component:
   - Import the hook and component
   - Pass room to useInterviewDataTrack
   - Render <MetricsDisplay /> with data from hook

THAT'S IT! Total ~50 lines of actual code changes across 4 files.
"""

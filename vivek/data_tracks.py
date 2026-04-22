"""
Real-time data track streaming for VeriHire interview monitoring.

Enables frontend to receive live interview state, transcripts, confidence scores,
and metrics via WebRTC data tracks with E2E encryption.

Usage:
    from data_tracks import DataTrackBroadcaster
    
    broadcaster = DataTrackBroadcaster(session)
    await broadcaster.emit_interview_started(user_id, topic)
    await broadcaster.emit_transcript_chunk(text, confidence)
    await broadcaster.emit_confidence_score(score, feedback)
"""

import json
import logging
from datetime import datetime, timezone
from typing import Any, Callable, Optional
from dataclasses import dataclass, asdict

from livekit.agents import AgentSession

logger = logging.getLogger("data-tracks")


@dataclass
class TranscriptChunk:
    """A portion of the interview transcript."""
    text: str
    is_final: bool
    confidence: float
    timestamp: str


@dataclass
class ConfidenceScore:
    """Confidence/quality score for a candidate response."""
    score: float  # 0-100
    feedback: str
    timestamp: str


@dataclass
class InterviewMetrics:
    """Aggregated interview metrics."""
    response_latency_ms: float
    words_per_minute: int
    average_confidence: float
    total_exchanges: int
    timestamp: str


class DataTrackBroadcaster:
    """Broadcasts interview events to frontend via WebRTC data tracks."""

    def __init__(self, session: AgentSession):
        """Initialize the broadcaster with a LiveKit agent session."""
        self.session = session
        self._event_queue: list[dict] = []

    async def emit_event(self, event_type: str, data: dict) -> None:
        """
        Emit a typed event to the data track.
        
        Args:
            event_type: Type of event (e.g., 'interview_started', 'transcript_chunk')
            data: Event payload
        """
        try:
            payload = {
                "type": event_type,
                "data": data,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
            
            # E2E encryption is handled automatically by LiveKit SDK
            json_bytes = json.dumps(payload).encode("utf-8")
            await self.session.send_data(
                json_bytes,
                kind="verihire-event",  # Custom data track kind
            )
            
            logger.debug(f"Emitted {event_type}: {json.dumps(data)}")
        except Exception as exc:
            logger.error(f"Failed to emit {event_type}: {exc}")

    async def emit_interview_started(
        self,
        user_id: str,
        topic: str,
        interview_type: str = "standard",
    ) -> None:
        """Notify frontend that interview has started."""
        await self.emit_event(
            "interview_started",
            {
                "userId": user_id,
                "topic": topic,
                "interviewType": interview_type,
                "startTime": datetime.now(timezone.utc).isoformat(),
            },
        )

    async def emit_transcript_chunk(
        self,
        text: str,
        is_final: bool,
        confidence: float = 0.95,
        speaker: str = "candidate",
    ) -> None:
        """
        Stream transcript update to frontend in real-time.
        
        Args:
            text: Speech transcript text
            is_final: Whether this is the final transcription
            confidence: Confidence score (0-1)
            speaker: Who said this ('candidate' or 'agent')
        """
        chunk = TranscriptChunk(
            text=text,
            is_final=is_final,
            confidence=min(1.0, max(0.0, confidence)),  # Clamp 0-1
            timestamp=datetime.now(timezone.utc).isoformat(),
        )
        
        await self.emit_event(
            "transcript_chunk",
            {
                **asdict(chunk),
                "speaker": speaker,
            },
        )

    async def emit_confidence_score(
        self,
        score: float,
        feedback: str,
        question: Optional[str] = None,
    ) -> None:
        """
        Emit confidence/quality score for candidate's response.
        
        Args:
            score: Score 0-100
            feedback: Human-readable feedback
            question: The question that was asked (for context)
        """
        conf_score = ConfidenceScore(
            score=min(100, max(0, score)),  # Clamp 0-100
            feedback=feedback,
            timestamp=datetime.now(timezone.utc).isoformat(),
        )
        
        await self.emit_event(
            "confidence_score",
            {
                **asdict(conf_score),
                **({"question": question} if question else {}),
            },
        )

    async def emit_metrics(
        self,
        response_latency_ms: float,
        words_per_minute: int,
        average_confidence: float,
        total_exchanges: int,
    ) -> None:
        """Emit aggregated interview metrics."""
        metrics = InterviewMetrics(
            response_latency_ms=response_latency_ms,
            words_per_minute=words_per_minute,
            average_confidence=min(100, max(0, average_confidence)),
            total_exchanges=total_exchanges,
            timestamp=datetime.now(timezone.utc).isoformat(),
        )
        
        await self.emit_event("metrics_update", asdict(metrics))

    async def emit_tool_call(
        self,
        tool_name: str,
        tool_input: dict,
        tool_output: Optional[str] = None,
    ) -> None:
        """Emit when agent calls a tool (for debugging/transparency)."""
        await self.emit_event(
            "tool_call",
            {
                "toolName": tool_name,
                "input": tool_input,
                "output": tool_output,
                "status": "completed" if tool_output else "pending",
            },
        )

    async def emit_interview_ended(
        self,
        score: float,
        summary: str,
        reasons: Optional[list[str]] = None,
    ) -> None:
        """Emit when interview ends with final scoring."""
        await self.emit_event(
            "interview_ended",
            {
                "finalScore": score,
                "summary": summary,
                "endTime": datetime.now(timezone.utc).isoformat(),
                "endReasons": reasons or [],
            },
        )

    async def emit_error(self, error_message: str, error_type: str = "warning") -> None:
        """Emit an error/warning event."""
        await self.emit_event(
            "error",
            {
                "message": error_message,
                "errorType": error_type,  # "warning" or "error"
            },
        )


# Utility function for calculating confidence from transcript metadata
def calculate_response_confidence(
    transcript_confidence: float,
    response_length_words: int,
    expected_length_range: tuple[int, int] = (20, 200),
) -> tuple[float, str]:
    """
    Calculate overall response confidence score.
    
    Returns:
        (score: 0-100, feedback: string)
    """
    base_score = transcript_confidence * 100
    
    # Adjust for response length
    min_words, max_words = expected_length_range
    if response_length_words < min_words:
        length_penalty = 20 * (1 - response_length_words / min_words)
        feedback = "Response was too brief. Provide more detail."
    elif response_length_words > max_words:
        length_penalty = 10 * ((response_length_words - max_words) / max_words)
        feedback = "Response was too long. Be concise."
    else:
        length_penalty = 0
        feedback = "Response length is good."
    
    final_score = max(0, base_score - length_penalty)
    return final_score, feedback

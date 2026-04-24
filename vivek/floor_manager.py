"""FloorManager — controls speaking turns in a panel interview room.

Responsibilities:
  - Maintains a queue of floor requests
  - Grants / revokes the floor and publishes data-channel events
  - 5-second silence detection: if no one speaks for 5s, AI agent
    takes the floor with a natural "I have a few questions — may I?"

Data-channel event protocol (JSON over LiveKit reliable data):
  floor_request      { type, from, from_name }
  floor_grant        { type, to, to_name, by }
  floor_cede         { type, from }
  floor_revoke       { type, target, by }
  ai_turn_request    { type, from, reason }
  panelist_utterance { type, from, from_name, role, text }
  panel_roster_update { type, panelists: [...] }
"""
from __future__ import annotations

import asyncio
import json
import logging
from typing import Any, Callable, Awaitable, Optional

logger = logging.getLogger("verihire.floor")

# seconds of silence before AI politely requests the floor
SILENCE_TAKEOVER_SECS: float = 5.0

RoomPublisher = Callable[[Any, dict], Awaitable[None]]


async def _publish(room: Any, payload: dict, publisher: RoomPublisher) -> None:
    """Best-effort JSON publish over LiveKit data channel."""
    try:
        local = getattr(room, "local_participant", None)
        if local is None:
            return
        data = json.dumps(payload).encode()
        await local.publish_data(data, reliable=True)
    except Exception as exc:
        logger.debug("FloorManager publish error: %s", exc)


class FloorManager:
    """Turn-control for panel interview rooms.

    Works independently of Mem0 / external services — purely in-memory
    with LiveKit data-channel signalling.
    """

    def __init__(
        self,
        room: Any,
        agent_identity: str,
        agent_name: str = "AI Interviewer",
        publisher: Optional[RoomPublisher] = None,
        on_ai_should_speak: Optional[Callable[[], Awaitable[None]]] = None,
    ) -> None:
        self.room = room
        self.agent_identity = agent_identity
        self.agent_name = agent_name
        self._publish = publisher or _publish
        self.on_ai_should_speak = on_ai_should_speak

        self.holder: Optional[str] = None        # identity holding floor
        self.queue: list[tuple[str, str]] = []  # (identity, name) ordered
        self._silence_task: Optional[asyncio.Task] = None
        self._lock = asyncio.Lock()

    # ── Public API ─────────────────────────────────────────────────────────

    async def participant_spoke(self, identity: str) -> None:
        """Call whenever any participant produces audio — resets silence timer."""
        self._cancel_silence_timer()
        if identity != self.agent_identity:
            # Someone else is speaking — start silence countdown
            self._start_silence_timer()

    async def request_floor(self, identity: str, name: str) -> None:
        """Panelist / AI requests the floor."""
        async with self._lock:
            if (identity, name) not in self.queue:
                self.queue.append((identity, name))
        await self._publish(self.room, {
            "type": "floor_request",
            "from": identity,
            "from_name": name,
        }, self._publish)
        logger.info("Floor request from %s", name)
        # If no one holds the floor, grant immediately
        if self.holder is None:
            await self.grant_floor(identity, name, by="auto")

    async def grant_floor(self, identity: str, name: str, by: str = "admin") -> None:
        """Grant the floor to a participant."""
        async with self._lock:
            self.holder = identity
            self.queue = [(i, n) for i, n in self.queue if i != identity]
        await self._publish(self.room, {
            "type": "floor_grant",
            "to": identity,
            "to_name": name,
            "by": by,
        }, self._publish)
        logger.info("Floor granted to %s by %s", name, by)
        self._cancel_silence_timer()

    async def cede_floor(self, from_identity: str) -> None:
        """Current floor holder voluntarily gives up the floor."""
        async with self._lock:
            if self.holder == from_identity:
                self.holder = None
        await self._publish(self.room, {
            "type": "floor_cede",
            "from": from_identity,
        }, self._publish)
        logger.info("Floor ceded by %s", from_identity)
        await self._advance_queue()

    async def revoke_floor(self, target: str, by: str = "admin") -> None:
        """Admin forcibly takes floor from target."""
        async with self._lock:
            if self.holder == target:
                self.holder = None
            self.queue = [(i, n) for i, n in self.queue if i != target]
        await self._publish(self.room, {
            "type": "floor_revoke",
            "target": target,
            "by": by,
        }, self._publish)
        logger.info("Floor revoked from %s by %s", target, by)
        await self._advance_queue()

    async def on_participant_left(self, identity: str) -> None:
        """Clean up queue/holder when someone leaves."""
        async with self._lock:
            self.queue = [(i, n) for i, n in self.queue if i != identity]
            if self.holder == identity:
                self.holder = None
        await self._advance_queue()

    # ── Internal ───────────────────────────────────────────────────────────

    async def _advance_queue(self) -> None:
        """Grant floor to next in queue, or signal AI to speak."""
        async with self._lock:
            if self.holder is not None:
                return
            if self.queue:
                next_identity, next_name = self.queue.pop(0)
                self.holder = next_identity
            else:
                next_identity, next_name = None, None

        if next_identity:
            await self._publish(self.room, {
                "type": "floor_grant",
                "to": next_identity,
                "to_name": next_name,
                "by": "queue",
            }, self._publish)
            logger.info("Queue advanced: floor to %s", next_name)
        else:
            # Empty queue — start silence timer so AI can take stage
            self._start_silence_timer()

    def _start_silence_timer(self) -> None:
        self._cancel_silence_timer()
        self._silence_task = asyncio.create_task(self._silence_timeout())

    def _cancel_silence_timer(self) -> None:
        if self._silence_task and not self._silence_task.done():
            self._silence_task.cancel()
        self._silence_task = None

    async def _silence_timeout(self) -> None:
        try:
            await asyncio.sleep(SILENCE_TAKEOVER_SECS)
            logger.info("5s silence detected — AI requesting floor")
            # Signal agent to take the stage
            if self.on_ai_should_speak:
                await self.on_ai_should_speak()
            await self._publish(self.room, {
                "type": "ai_turn_request",
                "from": self.agent_identity,
                "reason": "silence_timeout",
            }, self._publish)
        except asyncio.CancelledError:
            pass

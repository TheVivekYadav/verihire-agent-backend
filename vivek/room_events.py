import json
import logging
from typing import Any, Awaitable, Callable, Dict, Optional


logger = logging.getLogger("generic-agent.room-events")

RoomEventPublisher = Callable[[Any, Dict[str, Any]], Awaitable[None]]


async def publish_room_event(room: Any, payload: Dict[str, Any]) -> None:
    """Publish a JSON event over the LiveKit data channel, best-effort."""
    try:
        local = getattr(room, "local_participant", None)
        if local is None:
            return
        data = json.dumps(payload).encode()
        await local.publish_data(data, reliable=True)
    except Exception as exc:
        logger.debug("Could not publish room data event: %s", exc)


def setup_floor_listener(
    agent: Any,
    event_publisher: Optional[RoomEventPublisher] = None,
) -> None:
    """Register a LiveKit DataReceived handler for the floor-cede protocol."""
    room = getattr(agent.session, "room", None)
    if room is None:
        return

    publish = event_publisher or publish_room_event

    try:
        from livekit.rtc import RoomEvent  # type: ignore[import]

        my_identity = getattr(getattr(room, "local_participant", None), "identity", None)

        async def _on_data_received(data: bytes, *_args, **_kwargs):
            try:
                msg = json.loads(data.decode())
            except Exception:
                return

            if msg.get("type") == "floor_cede" and msg.get("to") == my_identity:
                logger.info("Floor ceded to %s - generating reply", my_identity)
                room_obj = getattr(agent.session, "room", None)
                if room_obj:
                    await publish(room_obj, {"type": "floor_taken", "by": my_identity})
                await agent.session.generate_reply()

        room.on(RoomEvent.DataReceived, _on_data_received)
        logger.info("Floor listener registered for identity=%s", my_identity)
    except Exception as exc:
        logger.debug("Could not register floor listener: %s", exc)

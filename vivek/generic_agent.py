import asyncio
import json
import logging
import os
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

import httpx
from livekit.agents import Agent
from livekit.agents.llm import function_tool

try:
    from memory_service import memory_service as _memory_service  # type: ignore[import]
except Exception:  # memory_service deps may not be installed in all envs
    _memory_service = None

logger = logging.getLogger("generic-agent")

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")

# ---------------------------------------------------------------------------
# Parameters injected automatically by the Python wrapper – never pass to LLM
# ---------------------------------------------------------------------------
_INJECTED_PARAMS = frozenset({"userId", "sessionId", "topic", "interviewTypeId"})

# ---------------------------------------------------------------------------
# LiveKit data-channel helpers
# ---------------------------------------------------------------------------

async def _publish_room_event(room, payload: dict) -> None:
    """Publish a JSON event over the LiveKit data channel (best-effort)."""
    try:
        local = getattr(room, "local_participant", None)
        if local is None:
            return
        data = json.dumps(payload).encode()
        await local.publish_data(data, reliable=True)
    except Exception as exc:
        logger.debug("Could not publish room data event: %s", exc)


# ---------------------------------------------------------------------------
# Backend event logger
# ---------------------------------------------------------------------------

async def _log_agent_event(
    user_id: str,
    session_id: str,
    event: str,
    details: Optional[Dict[str, Any]] = None,
):
    agent_secret = os.getenv("AGENT_SECRET")
    headers = {
        "Content-Type": "application/json",
        "X-Agent-Secret": agent_secret or "",
    }
    payload = {
        "userId": user_id,
        "sessionId": session_id,
        "event": event,
        "details": details or {},
    }
    try:
        async with httpx.AsyncClient() as client:
            await client.post(
                f"{BACKEND_URL.rstrip('/')}/api/webhooks/agent/event",
                json=payload,
                headers=headers,
                timeout=5.0,
            )
    except Exception as exc:
        logger.debug("Could not persist agent event '%s': %s", event, exc)


# ---------------------------------------------------------------------------
# End-interview tool detection
# ---------------------------------------------------------------------------

_END_INTERVIEW_WEBHOOK_SUFFIX = "/api/webhooks/interview/end"
_END_INTERVIEW_TOOL_NAMES = frozenset({"endInterview", "end_interview", "end-interview"})


def _is_end_interview_tool(tool_cfg: Dict[str, Any]) -> bool:
    """Return True if *tool_cfg* represents the 'end interview' action.

    Matches both the canonical built-in tool name (``endInterview``) and any
    tool whose webhook URL calls the interview-end endpoint, so that custom
    agents whose admins chose a different function name (e.g. ``end_interview``)
    still trigger the correct interview-ended state and frontend redirect.
    """
    name = tool_cfg.get("name", "")
    webhook = tool_cfg.get("webhookUrl", "")
    return name in _END_INTERVIEW_TOOL_NAMES or webhook.endswith(_END_INTERVIEW_WEBHOOK_SUFFIX)


# ---------------------------------------------------------------------------
# Dynamic tool builder
# ---------------------------------------------------------------------------

def _build_dynamic_tools(
    tools_config: List[Dict[str, Any]],
    user_id: str,
    session_id: str,
    topic: str,
    interview_type_id: Optional[str] = None,
    agent_state: Optional[Dict[str, Any]] = None,
    session_ref: Optional[list] = None,
) -> list:
    """Dynamically builds a list of RawFunctionTool objects from the backend config.

    ``agent_state`` is a mutable dict shared with the owning ``GenericAgent``
    so that tool callbacks can update ``agent_state['interview_ended']``.
    ``session_ref`` is a one-element list holding the ``AgentSession`` so that
    data-channel messages can be sent from inside closures.
    """
    if agent_state is None:
        agent_state = {}
    if session_ref is None:
        session_ref = [None]

    tools = []

    for tool_cfg in tools_config:
        fn_name = tool_cfg.get("name")
        desc = tool_cfg.get("description", "")
        webhook = tool_cfg.get("webhookUrl")
        raw_params = tool_cfg.get("parameters", {})

        if not fn_name or not webhook:
            logger.warning("Skipping invalid tool config (missing name or webhookUrl): %s", tool_cfg)
            continue

        # Validate parameters.properties
        props = raw_params.get("properties") if isinstance(raw_params, dict) else None
        if props is not None and not isinstance(props, dict):
            logger.warning(
                "Tool '%s' has invalid parameters.properties (expected dict, got %s); "
                "replacing with empty schema.",
                fn_name,
                type(props).__name__,
            )
            raw_params = {"type": "object", "properties": {}}

        # Strip injected params from the schema presented to the LLM
        props_for_llm = {
            k: v
            for k, v in (raw_params.get("properties", {}) if isinstance(raw_params, dict) else {}).items()
            if k not in _INJECTED_PARAMS
        }
        required_for_llm = [
            r for r in (raw_params.get("required", []) if isinstance(raw_params, dict) else [])
            if r not in _INJECTED_PARAMS
        ]

        raw_schema: Dict[str, Any] = {
            "name": fn_name,
            "description": desc,
            "parameters": {
                "type": "object",
                "properties": props_for_llm,
            },
        }
        if required_for_llm:
            raw_schema["parameters"]["required"] = required_for_llm

        def make_tool_func(
            webhook_url: str,
            function_name: str,
            _interview_type_id: Optional[str] = interview_type_id,
            _ends_interview: bool = _is_end_interview_tool(tool_cfg),
        ):
            async def _webhook_tool_impl(raw_arguments: dict):
                try:
                    room = session_ref[0].room if session_ref[0] else None
                except Exception:
                    room = None

                logger.info("Calling dynamic tool: %s", function_name)

                # Notify frontend that a tool call is starting
                if room:
                    await _publish_room_event(room, {"type": "tool_start", "tool": function_name})

                await _log_agent_event(
                    user_id,
                    session_id,
                    "agent_tool_invoke",
                    {"tool": function_name, "topic": topic},
                )

                payload = {
                    "userId": user_id,
                    "sessionId": session_id,
                    "topic": topic,
                    **raw_arguments,
                }
                if _interview_type_id and "interviewTypeId" not in payload:
                    payload["interviewTypeId"] = _interview_type_id

                # Pass session start time so the backend can record it accurately
                if _ends_interview and agent_state.get("session_start_time"):
                    payload["started_at"] = agent_state["session_start_time"].isoformat()

                agent_secret = os.getenv("AGENT_SECRET")
                headers = {
                    "Content-Type": "application/json",
                    "X-Agent-Secret": agent_secret or "",
                }

                last_exc: Optional[Exception] = None
                for attempt in range(2):
                    try:
                        async with httpx.AsyncClient() as client:
                            rsp = await client.post(
                                webhook_url,
                                json=payload,
                                headers=headers,
                                timeout=15.0,
                            )

                        if rsp.status_code == 200:
                            data = rsp.json()
                            await _log_agent_event(
                                user_id,
                                session_id,
                                "agent_tool_success",
                                {"tool": function_name, "statusCode": rsp.status_code},
                            )
                            if room:
                                await _publish_room_event(
                                    room,
                                    {"type": "tool_success", "tool": function_name},
                                )

                            # Mark interview as ended so the shutdown guard is skipped.
                            # Detected by tool name OR by the webhook URL so that custom
                            # agents using a non-standard function name still work.
                            if _ends_interview:
                                agent_state["interview_ended"] = True
                                if room:
                                    await _publish_room_event(
                                        room, {"type": "interview_ended"}
                                    )

                            return data.get("message", "Success")

                        # Non-200: log and maybe retry
                        reason = f"HTTP {rsp.status_code}: {rsp.text[:300]}"
                        logger.warning("Tool '%s' returned %s: %s", function_name, rsp.status_code, rsp.text[:300])
                        await _log_agent_event(
                            user_id,
                            session_id,
                            "agent_tool_error",
                            {
                                "tool": function_name,
                                "statusCode": rsp.status_code,
                                "response": rsp.text[:300],
                            },
                        )
                        if room:
                            await _publish_room_event(
                                room,
                                {"type": "tool_error", "tool": function_name, "reason": reason},
                            )
                        return f"Error: {rsp.status_code} {rsp.text[:200]}"

                    except Exception as exc:
                        last_exc = exc
                        if attempt == 0:
                            # Only retry once (attempt 0 → retry; attempt 1 → give up)
                            logger.warning(
                                "Tool '%s' attempt %d failed: %s — retrying once",
                                function_name,
                                attempt + 1,
                                exc,
                            )
                            await asyncio.sleep(0.5)

                # Both attempts exhausted
                reason = str(last_exc)
                logger.warning("Tool '%s' failed after retries: %s", function_name, reason)
                await _log_agent_event(
                    user_id,
                    session_id,
                    "agent_tool_exception",
                    {"tool": function_name, "error": reason},
                )
                if room:
                    await _publish_room_event(
                        room,
                        {"type": "tool_error", "tool": function_name, "reason": reason},
                    )
                return f"Error calling webhook: {reason}"

            return _webhook_tool_impl

        tool = function_tool(
            f=make_tool_func(webhook, fn_name),
            raw_schema=raw_schema,
        )
        tools.append(tool)

    return tools


# ---------------------------------------------------------------------------
# GenericAgent
# ---------------------------------------------------------------------------

class GenericAgent(Agent):
    """A generic, configuration-driven voice agent.

    Its instructions and tools are entirely dictated by the backend
    configuration.  On session start it automatically retrieves relevant
    knowledge-base entries (RAG) and injects them into the system prompt so
    the agent can give context-aware, topic-grounded answers during interviews.

    Multi-agent turn-taking
    -----------------------
    When ``agent_role == "secondary"`` the agent does NOT call
    ``generate_reply()`` on enter.  It instead waits for a
    ``{"type": "floor_cede", "to": "<identity>"}`` data-channel message
    from the primary agent before speaking.  When it receives that message
    it calls ``generate_reply()`` and broadcasts
    ``{"type": "floor_taken", "by": "<identity>"}``.
    """

    def __init__(
        self,
        user_id: str,
        session_id: str,
        topic: str,
        base_instructions: str,
        tools_config: List[Dict[str, Any]] = None,
        on_enter_webhook: Optional[str] = None,
        interview_type_id: Optional[str] = None,
        agent_role: str = "primary",
        **kwargs,
    ) -> None:

        if not os.getenv("AGENT_SECRET"):
            logger.warning("GenericAgent: AGENT_SECRET is not set in the environment variables!")

        # Shared mutable state between the agent and its tool closures
        self._agent_state: Dict[str, Any] = {
            "interview_ended": False,
            "session_start_time": None,
        }

        # Holds the AgentSession once set; closures reference this list so
        # they can access the room for data-channel publishing.
        self._session_ref: list = [None]

        # Build dynamic tools
        tools_list = _build_dynamic_tools(
            tools_config or [],
            user_id=user_id,
            session_id=session_id,
            topic=topic,
            interview_type_id=interview_type_id,
            agent_state=self._agent_state,
            session_ref=self._session_ref,
        )

        # Append tool usage guidance to instructions for interview agents.
        # Detected by tool name OR by webhook URL so that custom agents whose
        # admins chose a non-standard function name still get the guidance.
        effective_instructions = base_instructions or "You are a helpful assistant."
        end_interview_tool = next(
            (t for t in (tools_config or []) if _is_end_interview_tool(t)), None
        )
        if end_interview_tool:
            tool_fn_name = end_interview_tool.get("name", "endInterview")
            effective_instructions += (
                "\n\n## Tool Usage Instructions\n"
                f"- You MUST call the `{tool_fn_name}` tool when: the candidate asks to be scored, "
                "says 'end the interview', 'score me', or you have finished all planned questions.\n"
                "- Provide `score` (0-100), `summary` (written feedback), and `questions_asked` "
                "(list of every question with `question`, `answer`, `rating` 1-10, `feedback`).\n"
                "- Do NOT ask the candidate to wait — call the tool immediately.\n"
            )

        super().__init__(
            instructions=effective_instructions,
            tools=tools_list,
            **kwargs,
        )

        self.user_id = user_id
        self.session_id = session_id
        self.topic = topic
        self.on_enter_webhook = on_enter_webhook
        self.interview_type_id = interview_type_id or topic
        self.agent_role = agent_role

        logger.info(
            "GenericAgent initialized for user=%s topic=%s interviewTypeId=%s role=%s",
            user_id,
            topic,
            interview_type_id,
            agent_role,
        )

    # ── Public flag used by the shutdown callback in main.py ─────────────
    @property
    def interview_ended(self) -> bool:
        return bool(self._agent_state.get("interview_ended", False))

    # ── RAG context fetch ─────────────────────────────────────────────────

    async def _fetch_rag_context(self) -> str:
        """Fetch relevant knowledge-base entries for the current topic (RAG)."""
        agent_secret = os.getenv("AGENT_SECRET")
        if not agent_secret:
            logger.warning("RAG: AGENT_SECRET not set – skipping knowledge-base lookup")
            return ""

        backend_url = BACKEND_URL.rstrip("/")
        headers = {
            "Content-Type": "application/json",
            "X-Agent-Secret": agent_secret,
        }
        payload = {
            "userId": self.user_id,
            "sessionId": self.session_id,
            "interviewTypeId": self.interview_type_id,
            "query": f"Key concepts, questions, and knowledge for {self.topic} interview",
        }

        try:
            async with httpx.AsyncClient() as client:
                rsp = await client.post(
                    f"{backend_url}/api/webhooks/knowledge-search",
                    json=payload,
                    headers=headers,
                    timeout=8.0,
                )

            if rsp.status_code == 200:
                context = rsp.json().get("context", "").strip()
                if context:
                    logger.info(
                        "RAG: loaded %d chars of knowledge-base context for topic '%s'",
                        len(context),
                        self.topic,
                    )
                    await _log_agent_event(
                        self.user_id,
                        self.session_id,
                        "agent_rag_loaded",
                        {"topic": self.topic, "contextLength": len(context)},
                    )
                else:
                    logger.info("RAG: no knowledge-base entries found for topic '%s'", self.topic)
                return context
            else:
                logger.warning(
                    "RAG: knowledge-search returned %s – %s",
                    rsp.status_code,
                    rsp.text[:200],
                )
        except Exception as exc:
            logger.warning("RAG: error fetching knowledge context: %s", exc)

        return ""

    # ── Data-channel event listener (turn-taking protocol) ───────────────

    def _setup_floor_listener(self) -> None:
        """Register a LiveKit DataReceived handler for the floor-cede protocol."""
        room = getattr(self.session, "room", None)
        if room is None:
            return

        try:
            from livekit.rtc import RoomEvent  # type: ignore[import]

            my_identity = getattr(
                getattr(room, "local_participant", None), "identity", None
            )

            async def _on_data_received(data: bytes, *_args, **_kwargs):
                try:
                    msg = json.loads(data.decode())
                except Exception:
                    return

                msg_type = msg.get("type")

                if msg_type == "floor_cede" and msg.get("to") == my_identity:
                    logger.info("Floor ceded to %s — generating reply", my_identity)
                    room_obj = getattr(self.session, "room", None)
                    if room_obj:
                        await _publish_room_event(
                            room_obj,
                            {"type": "floor_taken", "by": my_identity},
                        )
                    await self.session.generate_reply()

            room.on(RoomEvent.DataReceived, _on_data_received)
            logger.info("Floor listener registered for identity=%s", my_identity)
        except Exception as exc:
            logger.debug("Could not register floor listener: %s", exc)

    # ── on_enter ─────────────────────────────────────────────────────────

    async def on_enter(self):
        """Called when the agent enters the session."""
        logger.info("GenericAgent entering session (role=%s)", self.agent_role)

        # Record session start time for accurate history timestamps
        self._agent_state["session_start_time"] = datetime.now(timezone.utc)

        # Wire the session reference so tool closures can access the room
        self._session_ref[0] = self.session

        await _log_agent_event(
            self.user_id,
            self.session_id,
            "agent_session_start",
            {"topic": self.topic, "role": self.agent_role},
        )

        # ── RAG: inject knowledge-base context ───────────────────────────
        rag_context = await self._fetch_rag_context()
        if rag_context:
            merged = f"{self.instructions}\n\n## Relevant Knowledge Base Context\n{rag_context}"
            await self.update_instructions(merged)

        # ── Inject past-session memories ─────────────────────────────────
        try:
            if _memory_service is not None:
                memories = await _memory_service.search(self.user_id, self.topic, limit=3)
                if memories:
                    memory_lines = "\n".join(
                        f"- {m.get('memory', str(m))}" for m in memories
                    )
                    memory_ctx = f"\nPast session context for this candidate:\n{memory_lines}\n"
                    merged = f"{self.instructions}{memory_ctx}"
                    await self.update_instructions(merged)
                    logger.info("Injected %d past memories for user %s", len(memories), self.user_id)
        except Exception as mem_exc:
            logger.debug("Could not load past memories: %s", mem_exc)

        # ── On-enter webhook (dynamic context) ───────────────────────────
        if self.on_enter_webhook:
            try:
                payload: Dict[str, Any] = {
                    "userId": self.user_id,
                    "sessionId": self.session_id,
                    "topic": self.topic,
                }
                if self.interview_type_id:
                    payload["interviewTypeId"] = self.interview_type_id

                agent_secret = os.getenv("AGENT_SECRET")
                headers = {
                    "Content-Type": "application/json",
                    "X-Agent-Secret": agent_secret or "",
                }
                async with httpx.AsyncClient() as client:
                    rsp = await client.post(
                        self.on_enter_webhook,
                        json=payload,
                        headers=headers,
                        timeout=5.0,
                    )
                    if rsp.status_code == 200:
                        data = rsp.json()
                        context_str = data.get("context", "")
                        if context_str:
                            merged_instructions = f"{self.instructions}\n\n{context_str}"
                            await self.update_instructions(merged_instructions)
                            logger.info("Successfully fetched dynamic context")
                            await _log_agent_event(
                                self.user_id,
                                self.session_id,
                                "agent_context_loaded",
                                {"topic": self.topic, "hasContext": True},
                            )
                    else:
                        logger.warning("Failed to fetch context: %s %s", rsp.status_code, rsp.text)
                        await _log_agent_event(
                            self.user_id,
                            self.session_id,
                            "agent_context_error",
                            {"statusCode": rsp.status_code, "response": rsp.text[:300]},
                        )
            except Exception as e:
                logger.warning("Error fetching context from webhook %s: %s", self.on_enter_webhook, e)
                await _log_agent_event(
                    self.user_id,
                    self.session_id,
                    "agent_context_exception",
                    {"error": str(e)},
                )

        # ── Multi-agent turn-taking setup ─────────────────────────────────
        self._setup_floor_listener()

        if self.agent_role == "secondary":
            # Secondary agents wait for the primary to cede the floor.
            # Broadcast readiness so the frontend can show "Waiting…" state.
            room = getattr(self.session, "room", None)
            if room:
                my_identity = getattr(
                    getattr(room, "local_participant", None), "identity", None
                )
                await _publish_room_event(
                    room,
                    {"type": "agent_ready", "role": "secondary", "identity": my_identity},
                )
            logger.info("Secondary agent ready – waiting for floor_cede")
            return  # Do NOT call generate_reply(); wait for floor_cede

        # Primary agent (or only agent): start the conversation
        await self.session.generate_reply()



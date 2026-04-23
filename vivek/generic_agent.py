import logging
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from livekit.agents import Agent

from agent_context import (
    fetch_and_inject_on_enter_context,
    fetch_rag_context,
    inject_past_memories,
)
from agent_events import log_agent_event as _log_agent_event
from dynamic_tools import build_dynamic_tools, is_end_interview_tool as _is_end_interview_tool
from room_events import publish_room_event as _publish_room_event, setup_floor_listener


logger = logging.getLogger("generic-agent")


def _build_dynamic_tools(
    tools_config: List[Dict[str, Any]],
    user_id: str,
    session_id: str,
    topic: str,
    interview_type_id: Optional[str] = None,
    **kwargs,
) -> list:
    """Compatibility wrapper for older tests/imports."""
    kwargs.setdefault("event_logger", _log_agent_event)
    kwargs.setdefault("room_event_publisher", _publish_room_event)
    return build_dynamic_tools(
        tools_config,
        user_id=user_id,
        session_id=session_id,
        topic=topic,
        interview_type_id=interview_type_id,
        **kwargs,
    )


def _with_tool_usage_guidance(
    base_instructions: Optional[str],
    tools_config: Optional[List[Dict[str, Any]]],
) -> str:
    instructions = base_instructions or "You are a helpful assistant."

    has_end_interview = any(
        _is_end_interview_tool(t.get("name", "")) for t in (tools_config or [])
    )

    # These conversation-conduct rules apply to ALL interview agents regardless
    # of what tools are configured.
    instructions += (
        "\n\n## Interview Conduct Rules (MANDATORY — follow at all times)\n\n"

        "### Answer Handling — NEVER repeat the candidate's answer back to them\n"
        "- When the candidate answers, do NOT echo, paraphrase, or summarise what they just said. "
        "Phrases like 'Great, you said...', 'So you mentioned...', 'That's correct, HTML stands for...' "
        "are STRICTLY FORBIDDEN.\n"
        "- A one-word acknowledgement is the maximum allowed response before your next question. "
        "Acceptable: 'Good.', 'Okay.', 'Noted.', 'Interesting.'. NOTHING longer.\n"
        "- If the answer is wrong or incomplete, do NOT tell them the correct answer. "
        "Ask a probing follow-up: 'Can you elaborate on that?' or 'What makes you say that?'\n\n"

        "### Question Flow — maintain a natural, contextual interview\n"
        "- Every follow-up question MUST be directly related to what the candidate just answered. "
        "If they said 'I use React hooks', your next question must explore hooks, React state, or a "
        "directly adjacent concept — not jump to a completely unrelated topic.\n"
        "- Vary question depth: start broad (conceptual), then drill down (implementation), "
        "then probe edge cases. Mirror how a senior engineer would interview.\n"
        "- Do NOT ask the same question twice or rephrase a question you already asked.\n"
        "- After 2-3 follow-ups on one topic, pivot to the next topic naturally "
        "('Let's move on to...').\n\n"

        "### Verbal Feedback — strictly prohibited DURING the interview\n"
        "- Do NOT speak scores, ratings, evaluations, or feedback on any answer mid-session. "
        "Forbidden spoken phrases: 'Good answer', 'You scored well', '7 out of 10', 'You need to improve'. "
        "ALL of these are forbidden while the conversation is live.\n"
        "- IMPORTANT: This rule is about SPOKEN words only. Internally you MUST track and evaluate "
        "every answer so you can fill in the `endInterview` tool accurately at the end.\n\n"

        "### Tone\n"
        "- Be concise. Your speaking turns should be short — one acknowledgement word + one question.\n"
        "- Be neutral and professional. Do not be encouraging or discouraging.\n"
    )

    if has_end_interview:
        instructions += (
            "\n### Ending the Interview\n"
            "- Call `endInterview` when: the candidate says 'end the interview', 'score me', "
            "'I\'m done', 'finish', or you have covered all planned questions.\n"
            "- After calling `endInterview` successfully, say ONLY: "
            "'Thank you. Your interview results have been saved.' — nothing more.\n"
            "- Do NOT speak the score, summary, or any feedback — the full report appears in their history.\n"
            "\n"
            "### MANDATORY: endInterview tool arguments\n"
            "You MUST provide ALL of these fields with honest, non-zero values based on actual performance:\n"
            "  `score` (integer 0-100): overall performance score. NEVER return 0 unless the candidate "
            "said nothing at all. A candidate who answered all questions should score at least 30.\n"
            "  `summary` (string): 3-5 sentence written assessment covering what went well and what to improve.\n"
            "  `questions_asked` (array): every question asked, with these exact fields:\n"
            "    - `question` (string): the exact question you asked\n"
            "    - `answer` (string): the candidate\'s verbatim or summarised answer\n"
            "    - `rating` (integer 1-10): your honest rating of THIS answer. "
            "Use the full 1-10 range. Do NOT set all ratings to 0. A partial answer = 3-5, "
            "a good answer = 6-8, an excellent answer = 9-10.\n"
            "    - `feedback` (string): one sentence of written feedback for this answer (for the report)\n"
            "\n"
            "Example questions_asked entry:\n"
            "  {\"question\": \"What is a closure in JavaScript?\", \"answer\": \"A function retaining its outer scope\", "
            "\"rating\": 7, \"feedback\": \"Correct definition; could elaborate on use cases.\"}\n"
            "- Call the tool immediately — do NOT ask the candidate to wait.\n"
        )

    return instructions


class GenericAgent(Agent):
    """Configuration-driven voice agent with dynamic tools and context loading."""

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
        panel_context=None,  # PanelContext | None  (avoid circular import)
        **kwargs,
    ) -> None:
        if not os.getenv("AGENT_SECRET"):
            logger.warning("GenericAgent: AGENT_SECRET is not set in the environment variables!")

        self._agent_state: Dict[str, Any] = {
            "interview_ended": False,
            "session_start_time": None,
        }
        self._session_ref: list = [None]

        tools_list = _build_dynamic_tools(
            tools_config or [],
            user_id=user_id,
            session_id=session_id,
            topic=topic,
            interview_type_id=interview_type_id,
            agent_state=self._agent_state,
            session_ref=self._session_ref,
            on_interview_end_success=lambda: self._agent_state.__setitem__("interview_ended", True),
        )

        super().__init__(
            instructions=_with_tool_usage_guidance(base_instructions, tools_config),
            tools=tools_list,
            **kwargs,
        )

        self.user_id = user_id
        self.session_id = session_id
        self.topic = topic
        self.on_enter_webhook = on_enter_webhook
        self.interview_type_id = interview_type_id or topic
        self.agent_role = agent_role
        self.panel_context = panel_context  # Optional[PanelContext]

        logger.info(
            "GenericAgent initialized for user=%s topic=%s interviewTypeId=%s role=%s",
            user_id,
            topic,
            self.interview_type_id,
            agent_role,
        )

    @property
    def interview_ended(self) -> bool:
        """Public flag used by the shutdown callback in main.py."""
        return bool(self._agent_state.get("interview_ended", False))

    async def on_enter(self):
        """Called when the agent enters the session."""
        logger.info("GenericAgent entering session (role=%s)", self.agent_role)

        self._agent_state["session_start_time"] = datetime.now(timezone.utc)
        self._session_ref[0] = self.session

        await _log_agent_event(
            self.user_id,
            self.session_id,
            "agent_session_start",
            {"topic": self.topic, "role": self.agent_role},
        )

        # Helper to broadcast to the room (best-effort)
        room = getattr(self.session, "room", None)

        async def _emit(event: dict) -> None:
            if room:
                await _publish_room_event(room, event)

        # ── Phase 1: RAG / Knowledge Base ────────────────────────────────
        await _emit({"type": "startup_progress", "phase": "rag", "status": "loading",
                     "label": "Loading knowledge base…"})
        rag_context = await fetch_rag_context(
            self.user_id,
            self.session_id,
            self.topic,
            self.interview_type_id,
            event_logger=_log_agent_event,
        )
        if rag_context:
            char_count = len(rag_context)
            await self.update_instructions(
                f"{self.instructions}\n\n## Relevant Knowledge Base Context\n{rag_context}"
            )
            await _emit({"type": "startup_progress", "phase": "rag", "status": "done",
                         "label": f"Knowledge base ready ({char_count // 100 * 100}+ chars)"})
        else:
            await _emit({"type": "startup_progress", "phase": "rag", "status": "done",
                         "label": "Knowledge base checked"})

        # ── Phase 2: Past memories ────────────────────────────────────────
        await _emit({"type": "startup_progress", "phase": "memories", "status": "loading",
                     "label": "Loading past session context…"})
        await inject_past_memories(self, self.user_id, self.topic)
        await _emit({"type": "startup_progress", "phase": "memories", "status": "done",
                     "label": "Session context ready"})

        # ── Phase 3: Profile / on-enter context ──────────────────────────
        await _emit({"type": "startup_progress", "phase": "profile", "status": "loading",
                     "label": "Loading your profile…"})
        await fetch_and_inject_on_enter_context(
            self,
            user_id=self.user_id,
            session_id=self.session_id,
            topic=self.topic,
            webhook_url=self.on_enter_webhook,
            interview_type_id=self.interview_type_id,
            event_logger=_log_agent_event,
        )
        await _emit({"type": "startup_progress", "phase": "profile", "status": "done",
                     "label": "Profile loaded"})

        setup_floor_listener(self, event_publisher=_publish_room_event)

        # ── Panel context injection ───────────────────────────────────────────
        # If this is a panel interview, inject the roster and Q&A log so the
        # AI knows who is on the panel and what has already been asked.
        ctx = getattr(self, "panel_context", None)
        if ctx is not None and (ctx.panelists or ctx.panel_mode):
            panel_block = (
                f"\n\n## Panel Interview Context\n"
                f"You are one of {len(ctx.panelists) + 1} interviewers in this panel session.\n"
                f"Candidate: {ctx.candidate_name}\n"
                f"Topic: {ctx.topic}\n\n"
                f"### Panel Roster\n{ctx.roster_summary()}\n\n"
                f"### Questions Already Asked (DO NOT repeat or ask something similar)\n"
                f"{ctx.questions_prompt_block()}\n\n"
                "### Panel Rules\n"
                "- All panelists appear equal to the candidate — do NOT reveal who is AI.\n"
                "- Wait for silence or an explicit floor signal before speaking.\n"
                "- Before asking a question, check the list above. Never duplicate.\n"
                "- Human panelists start the interview. You follow naturally.\n"
                "- After 5 seconds of silence, you may say: "
                "'I have a few questions — may I?' then proceed.\n"
            )
            current = self.instructions or ""
            await self.update_instructions(current + panel_block)
            await _emit({"type": "panel_context_loaded", "panelistCount": len(ctx.panelists)})
            logger.info("Panel context injected: %d panelists, %d prior questions",
                        len(ctx.panelists), len(ctx.questions_asked))

        if self.agent_role == "secondary":
            if room:
                my_identity = getattr(getattr(room, "local_participant", None), "identity", None)
                await _publish_room_event(
                    room,
                    {"type": "agent_ready", "role": "secondary", "identity": my_identity},
                )
            logger.info("Secondary agent ready - waiting for floor_cede")
            return

        # ── Phase 4: Agent speaking ───────────────────────────────────────
        await _emit({"type": "startup_progress", "phase": "speaking", "status": "done",
                     "label": "Ready — interview starting"})
        await self.session.generate_reply()

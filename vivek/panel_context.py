"""Panel context dataclasses for multi-person interview rooms.

Tracks the panel roster, floor state, and Q&A log for a single session.
This is the shared in-memory state used by FloorManager and GenericAgent.
"""
from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Optional

logger = logging.getLogger("verihire.panel")


# ── Identity helpers ──────────────────────────────────────────────────────────

def is_agent_identity(identity: str) -> bool:
    """Return True if the identity belongs to a LiveKit AI agent worker."""
    return identity.startswith(("agent", "verihire-voice"))


def is_admin_identity(identity: str) -> bool:
    """Return True if the identity belongs to an admin observer."""
    return identity.startswith("admin-")


def is_panelist_identity(identity: str) -> bool:
    """Return True if the identity was explicitly set as a human panelist."""
    return identity.startswith("panelist-")


def is_candidate_identity(identity: str) -> bool:
    """Candidate: anyone who is NOT an agent, admin, or panelist."""
    return not (
        is_agent_identity(identity)
        or is_admin_identity(identity)
        or is_panelist_identity(identity)
    )


# ── Dataclasses ───────────────────────────────────────────────────────────────

@dataclass
class Panelist:
    identity: str
    name: str
    role: str = "Panelist"
    is_agent: bool = False

    def display_name(self) -> str:
        return f"{self.name} ({self.role})"


@dataclass
class QAEntry:
    by_identity: str
    by_name: str
    by_role: str
    is_agent: bool
    question: str
    timestamp: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    def to_dict(self) -> dict:
        return {
            "by": self.by_name,
            "byRole": self.by_role,
            "isAgent": self.is_agent,
            "question": self.question,
            "timestamp": self.timestamp,
        }

    def to_prompt_line(self) -> str:
        tag = "AI" if self.is_agent else "Human"
        return f"[{self.by_name} ({self.by_role}) — {tag}] asked: \"{self.question}\""


@dataclass
class PanelContext:
    """Shared panel state for a single room session."""
    room_name: str
    candidate_user_id: str
    candidate_name: str = "Candidate"
    topic: str = "general"
    session_id: str = ""
    panel_mode: bool = False              # True when >= 1 human panelist present
    panelists: list[Panelist] = field(default_factory=list)
    questions_asked: list[QAEntry] = field(default_factory=list)
    floor_holder: Optional[str] = None   # identity of current floor holder
    _lock: asyncio.Lock = field(default_factory=asyncio.Lock, repr=False, compare=False)

    # ── Roster helpers ────────────────────────────────────────────────────────

    def get_panelist(self, identity: str) -> Optional[Panelist]:
        return next((p for p in self.panelists if p.identity == identity), None)

    def add_panelist(self, identity: str, name: str, role: str = "Panelist", is_agent: bool = False) -> None:
        if not self.get_panelist(identity):
            self.panelists.append(Panelist(identity=identity, name=name, role=role, is_agent=is_agent))
            if not is_agent:
                self.panel_mode = True
            logger.info("Panel: added %s '%s' (%s)", "agent" if is_agent else "panelist", name, role)

    def remove_panelist(self, identity: str) -> None:
        self.panelists = [p for p in self.panelists if p.identity != identity]

    def human_panelists(self) -> list[Panelist]:
        return [p for p in self.panelists if not p.is_agent]

    def roster_summary(self) -> str:
        """Returns a concise text roster for injection into the agent system prompt."""
        lines = [f"- {p.display_name()} — {'AI agent' if p.is_agent else 'Human panelist'}"
                 for p in self.panelists]
        lines.append(f"- {self.candidate_name} — Candidate")
        return "\n".join(lines)

    # ── Q&A log ───────────────────────────────────────────────────────────────

    async def record_question(
        self,
        by_identity: str,
        by_name: str,
        by_role: str,
        is_agent: bool,
        question: str,
    ) -> QAEntry:
        entry = QAEntry(
            by_identity=by_identity,
            by_name=by_name,
            by_role=by_role,
            is_agent=is_agent,
            question=question,
        )
        async with self._lock:
            self.questions_asked.append(entry)
        logger.info("Panel Q&A: [%s] '%s'", by_name, question[:60])
        return entry

    def questions_prompt_block(self) -> str:
        """Full question log as a prompt block to prevent duplicates."""
        if not self.questions_asked:
            return "No questions have been asked yet."
        lines = [e.to_prompt_line() for e in self.questions_asked]
        return "\n".join(lines)

    def all_questions_dicts(self) -> list[dict]:
        return [e.to_dict() for e in self.questions_asked]

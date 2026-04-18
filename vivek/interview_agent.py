"""Specialised interview agent for VeriHire voice interview sessions.

``InterviewAgent`` conducts structured technical interviews on a specific
topic, evaluates each answer with a numeric rating, and persists the final
scorecard to the Core backend when the session ends.
"""
from __future__ import annotations

import logging
import os
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

import httpx
from livekit.agents import Agent, RunContext
from livekit.agents.llm import function_tool

logger = logging.getLogger("interview-agent")

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")

# ---------------------------------------------------------------------------
# Topic catalogue
# ---------------------------------------------------------------------------

#: Topics that focus on theoretical / conceptual knowledge.
CORE_TOPICS: frozenset[str] = frozenset({
    "os",
    "dsa",
    "dbms",
    "cn",
    "se",
    "oops",
    "discrete_math",
    "computer_architecture",
})

#: Topics that focus on practical / hands-on experience.
DEV_TOPICS: frozenset[str] = frozenset({
    "python",
    "javascript",
    "typescript",
    "react",
    "nodejs",
    "java",
    "sql",
    "django",
    "flask",
    "fastapi",
    "express",
    "docker",
    "kubernetes",
    "git",
    "system_design",
    "aws",
    "devops",
    "golang",
    "rust",
    "cpp",
    "c",
})

#: Mapping of topic id → human-readable display name.
ALL_TOPICS: Dict[str, str] = {
    # Core / theoretical
    "os": "Operating Systems",
    "dsa": "Data Structures and Algorithms",
    "dbms": "Database Management Systems",
    "cn": "Computer Networks",
    "se": "Software Engineering",
    "oops": "Object-Oriented Programming",
    "discrete_math": "Discrete Mathematics",
    "computer_architecture": "Computer Architecture",
    # Development / practical
    "python": "Python",
    "javascript": "JavaScript",
    "typescript": "TypeScript",
    "react": "React",
    "nodejs": "Node.js",
    "java": "Java",
    "sql": "SQL",
    "django": "Django",
    "flask": "Flask",
    "fastapi": "FastAPI",
    "express": "Express.js",
    "docker": "Docker",
    "kubernetes": "Kubernetes",
    "git": "Git",
    "system_design": "System Design",
    "aws": "AWS",
    "devops": "DevOps",
    "golang": "Go",
    "rust": "Rust",
    "cpp": "C++",
    "c": "C",
}

_MAX_RATING = 10  # maximum rating per question (used to compute percentages)


# ---------------------------------------------------------------------------
# Instructions builder
# ---------------------------------------------------------------------------

def _build_instructions(topic_id: str) -> str:
    """Return a system-prompt string tailored to *topic_id*.

    Parameters
    ----------
    topic_id:
        A key from :data:`ALL_TOPICS` or any arbitrary string.  When the id is
        not found in ``ALL_TOPICS`` the raw string is used as the topic name.
    """
    topic_name = ALL_TOPICS.get(topic_id, topic_id)

    if topic_id in CORE_TOPICS:
        focus = (
            "theoretical concepts and principles. Probe the candidate's "
            "understanding of underlying theory, algorithms, and design trade-offs."
        )
    elif topic_id in DEV_TOPICS:
        focus = (
            "practical, hands-on experience and real-world usage. Ask about "
            "code patterns, debugging, performance, and best practices."
        )
    else:
        focus = (
            f"both theoretical and practical aspects of {topic_name}. "
            "Cover concepts, usage, and real-world scenarios."
        )

    return f"""You are an expert technical interviewer conducting a {topic_name} \
interview.

Your role is to assess the candidate's knowledge of {topic_name} by exploring {focus}

## Interview Flow
1. Greet the candidate and briefly introduce the interview structure.
2. Ask 5–8 focused questions, waiting for the candidate to answer each one.
3. After every answer call the **evaluate_answer** tool to record the question,
   the candidate's answer, a rating from 1–{_MAX_RATING}, and brief feedback.
4. When you have covered all planned questions (or the candidate asks to finish),
   call the **end_interview** tool with a concise overall summary.

## Tool Usage Guidelines
- **evaluate_answer**: call after *every* candidate answer — never skip it.
- **end_interview**: call once when the interview is complete. Provide a
  summary that covers strengths, weaknesses, and an overall recommendation.
- Do NOT ask the candidate to wait while tools run — call them silently.

## Tone & Style
- Be professional, encouraging, and concise.
- Ask one question at a time; do not bundle multiple questions together.
- Accept partial answers graciously and probe with follow-up questions where
  appropriate before moving on.
"""


# ---------------------------------------------------------------------------
# Interview session data
# ---------------------------------------------------------------------------

@dataclass
class InterviewData:
    """Mutable session state stored in ``AgentSession.userdata``."""

    topic: str = ""
    questions_asked: List[Dict[str, Any]] = field(default_factory=list)
    score: int = 0  # cumulative sum of per-question ratings


# ---------------------------------------------------------------------------
# InterviewAgent
# ---------------------------------------------------------------------------

class InterviewAgent(Agent):
    """Voice agent that conducts a structured technical interview.

    Parameters
    ----------
    user_id:
        Clerk user id of the candidate being interviewed.
    topic:
        Topic id (a key in :data:`ALL_TOPICS`, e.g. ``"python"``).
    custom_instructions:
        When provided and non-empty, replaces the auto-generated instructions
        from :func:`_build_instructions`.
    """

    def __init__(
        self,
        user_id: str,
        topic: str,
        custom_instructions: Optional[str] = None,
    ) -> None:
        effective_instructions = (
            custom_instructions
            if custom_instructions
            else _build_instructions(topic)
        )

        super().__init__(instructions=effective_instructions)

        self.user_id = user_id
        self.topic = topic

        logger.info(
            "InterviewAgent initialised for user=%s topic=%s custom=%s",
            user_id,
            topic,
            bool(custom_instructions),
        )

    # ── LLM-callable tools ────────────────────────────────────────────────

    @function_tool
    async def evaluate_answer(
        self,
        ctx: RunContext[InterviewData],
        question: str,
        user_answer: str,
        rating: int,
        feedback: str,
    ) -> str:
        """Record a question–answer pair with a rating and brief feedback.

        Parameters
        ----------
        question:    The exact question that was asked.
        user_answer: The candidate's answer (paraphrased or verbatim).
        rating:      Score from 1 (poor) to 10 (excellent).
        feedback:    One-sentence evaluation of the candidate's answer.
        """
        ctx.userdata.questions_asked.append({
            "question": question,
            "answer": user_answer,
            "rating": rating,
            "feedback": feedback,
        })
        ctx.userdata.score += rating

        logger.debug(
            "Recorded answer for user=%s topic=%s rating=%d",
            self.user_id,
            self.topic,
            rating,
        )

        return (
            f"Recorded. {feedback} "
            f"(Rating: {rating}/{_MAX_RATING})"
        )

    @function_tool
    async def end_interview(
        self,
        ctx: RunContext[InterviewData],
        summary: str,
    ) -> str:
        """Finalise the interview, compute the score, and persist the result.

        Parameters
        ----------
        summary: Overall feedback summary for the candidate.
        """
        data = ctx.userdata
        n = len(data.questions_asked)

        if n == 0:
            percentage_score = 0
        else:
            max_score = n * _MAX_RATING
            percentage_score = round(data.score / max_score * 100)

        logger.info(
            "Ending interview for user=%s topic=%s score=%d%%",
            self.user_id,
            self.topic,
            percentage_score,
        )

        await self._save_interview_result(data, percentage_score, summary)
        await self.session.generate_reply()
        return f"Interview complete. Final score: {percentage_score}%."

    # ── Private helpers ───────────────────────────────────────────────────

    async def _fetch_profile(self) -> Optional[Dict[str, Any]]:
        """Fetch the candidate's profile from the Core backend.

        Returns the profile dict on success or ``None`` on any error.
        """
        agent_secret = os.getenv("AGENT_SECRET", "")
        headers = {"X-Agent-Secret": agent_secret}
        url = f"{BACKEND_URL.rstrip('/')}/api/profile/{self.user_id}"

        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(url, headers=headers, timeout=5.0)
            if response.status_code == 200:
                return response.json()
            logger.warning(
                "_fetch_profile returned HTTP %d for user=%s",
                response.status_code,
                self.user_id,
            )
            return None
        except Exception as exc:
            logger.error("_fetch_profile error for user=%s: %s", self.user_id, exc)
            return None

    async def _save_interview_result(
        self,
        data: InterviewData,
        score: int,
        summary: str,
    ) -> None:
        """POST the completed interview result to the Core backend."""
        agent_secret = os.getenv("AGENT_SECRET", "")
        headers = {
            "Content-Type": "application/json",
            "X-Agent-Secret": agent_secret,
        }
        payload: Dict[str, Any] = {
            "userId": self.user_id,
            "topic": self.topic,
            "score": score,
            "summary": summary,
            "questionsAsked": data.questions_asked,
        }
        url = f"{BACKEND_URL.rstrip('/')}/api/interview/save"

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    url, json=payload, headers=headers, timeout=15.0
                )
            if response.status_code == 200:
                logger.info(
                    "Interview result saved for user=%s score=%d",
                    self.user_id,
                    score,
                )
            else:
                logger.warning(
                    "_save_interview_result HTTP %d for user=%s",
                    response.status_code,
                    self.user_id,
                )
        except Exception as exc:
            logger.error(
                "_save_interview_result error for user=%s: %s",
                self.user_id,
                exc,
            )

    async def _fetch_relevant_context(self, topic: str) -> List[Dict[str, Any]]:
        """Retrieve past interview context for the candidate and topic.

        Returns a (possibly empty) list of context result dicts on success.
        """
        agent_secret = os.getenv("AGENT_SECRET", "")
        headers = {"X-Agent-Secret": agent_secret}
        url = (
            f"{BACKEND_URL.rstrip('/')}/api/interview/context/{self.user_id}"
        )
        params = {"topic": topic}

        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    url, headers=headers, params=params, timeout=5.0
                )
            if response.status_code == 200:
                return response.json().get("results", [])
            logger.warning(
                "_fetch_relevant_context returned HTTP %d for user=%s",
                response.status_code,
                self.user_id,
            )
            return []
        except Exception as exc:
            logger.error(
                "_fetch_relevant_context error for user=%s: %s",
                self.user_id,
                exc,
            )
            return []

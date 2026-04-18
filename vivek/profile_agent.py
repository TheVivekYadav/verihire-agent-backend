"""Voice-driven profile builder agent for VeriHire.

``ProfileBuilderAgent`` guides a candidate through populating their VeriHire
profile (basic info, skills, experience, education) over a voice conversation
and persists each update to the Core backend in real time.
"""
from __future__ import annotations

import logging
import os
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

import httpx
from livekit.agents import Agent, RunContext
from livekit.agents.llm import function_tool

logger = logging.getLogger("profile-agent")

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")


# ---------------------------------------------------------------------------
# Profile session data
# ---------------------------------------------------------------------------

@dataclass
class ProfileData:
    """Mutable profile state accumulated during the voice session."""

    name: str = ""
    email: str = ""
    skills: List[str] = field(default_factory=list)
    experience: List[Dict[str, Any]] = field(default_factory=list)
    education: List[Dict[str, Any]] = field(default_factory=list)


# ---------------------------------------------------------------------------
# ProfileBuilderAgent
# ---------------------------------------------------------------------------

class ProfileBuilderAgent(Agent):
    """Voice agent that collects and persists a candidate's profile.

    Parameters
    ----------
    user_id:
        Clerk user id of the candidate whose profile is being built.
    """

    _INSTRUCTIONS = """You are a friendly VeriHire profile assistant.

Your goal is to help the candidate build their professional profile by
collecting the following information through natural conversation:

1. **Basic info** – full name and email address.
2. **Skills** – programming languages, frameworks, tools, and technologies.
3. **Work experience** – company name, job title, duration, and a short
   description of responsibilities for each role.
4. **Education** – institution, degree, field of study, and year of completion.

## Tool Usage
- Call **save_basic_info** once you have the candidate's name and email.
- Call **add_skill** for each skill the candidate mentions.
- Call **add_experience** for each work experience entry.
- Call **add_education** for each educational qualification.
- Call **finalize_profile** when the candidate confirms their profile is complete.

## Tone & Style
- Be warm, concise, and encouraging.
- Ask one section at a time; do not overwhelm the candidate with multiple
  questions at once.
- Confirm each piece of information before saving it.
"""

    def __init__(self, user_id: str) -> None:
        super().__init__(instructions=self._INSTRUCTIONS)
        self.user_id = user_id
        logger.info("ProfileBuilderAgent initialised for user=%s", user_id)

    # ── LLM-callable tools ────────────────────────────────────────────────

    @function_tool
    async def save_basic_info(
        self,
        ctx: RunContext[ProfileData],
        name: str,
        email: str,
    ) -> str:
        """Save the candidate's name and email address.

        Parameters
        ----------
        name:  Candidate's full name.
        email: Candidate's email address.
        """
        ctx.userdata.name = name
        ctx.userdata.email = email
        await self._save_to_backend(ctx.userdata)
        logger.debug("Saved basic info for user=%s name=%s", self.user_id, name)
        return f"Saved basic information for {name}."

    @function_tool
    async def add_skill(
        self,
        ctx: RunContext[ProfileData],
        skill: str,
    ) -> str:
        """Add a skill to the candidate's profile.

        Parameters
        ----------
        skill: Name of the skill (e.g. "Python", "React", "Docker").
        """
        if skill in ctx.userdata.skills:
            return f"'{skill}' is already mentioned in your profile."

        ctx.userdata.skills.append(skill)
        await self._save_to_backend(ctx.userdata)
        logger.debug("Added skill '%s' for user=%s", skill, self.user_id)
        return f"Added {skill} to your skill set."

    @function_tool
    async def add_experience(
        self,
        ctx: RunContext[ProfileData],
        company: str,
        role: str,
        duration: str,
        description: str,
    ) -> str:
        """Add a work experience entry to the candidate's profile.

        Parameters
        ----------
        company:     Name of the employer.
        role:        Job title / position held.
        duration:    How long the candidate worked there (e.g. "2 years").
        description: Brief description of responsibilities.
        """
        entry = {
            "company": company,
            "role": role,
            "duration": duration,
            "description": description,
        }
        ctx.userdata.experience.append(entry)
        await self._save_to_backend(ctx.userdata)
        logger.debug(
            "Added experience '%s at %s' for user=%s", role, company, self.user_id
        )
        return f"Added experience: {role} at {company}."

    @function_tool
    async def add_education(
        self,
        ctx: RunContext[ProfileData],
        institution: str,
        degree: str,
        field: str,
        year: str,
    ) -> str:
        """Add an educational qualification to the candidate's profile.

        Parameters
        ----------
        institution: Name of the university or school.
        degree:      Degree type (e.g. "BTech", "MSc", "MBA").
        field:       Field of study (e.g. "Computer Science").
        year:        Year of completion or expected graduation.
        """
        entry = {
            "institution": institution,
            "degree": degree,
            "field": field,
            "year": year,
        }
        ctx.userdata.education.append(entry)
        await self._save_to_backend(ctx.userdata)
        logger.debug(
            "Added education '%s in %s' for user=%s", degree, field, self.user_id
        )
        return f"Added education: {degree} in {field} from {institution}."

    @function_tool
    async def finalize_profile(
        self,
        ctx: RunContext[ProfileData],
    ) -> str:
        """Confirm and persist the completed profile, then end the session."""
        await self._save_to_backend(ctx.userdata)
        await self._send_graph_update(ctx)
        await self.session.generate_reply()
        logger.info("Profile finalised for user=%s", self.user_id)
        return "Your profile has been saved successfully!"

    # ── Private helpers ───────────────────────────────────────────────────

    async def _save_to_backend(
        self, data: ProfileData
    ) -> Optional[Dict[str, Any]]:
        """Persist the current profile state to the Core backend.

        Returns the JSON response body on success, or ``None`` on error.
        """
        agent_secret = os.getenv("AGENT_SECRET", "")
        headers = {
            "Content-Type": "application/json",
            "X-Agent-Secret": agent_secret,
        }
        payload: Dict[str, Any] = {
            "userId": self.user_id,
            "name": data.name,
            "email": data.email,
            "skills": data.skills,
            "experience": data.experience,
            "education": data.education,
        }
        url = f"{BACKEND_URL.rstrip('/')}/api/profile/agent-update"

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    url, json=payload, headers=headers, timeout=10.0
                )
            if response.status_code == 200:
                logger.debug("Profile saved for user=%s", self.user_id)
                return response.json()
            logger.warning(
                "_save_to_backend HTTP %d for user=%s",
                response.status_code,
                self.user_id,
            )
            return None
        except Exception as exc:
            logger.error(
                "_save_to_backend error for user=%s: %s", self.user_id, exc
            )
            return None

    async def _send_graph_update(
        self, ctx: RunContext[ProfileData]
    ) -> None:
        """Notify the Core backend to refresh the Neo4j graph for this user."""
        agent_secret = os.getenv("AGENT_SECRET", "")
        headers = {
            "Content-Type": "application/json",
            "X-Agent-Secret": agent_secret,
        }
        url = f"{BACKEND_URL.rstrip('/')}/api/profile/graph-refresh"
        payload: Dict[str, Any] = {"userId": self.user_id}

        try:
            async with httpx.AsyncClient() as client:
                await client.post(
                    url, json=payload, headers=headers, timeout=10.0
                )
            logger.debug("Graph update triggered for user=%s", self.user_id)
        except Exception as exc:
            logger.error(
                "_send_graph_update error for user=%s: %s", self.user_id, exc
            )

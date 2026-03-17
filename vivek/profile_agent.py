import logging
from dataclasses import dataclass, field
from typing import Optional, List
import os
import httpx

from livekit.agents import (
    Agent,
    RunContext,
    function_tool,
)
from livekit.agents.job import get_job_context


logger = logging.getLogger("profile-agent")

# Backend URL from environment
BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
AGENT_SECRET = os.getenv("AGENT_SECRET")
if not AGENT_SECRET:
    raise RuntimeError("AGENT_SECRET environment variable is not set")


@dataclass
class ProfileData:
    """Shared data structure for collecting user profile information"""
    
    name: Optional[str] = None
    email: Optional[str] = None
    skills: List[str] = field(default_factory=list)
    experience: List[dict] = field(default_factory=list)
    education: List[dict] = field(default_factory=list)


class ProfileBuilderAgent(Agent):
    """AI agent that conducts voice interviews to build user profiles"""
    
    def __init__(self, user_id: str) -> None:
        super().__init__(
            instructions=(
                "You are a friendly professional profile builder assistant for VeriHire. "
                "Your goal is to help users create a comprehensive professional profile through "
                "natural conversation. "
                "Keep saving user data at each step"
                "\n\n"
                "Start by warmly greeting the user and explaining that you'll help them build "
                "their professional profile. Then gather the following information:\n"
                "1. Full name and email address\n"
                "2. Technical and soft skills (ask for 3-5 key skills)\n"
                "3. Work experience (company, role, duration, brief description)\n"
                "4. Education background (institution, degree, field, year)\n"
                "\n"
                "Be conversational and encouraging. Ask one thing at a time. "
                "When the user provides information, use the appropriate tool to save it. "
                "After collecting all sections, confirm the profile with the user and finalize it."
            )
        )
        self.user_id = user_id
        logger.info(f"ProfileBuilderAgent initialized for user: {user_id}")

    async def on_enter(self):
        """Called when agent enters the session - start the conversation"""
        logger.info("Agent entering session, generating greeting")
        await self.session.generate_reply()

    @function_tool
    async def save_basic_info(
        self,
        context: RunContext[ProfileData],
        name: str,
        email: str,
    ):
        """Save user's basic information (name and email).
        
        Args:
            name: The user's full name
            email: The user's email address
        """
        context.userdata.name = name
        context.userdata.email = email
        logger.info(f"Saved basic info: {name}, {email}")
        
        # Send to backend
        await self._save_to_backend(context.userdata)
        
        return f"Great! I've saved your name as {name} and email as {email}."

    @function_tool
    async def add_skill(
        self,
        context: RunContext[ProfileData],
        skill: str,
    ):
        """Add a skill to the user's profile.
        
        Args:
            skill: The name of the skill (e.g., "Python", "Leadership", "Communication")
        """
        if skill not in context.userdata.skills:
            context.userdata.skills.append(skill)
            logger.info(f"Added skill: {skill}")
            
            # Send to backend
            await self._save_to_backend(context.userdata)
            
            return f"Added {skill} to your skills!"
        return f"You've already mentioned {skill}."

    @function_tool
    async def add_experience(
        self,
        context: RunContext[ProfileData],
        company: str,
        role: str,
        duration: str,
        description: str,
    ):
        """Add work experience to the user's profile.
        
        Args:
            company: Company name
            role: Job title/role
            duration: How long you worked there (e.g., "2 years", "Jan 2020 - Dec 2022")
            description: Brief description of responsibilities and achievements
        """
        exp = {
            "company": company,
            "role": role,
            "duration": duration,
            "description": description,
        }
        context.userdata.experience.append(exp)
        logger.info(f"Added experience: {role} at {company}")
        
        # Send to backend
        await self._save_to_backend(context.userdata)
        
        return f"Added your experience as {role} at {company}!"

    @function_tool
    async def add_education(
        self,
        context: RunContext[ProfileData],
        institution: str,
        degree: str,
        field: str,
        year: str,
    ):
        """Add education to the user's profile.
        
        Args:
            institution: University or school name
            degree: Degree type (e.g., "Bachelor's", "Master's", "PhD")
            field: Field of study (e.g., "Computer Science", "Business Administration")
            year: Graduation year or period
        """
        edu = {
            "institution": institution,
            "degree": degree,
            "field": field,
            "year": year,
        }
        context.userdata.education.append(edu)
        logger.info(f"Added education: {degree} in {field} from {institution}")
        
        # Send to backend
        await self._save_to_backend(context.userdata)
        
        return f"Added your {degree} in {field} from {institution}!"

    @function_tool
    async def finalize_profile(self, context: RunContext[ProfileData]):
        """Complete the profile building process and save all data.
        
        Call this when the user confirms their profile is complete.
        """
        logger.info("Finalizing profile...")
        
        # Final save to backend
        graph = await self._save_to_backend(context.userdata)
        
        # Send graph update to frontend via data channel
        if graph:
            await self._send_graph_update(graph)
        
        # Generate a friendly goodbye
        await self.session.generate_reply(
            instructions=(
                "Congratulate the user on completing their profile. "
                "Let them know their profile has been saved and they can see it "
                "visualized on their screen. Thank them and end the conversation warmly."
            ),
            allow_interruptions=False,
        )
        
        logger.info("Profile finalized successfully")

    async def _save_to_backend(self, profile_data: ProfileData) -> Optional[dict]:
        """Save profile data to the core backend API"""
        try:
            payload = {
                "userId": self.user_id,
                "data": {
                    "name": profile_data.name,
                    "email": profile_data.email,
                    "skills": profile_data.skills,
                    "experience": profile_data.experience,
                    "education": profile_data.education,
                }
            }
            
            headers = {
                "Content-Type": "application/json",
                "X-Agent-Secret": AGENT_SECRET,
            }
            
            transport = httpx.AsyncHTTPTransport(retries=3)
            async with httpx.AsyncClient(transport=transport) as client:
                response = await client.post(
                    f"{BACKEND_URL}/api/profile/agent",
                    json=payload,
                    headers=headers,
                    timeout=10.0,
                )
                
                if response.status_code == 200:
                    data = response.json()
                    logger.info(f"Profile saved successfully: {data.get('message')}")
                    return data.get("graph")
                else:
                    logger.error(f"Failed to save profile: {response.status_code} - {response.text}")
                    return None
                    
        except Exception as e:
            logger.error(f"Error saving to backend: {e}")
            return None

    async def _send_graph_update(self, graph: dict):
        """Send graph update to frontend via LiveKit data channel"""
        try:
            import json
            
            job_ctx = get_job_context()
            room = job_ctx.room
            
            message = {
                "type": "graph_update",
                "data": graph
            }
            
            # Send to all participants in the room
            await room.local_participant.publish_data(
                json.dumps(message).encode("utf-8"),
                reliable=True,
            )
            
            logger.info(f"Sent graph update with {len(graph.get('nodes', []))} nodes")
            
        except Exception as e:
            logger.error(f"Error sending graph update: {e}")

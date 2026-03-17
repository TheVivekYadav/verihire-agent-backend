import logging
from dataclasses import dataclass, field
from typing import Optional, List
import os
import httpx
import json
import asyncio

from livekit.agents import (
    Agent,
    RunContext,
    function_tool,
    AutoSubscribe,
    JobContext,
    JobProcess,
    WorkerOptions,
    cli,
    llm,
)
from livekit.agents.job import get_job_context

logger = logging.getLogger("interview-agent")

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
AGENT_SECRET = os.getenv("AGENT_SECRET", "dev-agent-secret-change-in-production")

@dataclass
class InterviewData:
    """Data structure for the interview session"""
    topic: str = "General"
    current_question_index: int = 0
    questions_asked: List[dict] = field(default_factory=list)
    score: int = 0
    feedback: List[str] = field(default_factory=list)

class InterviewAgent(Agent):
    """AI agent that conducts technical interviews"""
    
    def __init__(self, user_id: str, topic: str) -> None:
        super().__init__(
            instructions=(
                f"You are a technical interviewer for VeriHire, specializing in {topic}. "
                "Your goal is to assess the candidate's knowledge through a series of technical questions. "
                "\n\n"
                "1. Start by welcoming the candidate to the {topic} interview.\n"
                "2. Ask a conceptual question related to {topic}. Start with something fundamental.\n"
                "3. Listen to their answer and provide brief, constructive feedback.\n"
                "4. Ask a follow-up question or a new question of increasing difficulty.\n"
                "5. After 3-4 questions, wrap up the interview and provide a summary of their performance.\n"
                "\n"
                "Be professional but encouraging. If they struggle, offer a hint. "
                "Focus on understanding their thought process."
            )
        )
        self.user_id = user_id
        self.topic = topic
        logger.info(f"InterviewAgent initialized for user: {user_id}, topic: {topic}")

    async def on_enter(self):
        """Called when agent enters the session"""
        logger.info("Interview Agent entering session")
        
        # Fetch user profile to personalize the interview
        profile = await self._fetch_profile()
        
        # Update instructions with profile context
        profile_context = ""
        if profile:
            skills = ", ".join(profile.get("skills", []))
            experience = profile.get("experience", [])
            exp_str = ""
            for exp in experience:
                exp_str += f"- {exp.get('role')} at {exp.get('company')} ({exp.get('duration')})\n"
            
            profile_context = (
                f"\n\nCandidate Profile:\n"
                f"Skills: {skills}\n"
                f"Experience:\n{exp_str}"
            )
            
        self.instructions += profile_context
        logger.info(f"Updated instructions with profile context for user {self.user_id}")
        
        # Listen for data messages (e.g. SQL execution)
        @self.session.room.on("data_received")
        def on_data_received(data: bytes, participant: any, kind: any):
            try:
                payload = json.loads(data.decode("utf-8"))
                if payload.get("type") == "sql_execution":
                    query = payload.get("query")
                    result = payload.get("result")
                    
                    # Inject into chat context
                    msg = (
                        f"USER EXECUTED SQL QUERY:\n"
                        f"Query: {query}\n"
                        f"Result: {json.dumps(result, indent=2)}\n\n"
                        f"Analyze this query and result. If it's correct, ask about optimization or edge cases. "
                        f"If incorrect, guide the user."
                    )
                    
                    self.session.chat_ctx.append(role="system", text=msg)
                    asyncio.create_task(self.session.generate_reply())
                
                elif payload.get("type") == "circuit_update":
                    nodes = payload.get("nodes")
                    edges = payload.get("edges")
                    
                    # Inject into chat context
                    # We summarize the circuit for the LLM
                    # e.g. "Circuit has 2 input switches (A, B), 1 AND gate, 1 Output Bulb. A is connected to AND input a..."
                    # For now, just dumping the JSON might be too much tokens, so let's summarize.
                    
                    summary = f"Circuit Update: {len(nodes)} nodes, {len(edges)} edges.\n"
                    for n in nodes:
                        summary += f"- Node {n.get('id')} ({n.get('type')}): value={n.get('data', {}).get('value')}\n"
                    
                    msg = (
                        f"USER UPDATED DIGITAL LOGIC CIRCUIT:\n"
                        f"{summary}\n\n"
                        f"Observe the user's circuit building process. If they are stuck, offer a hint. "
                        f"If they have completed a valid circuit for the problem (e.g. Adder), congratulate them."
                    )
                    
                    # Only reply if it seems significant or if we haven't spoken in a while?
                    # For now, let's just update context so the agent knows, but NOT trigger a reply immediately 
                    # to avoid spamming the user while they drag nodes.
                    # Unless the user asks "Is this correct?"
                    
                    self.session.chat_ctx.append(role="system", text=msg)
                    
            except Exception as e:
                logger.error(f"Error handling data message: {e}")

        self.session.generate_reply()

    async def _fetch_profile(self) -> Optional[dict]:
        """Fetch user profile from backend"""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{BACKEND_URL}/api/profile/{self.user_id}",
                    headers={"X-Agent-Secret": AGENT_SECRET},
                    timeout=5.0,
                )
                
                if response.status_code == 200:
                    return response.json()
                return None
        except Exception as e:
            logger.error(f"Error fetching profile: {e}")
            return None

    @function_tool
    async def evaluate_answer(
        self,
        context: RunContext[InterviewData],
        question: str,
        user_answer: str,
        rating: int,
        feedback: str,
    ):
        """Evaluate the user's answer to a technical question.
        
        Args:
            question: The question that was asked
            user_answer: The user's response (summarized)
            rating: Score from 1-10
            feedback: Brief feedback on the answer
        """
        # Store the interaction
        interaction = {
            "question": question,
            "answer": user_answer,
            "rating": rating,
            "feedback": feedback
        }
        context.userdata.questions_asked.append(interaction)
        context.userdata.score += rating
        
        logger.info(f"Evaluated answer: {rating}/10. Feedback: {feedback}")
        
        return f"I've noted that. {feedback}"

    @function_tool
    async def end_interview(self, context: RunContext[InterviewData], summary: str):
        """End the interview session and save results.
        
        Args:
            summary: Overall summary of the candidate's performance
        """
        logger.info("Ending interview...")
        
        # Calculate final score (simple average for now)
        total_questions = len(context.userdata.questions_asked)
        final_score = 0
        if total_questions > 0:
            final_score = int((context.userdata.score / (total_questions * 10)) * 100)
            
        # Save to backend
        await self._save_interview_result(context.userdata, final_score, summary)
        
        await self.session.generate_reply(
            instructions=(
                f"Thank the candidate for their time. Summarize their performance: {summary}. "
                f"Tell them their final score is {final_score}%. "
                "Wish them luck in their future endeavors and disconnect."
            ),
            allow_interruptions=False,
        )

    async def _save_interview_result(self, data: InterviewData, score: int, summary: str):
        """Save interview results to the core backend API"""
        try:
            payload = {
                "userId": self.user_id,
                "topic": self.topic,
                "score": score,
                "summary": summary,
                "details": data.questions_asked
            }
            
            headers = {
                "Content-Type": "application/json",
                "X-Agent-Secret": AGENT_SECRET,
            }
            
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{BACKEND_URL}/api/interview/save", # We need to create this endpoint
                    json=payload,
                    headers=headers,
                    timeout=10.0,
                )
                
                if response.status_code == 200:
                    logger.info("Interview results saved successfully")
                else:
                    logger.error(f"Failed to save interview: {response.status_code} - {response.text}")
                    
        except Exception as e:
            logger.error(f"Error saving interview to backend: {e}")

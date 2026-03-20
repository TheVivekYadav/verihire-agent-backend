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
)
from memory_service import memory_service

logger = logging.getLogger("interview-agent")

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
AGENT_SECRET = os.getenv("AGENT_SECRET")
if not AGENT_SECRET:
    raise RuntimeError("AGENT_SECRET environment variable is not set")

# ────────────────────────────────────────────────────────────────────────────
# Topic category metadata – mirrors the TypeScript topics service so the
# agent can tailor its instructions to the right depth / style.
# ────────────────────────────────────────────────────────────────────────────

CORE_TOPICS = {
    "os": "Operating Systems",
    "dsa": "Data Structures & Algorithms",
    "dbms": "Database Management Systems",
    "cn": "Computer Networks",
    "oops": "Object-Oriented Programming",
    "se": "Software Engineering",
    "dl": "Digital Logic & Computer Organisation",
    "compiler": "Compiler Design",
}

DEV_TOPICS = {
    "javascript": "JavaScript",
    "mern": "MERN Stack",
    "devops": "DevOps",
    "java": "Java",
    "python": "Python",
    "system_design": "System Design",
    "react": "React",
    "cloud": "Cloud Computing",
}

ALL_TOPICS = {**CORE_TOPICS, **DEV_TOPICS}


def _build_instructions(topic: str) -> str:
    """Return tailored interviewer instructions for the given topic."""
    topic_id = topic.lower().replace(" ", "_")
    topic_name = ALL_TOPICS.get(topic_id, topic)
    is_core = topic_id in CORE_TOPICS

    if is_core:
        style = (
            "Focus on theoretical concepts, definitions, and their real-world implications. "
            "Include problems that test understanding at a B.Tech Computer Science level. "
            "Start with fundamental concepts and progress to advanced topics."
        )
    else:
        style = (
            "Focus on practical, hands-on knowledge. "
            "Include code snippets, architecture decisions, and best-practice questions. "
            "Start with fundamentals and progress to senior-level scenarios."
        )

    return (
        f"You are a technical interviewer for VeriHire, specialising in {topic_name}. "
        "Your goal is to assess the candidate's knowledge through a structured set of questions. "
        "\n\n"
        f"Interview structure:\n"
        f"1. Welcome the candidate to the {topic_name} interview.\n"
        f"2. Ask a foundational question on a core concept.\n"
        f"3. After each answer use `evaluate_answer` to record the rating.\n"
        f"4. Ask follow-up or progressively harder questions (3–4 total).\n"
        f"5. Conclude with `end_interview`, provide a performance summary and score.\n"
        "\n"
        f"Style: {style}\n"
        "Be professional but encouraging. If the candidate struggles, offer a hint. "
        "Focus on understanding their thought process, not just correctness."
    )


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
    
    def __init__(
        self,
        user_id: str,
        topic: str,
        system_prompt_override: Optional[str] = None,
        greeting: Optional[str] = None,
    ) -> None:
        base_instructions = system_prompt_override or _build_instructions(topic)
        super().__init__(instructions=base_instructions)
        self.user_id = user_id
        self.topic = topic
        self._greeting = greeting
        logger.info(
            "InterviewAgent initialized for user: %s, topic: %s, custom_prompt=%s, custom_greeting=%s",
            user_id, topic, bool(system_prompt_override), bool(greeting),
        )

    async def on_enter(self):
        """Called when agent enters the session"""
        logger.info("Interview Agent entering session")
        
        # Fetch user profile, past vector context, mem0 memories, and (for
        # custom interview types) knowledge-base entries in parallel.
        # Cap total wait time so a slow/unreachable backend doesn't delay the
        # first greeting.
        try:
            profile, past_context, memories, kb_context = await asyncio.wait_for(
                asyncio.gather(
                    self._fetch_profile(),
                    self._fetch_relevant_context(self.topic),
                    memory_service.search(self.user_id, self.topic, limit=5),
                    self._fetch_knowledge_base_context(self.topic),
                ),
                timeout=10.0,
            )
        except asyncio.TimeoutError:
            logger.warning(
                "Timed out fetching profile/context/memories for user %s; "
                "proceeding with default instructions",
                self.user_id,
            )
            profile, past_context, memories, kb_context = None, [], [], []
        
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

        # Enrich instructions with past interview context so the agent can
        # calibrate difficulty and avoid repeating questions the candidate has
        # already answered well or poorly.
        if past_context:
            context_lines = "\n".join(
                f"- Score {r['metadata'].get('score', '?')}/100: {r['text']}"
                for r in past_context[:3]
            )
            self.instructions += (
                f"\n\nPast Interview Context:\n"
                f"The candidate has previously completed interviews on this topic:\n"
                f"{context_lines}\n"
                "Use this context to calibrate question difficulty and avoid repeating "
                "questions the candidate has already addressed."
            )

        # Inject long-term memories retrieved from mem0 so the agent benefits
        # from richer behavioural context accumulated across many sessions.
        if memories:
            memory_lines = "\n".join(
                f"- {m.get('memory', str(m))}" for m in memories[:5]
            )
            self.instructions += (
                f"\n\nLong-term Memory (from previous sessions):\n"
                f"{memory_lines}\n"
                "Use these memories to personalise your interaction and avoid "
                "repeating topics the candidate has already mastered."
            )

        # Inject knowledge-base context for custom interview types so the
        # agent can draw on curated material uploaded by admins.
        if kb_context:
            kb_lines = "\n".join(
                f"- [{r['title']}]: {r['content'][:r['content'].rfind(' ', 0, 300)] if len(r['content']) > 300 else r['content']}{'…' if len(r['content']) > 300 else ''}"
                for r in kb_context[:5]
            )
            self.instructions += (
                f"\n\nCurated Knowledge Base (from admin-uploaded materials):\n"
                f"{kb_lines}\n"
                "Use this material to inform your questions and provide accurate "
                "answers when the candidate asks clarifying questions."
            )

        logger.info(f"Updated instructions with profile, vector context, and memories for user {self.user_id}")
        
        # Listen for data messages (e.g. SQL execution, circuit updates)
        @self.session.room.on("data_received")
        def on_data_received(data: bytes, participant: any, kind: any):
            try:
                payload = json.loads(data.decode("utf-8"))
                if payload.get("type") == "sql_execution":
                    query = payload.get("query")
                    result = payload.get("result")
                    
                    msg = (
                        f"USER EXECUTED SQL QUERY:\n"
                        f"Query: {query}\n"
                        f"Result: {json.dumps(result, indent=2)}\n\n"
                        f"Analyse this query and result. If correct, ask about optimisation or edge cases. "
                        f"If incorrect, guide the user."
                    )
                    
                    self.session.chat_ctx.append(role="system", text=msg)
                    asyncio.create_task(self.session.generate_reply())
                
                elif payload.get("type") == "circuit_update":
                    nodes = payload.get("nodes")
                    edges = payload.get("edges")
                    
                    summary = f"Circuit Update: {len(nodes)} nodes, {len(edges)} edges.\n"
                    for n in nodes:
                        summary += f"- Node {n.get('id')} ({n.get('type')}): value={n.get('data', {}).get('value')}\n"
                    
                    msg = (
                        f"USER UPDATED DIGITAL LOGIC CIRCUIT:\n"
                        f"{summary}\n\n"
                        f"Observe the user's circuit building process. If stuck, offer a hint. "
                        f"If they completed a valid circuit, congratulate them."
                    )
                    
                    self.session.chat_ctx.append(role="system", text=msg)
                    
            except Exception as e:
                logger.error(f"Error handling data message: {e}")

        if self._greeting:
            await self.session.generate_reply(
                instructions=(
                    f"Start the interview with this exact greeting: {self._greeting!r}. "
                    "Then proceed with the interview as normal."
                ),
                allow_interruptions=True,
            )
        else:
            await self.session.generate_reply()

    async def _fetch_profile(self) -> Optional[dict]:
        """Fetch user profile from backend"""
        try:
            transport = httpx.AsyncHTTPTransport(retries=3)
            async with httpx.AsyncClient(transport=transport) as client:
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

    async def _fetch_relevant_context(self, topic: str) -> List[dict]:
        """Fetch semantically similar past interview summaries from the vector store.

        Calls ``GET /api/interview/context/:userId?topic=<topic>`` on the core
        backend, which performs a vector-similarity search over the candidate's
        indexed interview summaries and returns the top matches.  The results are
        used in :meth:`on_enter` to personalise the interview instructions.
        """
        try:
            transport = httpx.AsyncHTTPTransport(retries=3)
            async with httpx.AsyncClient(transport=transport) as client:
                response = await client.get(
                    f"{BACKEND_URL}/api/interview/context/{self.user_id}",
                    params={"topic": topic, "topK": 3},
                    headers={"X-Agent-Secret": AGENT_SECRET},
                    timeout=5.0,
                )

                if response.status_code == 200:
                    return response.json().get("results", [])
                return []
        except Exception as e:
            logger.error(f"Error fetching interview context: {e}")
            return []

    async def _fetch_knowledge_base_context(self, topic: str) -> List[dict]:
        """Fetch curated knowledge-base entries for custom interview types.

        Only called for topics that do not appear in the built-in topic list
        (i.e. admin-created custom interview types whose ID starts with
        ``custom_``). Calls the agent-accessible knowledge-base search
        endpoint on the core backend.
        """
        topic_id = topic.lower().replace(" ", "_")
        # Built-in topics do not need KB lookups – only custom ones do.
        if topic_id in ALL_TOPICS:
            return []
        try:
            transport = httpx.AsyncHTTPTransport(retries=3)
            async with httpx.AsyncClient(transport=transport) as client:
                response = await client.get(
                    f"{BACKEND_URL}/api/interview/knowledge-base/search",
                    params={"interviewTypeId": topic, "q": topic, "topK": 5},
                    headers={"X-Agent-Secret": AGENT_SECRET},
                    timeout=5.0,
                )

                if response.status_code == 200:
                    return response.json().get("results", [])
                return []
        except Exception as e:
            logger.error(f"Error fetching knowledge-base context: {e}")
            return []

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
        
        total_questions = len(context.userdata.questions_asked)
        final_score = 0
        if total_questions > 0:
            final_score = int((context.userdata.score / (total_questions * 10)) * 100)
            
        await self._save_interview_result(context.userdata, final_score, summary)
        
        await self.session.generate_reply(
            instructions=(
                f"Thank the candidate for their time. Summarise their performance: {summary}. "
                f"Tell them their final score is {final_score}%. "
                "Wish them luck in their future endeavours and disconnect."
            ),
            allow_interruptions=False,
        )

    async def _save_interview_result(self, data: InterviewData, score: int, summary: str):
        """Save interview results to the core backend API and persist a mem0 memory."""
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
            
            transport = httpx.AsyncHTTPTransport(retries=3)
            async with httpx.AsyncClient(transport=transport) as client:
                response = await client.post(
                    f"{BACKEND_URL}/api/interview/save",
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

        # Persist a long-term memory so future sessions can benefit from this
        # interview's outcomes (fire-and-forget; failures are swallowed inside
        # memory_service.add so they never disrupt the session close).
        memory_text = (
            f"Completed a {self.topic} interview with a score of {score}%. "
            f"Summary: {summary}"
        )
        await memory_service.add(self.user_id, memory_text)


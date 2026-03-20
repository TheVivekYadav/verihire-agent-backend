"""
Tests for vivek/interview_agent.py

InterviewAgent and its helper functions are unit-tested with all external
I/O (HTTP calls, LiveKit session) replaced by mocks so the suite runs
without any network access or a running backend.
"""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch, PropertyMock

from livekit.agents import RunContext
from interview_agent import (
    InterviewAgent,
    InterviewData,
    _build_instructions,
    ALL_TOPICS,
    CORE_TOPICS,
    DEV_TOPICS,
)


# ---------------------------------------------------------------------------
# _build_instructions
# ---------------------------------------------------------------------------

class TestBuildInstructions:
    """Unit tests for the instructions builder helper."""

    def test_core_topic_mentions_theoretical(self):
        instructions = _build_instructions("os")
        assert "Operating Systems" in instructions
        assert "theoretical" in instructions.lower() or "concepts" in instructions.lower()

    def test_dev_topic_mentions_practical(self):
        instructions = _build_instructions("react")
        assert "React" in instructions
        assert "practical" in instructions.lower() or "hands-on" in instructions.lower()

    def test_unknown_topic_uses_raw_topic_name(self):
        """An unknown topic id should still produce instructions with the raw name."""
        instructions = _build_instructions("blockchain")
        assert "blockchain" in instructions.lower()

    def test_topic_name_resolved_from_all_topics(self):
        """Topic ids in ALL_TOPICS should be expanded to their full name."""
        for topic_id, topic_name in ALL_TOPICS.items():
            instructions = _build_instructions(topic_id)
            assert topic_name in instructions, (
                f"Expected topic name '{topic_name}' in instructions for id '{topic_id}'"
            )

    def test_instructions_contain_evaluate_answer_tool_reference(self):
        instructions = _build_instructions("python")
        assert "evaluate_answer" in instructions

    def test_instructions_contain_end_interview_tool_reference(self):
        instructions = _build_instructions("dsa")
        assert "end_interview" in instructions


# ---------------------------------------------------------------------------
# InterviewAgent fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def mock_context():
    ctx = MagicMock(spec=RunContext)
    ctx.userdata = InterviewData(topic="python")
    return ctx


@pytest.fixture
def agent():
    with patch("interview_agent.logger"):
        return InterviewAgent(user_id="test_user_42", topic="python")


# ---------------------------------------------------------------------------
# Initialisation
# ---------------------------------------------------------------------------

class TestInterviewAgentInit:
    def test_user_id_stored(self, agent):
        assert agent.user_id == "test_user_42"

    def test_topic_stored(self, agent):
        assert agent.topic == "python"

    def test_instructions_include_topic_name(self, agent):
        assert "Python" in agent.instructions


# ---------------------------------------------------------------------------
# evaluate_answer
# ---------------------------------------------------------------------------

class TestEvaluateAnswer:
    @pytest.mark.asyncio
    async def test_records_interaction_in_userdata(self, agent, mock_context):
        await agent.evaluate_answer(
            mock_context,
            question="What is a decorator?",
            user_answer="A function wrapper",
            rating=8,
            feedback="Good explanation",
        )
        assert len(mock_context.userdata.questions_asked) == 1
        interaction = mock_context.userdata.questions_asked[0]
        assert interaction["question"] == "What is a decorator?"
        assert interaction["rating"] == 8

    @pytest.mark.asyncio
    async def test_accumulates_score(self, agent, mock_context):
        await agent.evaluate_answer(
            mock_context, question="Q1", user_answer="A1", rating=7, feedback="OK"
        )
        await agent.evaluate_answer(
            mock_context, question="Q2", user_answer="A2", rating=5, feedback="Average"
        )
        assert mock_context.userdata.score == 12

    @pytest.mark.asyncio
    async def test_returns_feedback_in_response(self, agent, mock_context):
        result = await agent.evaluate_answer(
            mock_context, question="Q", user_answer="A", rating=9, feedback="Excellent"
        )
        assert "Excellent" in result


# ---------------------------------------------------------------------------
# end_interview
# ---------------------------------------------------------------------------

class TestEndInterview:
    @pytest.mark.asyncio
    async def test_saves_result_and_generates_reply(self, agent, mock_context):
        agent._save_interview_result = AsyncMock()

        with patch(
            "interview_agent.InterviewAgent.session",
            new_callable=PropertyMock,
        ) as mock_session_prop:
            mock_session = MagicMock()
            mock_session.generate_reply = AsyncMock()
            mock_session_prop.return_value = mock_session

            await agent.end_interview(mock_context, summary="Great performance")

        agent._save_interview_result.assert_called_once()
        mock_session.generate_reply.assert_called_once()

    @pytest.mark.asyncio
    async def test_final_score_is_percentage(self, agent, mock_context):
        """score should be 0-100 percentage derived from individual ratings."""
        mock_context.userdata.questions_asked = [
            {"question": "Q1", "answer": "A1", "rating": 10, "feedback": ""},
            {"question": "Q2", "answer": "A2", "rating": 10, "feedback": ""},
        ]
        mock_context.userdata.score = 20

        captured_score: list[int] = []

        async def capture(data, score, summary):
            captured_score.append(score)

        agent._save_interview_result = capture

        with patch(
            "interview_agent.InterviewAgent.session",
            new_callable=PropertyMock,
        ) as mock_session_prop:
            mock_session = MagicMock()
            mock_session.generate_reply = AsyncMock()
            mock_session_prop.return_value = mock_session

            await agent.end_interview(mock_context, summary="Perfect score")

        assert captured_score == [100]

    @pytest.mark.asyncio
    async def test_score_is_zero_when_no_questions(self, agent, mock_context):
        """If no questions were asked the final score should be 0."""
        captured: list[int] = []

        async def capture(data, score, summary):
            captured.append(score)

        agent._save_interview_result = capture

        with patch(
            "interview_agent.InterviewAgent.session",
            new_callable=PropertyMock,
        ) as mock_session_prop:
            mock_session = MagicMock()
            mock_session.generate_reply = AsyncMock()
            mock_session_prop.return_value = mock_session

            await agent.end_interview(mock_context, summary="No questions")

        assert captured == [0]


# ---------------------------------------------------------------------------
# _fetch_profile
# ---------------------------------------------------------------------------

class TestFetchProfile:
    @pytest.mark.asyncio
    async def test_returns_profile_on_200(self, agent):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"name": "Alice", "skills": ["Python"]}

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_response)

        with patch("interview_agent.httpx.AsyncClient") as MockClient:
            MockClient.return_value.__aenter__ = AsyncMock(return_value=mock_client)
            MockClient.return_value.__aexit__ = AsyncMock(return_value=False)

            profile = await agent._fetch_profile()

        assert profile == {"name": "Alice", "skills": ["Python"]}

    @pytest.mark.asyncio
    async def test_returns_none_on_non_200(self, agent):
        mock_response = MagicMock()
        mock_response.status_code = 404

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_response)

        with patch("interview_agent.httpx.AsyncClient") as MockClient:
            MockClient.return_value.__aenter__ = AsyncMock(return_value=mock_client)
            MockClient.return_value.__aexit__ = AsyncMock(return_value=False)

            profile = await agent._fetch_profile()

        assert profile is None

    @pytest.mark.asyncio
    async def test_returns_none_on_network_error(self, agent):
        with patch("interview_agent.httpx.AsyncClient") as MockClient:
            MockClient.return_value.__aenter__ = AsyncMock(
                side_effect=Exception("Network error")
            )
            MockClient.return_value.__aexit__ = AsyncMock(return_value=False)

            profile = await agent._fetch_profile()

        assert profile is None


# ---------------------------------------------------------------------------
# _save_interview_result
# ---------------------------------------------------------------------------

class TestSaveInterviewResult:
    @pytest.mark.asyncio
    async def test_posts_to_backend_on_success(self, agent):
        mock_response = MagicMock()
        mock_response.status_code = 200

        mock_client = AsyncMock()
        mock_client.post = AsyncMock(return_value=mock_response)

        with patch("interview_agent.httpx.AsyncClient") as MockClient:
            MockClient.return_value.__aenter__ = AsyncMock(return_value=mock_client)
            MockClient.return_value.__aexit__ = AsyncMock(return_value=False)

            await agent._save_interview_result(InterviewData(), 80, "Good performance")

        mock_client.post.assert_called_once()
        call_kwargs = mock_client.post.call_args
        payload = call_kwargs.kwargs.get("json") or call_kwargs.args[1]
        assert payload["userId"] == "test_user_42"
        assert payload["score"] == 80

    @pytest.mark.asyncio
    async def test_handles_network_error_gracefully(self, agent):
        with patch("interview_agent.httpx.AsyncClient") as MockClient:
            MockClient.return_value.__aenter__ = AsyncMock(
                side_effect=Exception("connection refused")
            )
            MockClient.return_value.__aexit__ = AsyncMock(return_value=False)

            # Should not raise
            await agent._save_interview_result(InterviewData(), 50, "Summary")


# ---------------------------------------------------------------------------
# _fetch_relevant_context
# ---------------------------------------------------------------------------

class TestFetchRelevantContext:
    @pytest.mark.asyncio
    async def test_returns_results_on_200(self, agent):
        past = [{"id": "interview:abc", "score": 0.9, "text": "Solid Python knowledge", "metadata": {"score": 85}}]
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"topic": "python", "results": past}

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_response)

        with patch("interview_agent.httpx.AsyncClient") as MockClient:
            MockClient.return_value.__aenter__ = AsyncMock(return_value=mock_client)
            MockClient.return_value.__aexit__ = AsyncMock(return_value=False)

            results = await agent._fetch_relevant_context("python")

        assert results == past

    @pytest.mark.asyncio
    async def test_returns_empty_list_on_non_200(self, agent):
        mock_response = MagicMock()
        mock_response.status_code = 404

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_response)

        with patch("interview_agent.httpx.AsyncClient") as MockClient:
            MockClient.return_value.__aenter__ = AsyncMock(return_value=mock_client)
            MockClient.return_value.__aexit__ = AsyncMock(return_value=False)

            results = await agent._fetch_relevant_context("python")

        assert results == []

    @pytest.mark.asyncio
    async def test_returns_empty_list_on_network_error(self, agent):
        with patch("interview_agent.httpx.AsyncClient") as MockClient:
            MockClient.return_value.__aenter__ = AsyncMock(
                side_effect=Exception("connection refused")
            )
            MockClient.return_value.__aexit__ = AsyncMock(return_value=False)

            results = await agent._fetch_relevant_context("python")

        assert results == []

    @pytest.mark.asyncio
    async def test_calls_correct_endpoint_with_topic_param(self, agent):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"topic": "dsa", "results": []}

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_response)

        with patch("interview_agent.httpx.AsyncClient") as MockClient:
            MockClient.return_value.__aenter__ = AsyncMock(return_value=mock_client)
            MockClient.return_value.__aexit__ = AsyncMock(return_value=False)

            await agent._fetch_relevant_context("dsa")

        call_kwargs = mock_client.get.call_args
        url = call_kwargs.args[0] if call_kwargs.args else call_kwargs.kwargs.get("url", "")
        params = call_kwargs.kwargs.get("params", {})
        assert f"/api/interview/context/{agent.user_id}" in url
        assert params.get("topic") == "dsa"


# ---------------------------------------------------------------------------
# _build_transcript
# ---------------------------------------------------------------------------

class TestBuildTranscript:
    def _make_session_with_messages(self, messages):
        """Return a mock ``agent.session`` whose ``chat_ctx.messages()`` yields *messages*."""
        from livekit.agents.llm.chat_context import ChatContext
        ctx = ChatContext()
        for role, text in messages:
            ctx.add_message(role=role, content=text)

        mock_session = MagicMock()
        mock_session.chat_ctx = ctx
        return mock_session

    def test_returns_user_and_assistant_turns(self, agent):
        with patch(
            "interview_agent.InterviewAgent.session",
            new_callable=PropertyMock,
        ) as prop:
            prop.return_value = self._make_session_with_messages([
                ("assistant", "Welcome to the interview!"),
                ("user", "Hi, I am ready."),
                ("system", "System instruction – should be excluded."),
                ("assistant", "Great. First question: what is a closure?"),
                ("user", "A closure captures variables from its enclosing scope."),
            ])
            transcript = agent._build_transcript()

        assert len(transcript) == 4
        assert transcript[0]["role"] == "assistant"
        assert transcript[1]["role"] == "user"
        assert transcript[2]["role"] == "assistant"
        assert transcript[3]["role"] == "user"

    def test_excludes_empty_messages(self, agent):
        from livekit.agents.llm.chat_context import ChatContext
        ctx = ChatContext()
        ctx.add_message(role="user", content="  ")          # whitespace only
        ctx.add_message(role="assistant", content="Hello")  # kept

        mock_session = MagicMock()
        mock_session.chat_ctx = ctx

        with patch(
            "interview_agent.InterviewAgent.session",
            new_callable=PropertyMock,
        ) as prop:
            prop.return_value = mock_session
            transcript = agent._build_transcript()

        assert len(transcript) == 1
        assert transcript[0]["role"] == "assistant"

    def test_returns_empty_list_on_error(self, agent):
        """If ``chat_ctx.messages()`` raises, _build_transcript should return []."""
        broken_ctx = MagicMock()
        broken_ctx.messages.side_effect = RuntimeError("boom")
        mock_session = MagicMock()
        mock_session.chat_ctx = broken_ctx

        with patch(
            "interview_agent.InterviewAgent.session",
            new_callable=PropertyMock,
        ) as prop:
            prop.return_value = mock_session
            transcript = agent._build_transcript()

        assert transcript == []

    def test_each_turn_has_required_keys(self, agent):
        with patch(
            "interview_agent.InterviewAgent.session",
            new_callable=PropertyMock,
        ) as prop:
            prop.return_value = self._make_session_with_messages([
                ("user", "Hello"),
                ("assistant", "Hi"),
            ])
            transcript = agent._build_transcript()

        for turn in transcript:
            assert "role" in turn
            assert "text" in turn
            assert "ts" in turn
            assert turn["role"] in ("user", "assistant")

    @pytest.mark.asyncio
    async def test_save_includes_transcript_in_payload(self, agent):
        """_save_interview_result should include transcript in the POST body."""
        with patch(
            "interview_agent.InterviewAgent.session",
            new_callable=PropertyMock,
        ) as prop:
            from livekit.agents.llm.chat_context import ChatContext
            ctx = ChatContext()
            ctx.add_message(role="assistant", content="Question?")
            ctx.add_message(role="user", content="Answer!")
            mock_session = MagicMock()
            mock_session.chat_ctx = ctx
            prop.return_value = mock_session

            mock_response = MagicMock()
            mock_response.status_code = 200
            mock_client = AsyncMock()
            mock_client.post = AsyncMock(return_value=mock_response)

            with patch("interview_agent.httpx.AsyncClient") as MockClient:
                MockClient.return_value.__aenter__ = AsyncMock(return_value=mock_client)
                MockClient.return_value.__aexit__ = AsyncMock(return_value=False)
                await agent._save_interview_result(InterviewData(), 75, "Good")

        call_kwargs = mock_client.post.call_args
        payload = call_kwargs.kwargs.get("json") or call_kwargs.args[1]
        assert "transcript" in payload
        assert isinstance(payload["transcript"], list)
        assert len(payload["transcript"]) == 2
        assert payload["transcript"][0]["role"] == "assistant"
        assert payload["transcript"][1]["role"] == "user"

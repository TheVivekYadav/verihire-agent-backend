import pytest
from unittest.mock import MagicMock, patch
from pipeline import parse_room_name, build_session, RoomKind, RoomInfo, LLM_MODEL, STT_MODEL, TTS_VOICE


class TestParseRoomName:
    """Unit tests for the room-name parsing utility."""

    # ------------------------------------------------------------------
    # Interview rooms
    # ------------------------------------------------------------------

    def test_interview_basic(self):
        info = parse_room_name("user123-interview-python")
        assert info.kind == RoomKind.INTERVIEW
        assert info.user_id == "user123"
        assert info.topic == "python"

    def test_interview_with_timestamp(self):
        info = parse_room_name("user123-interview-sql-1699000000")
        assert info.kind == RoomKind.INTERVIEW
        assert info.user_id == "user123"
        assert info.topic == "sql"

    def test_interview_composite_user_id(self):
        """User IDs that contain dashes should still be parsed correctly."""
        info = parse_room_name("org-user-interview-javascript-1699000000")
        assert info.kind == RoomKind.INTERVIEW
        assert info.topic == "javascript"

    def test_interview_topic_preserved_in_room_info(self):
        info = parse_room_name("alice-interview-databases")
        assert info.kind == RoomKind.INTERVIEW
        assert info.topic == "databases"

    # ------------------------------------------------------------------
    # Profile rooms
    # ------------------------------------------------------------------

    def test_profile_basic(self):
        info = parse_room_name("user123-profile")
        assert info.kind == RoomKind.PROFILE
        assert info.user_id == "user123"

    def test_profile_composite_user_id(self):
        info = parse_room_name("user-abc-profile")
        assert info.kind == RoomKind.PROFILE
        assert info.user_id == "user-abc"

    # ------------------------------------------------------------------
    # Fallback / unknown formats
    # ------------------------------------------------------------------

    def test_unknown_format_defaults_to_profile(self):
        info = parse_room_name("some-random-room")
        assert info.kind == RoomKind.PROFILE
        assert info.user_id == "some"

    def test_no_dash_defaults_to_profile_with_full_name(self):
        info = parse_room_name("plainroom")
        assert info.kind == RoomKind.PROFILE
        assert info.user_id == "plainroom"

    # ------------------------------------------------------------------
    # room_name is always preserved
    # ------------------------------------------------------------------

    def test_room_name_preserved_interview(self):
        room_name = "user123-interview-python"
        info = parse_room_name(room_name)
        assert info.room_name == room_name

    def test_room_name_preserved_profile(self):
        room_name = "user123-profile"
        info = parse_room_name(room_name)
        assert info.room_name == room_name

    # ------------------------------------------------------------------
    # Default topic
    # ------------------------------------------------------------------

    def test_profile_has_default_topic(self):
        info = parse_room_name("user123-profile")
        assert info.topic == "general"

    def test_unknown_room_has_default_topic(self):
        info = parse_room_name("abc-xyz")
        assert info.topic == "general"


# ---------------------------------------------------------------------------
# build_session – agent_config propagation
# ---------------------------------------------------------------------------

class TestBuildSession:
    """Tests for the build_session factory with optional agent_config."""

    def _make_vad(self):
        return MagicMock()

    def _interview_room(self):
        return RoomInfo(
            room_name="user1-interview-python",
            kind=RoomKind.INTERVIEW,
            user_id="user1",
            topic="python",
        )

    def _profile_room(self):
        return RoomInfo(
            room_name="user1-profile",
            kind=RoomKind.PROFILE,
            user_id="user1",
        )

    @patch("pipeline.openai.LLM")
    @patch("pipeline.deepgram.STT")
    @patch("pipeline.openai.TTS")
    @patch("pipeline.AgentSession")
    def test_interview_session_uses_default_models_when_no_config(
        self, mock_session_cls, mock_tts, mock_stt, mock_llm
    ):
        mock_session_cls.return_value.__class_getitem__ = MagicMock(return_value=MagicMock())
        build_session(self._interview_room(), self._make_vad(), agent_config=None)
        mock_llm.assert_called_once_with(model=LLM_MODEL)
        mock_stt.assert_called_once_with(model=STT_MODEL)
        mock_tts.assert_called_once_with(voice=TTS_VOICE)

    @patch("pipeline.openai.LLM")
    @patch("pipeline.deepgram.STT")
    @patch("pipeline.openai.TTS")
    @patch("pipeline.AgentSession")
    def test_interview_session_uses_custom_models_from_config(
        self, mock_session_cls, mock_tts, mock_stt, mock_llm
    ):
        mock_session_cls.return_value.__class_getitem__ = MagicMock(return_value=MagicMock())
        agent_config = {
            "llmModel": "gpt-4o",
            "sttModel": "nova-2",
            "ttsVoice": "shimmer",
        }
        build_session(self._interview_room(), self._make_vad(), agent_config=agent_config)
        mock_llm.assert_called_once_with(model="gpt-4o")
        mock_stt.assert_called_once_with(model="nova-2")
        mock_tts.assert_called_once_with(voice="shimmer")

    @patch("pipeline.InterviewAgent")
    @patch("pipeline.openai.LLM")
    @patch("pipeline.deepgram.STT")
    @patch("pipeline.openai.TTS")
    @patch("pipeline.AgentSession")
    def test_custom_instructions_forwarded_to_interview_agent(
        self, mock_session_cls, mock_tts, mock_stt, mock_llm, mock_agent_cls
    ):
        mock_session_cls.return_value.__class_getitem__ = MagicMock(return_value=MagicMock())
        custom = "You are a friendly HR interviewer."
        agent_config = {"customInstructions": custom}
        build_session(self._interview_room(), self._make_vad(), agent_config=agent_config)
        mock_agent_cls.assert_called_once_with(
            user_id="user1",
            topic="python",
            custom_instructions=custom,
        )

    @patch("pipeline.InterviewAgent")
    @patch("pipeline.openai.LLM")
    @patch("pipeline.deepgram.STT")
    @patch("pipeline.openai.TTS")
    @patch("pipeline.AgentSession")
    def test_no_custom_instructions_passes_none(
        self, mock_session_cls, mock_tts, mock_stt, mock_llm, mock_agent_cls
    ):
        mock_session_cls.return_value.__class_getitem__ = MagicMock(return_value=MagicMock())
        build_session(self._interview_room(), self._make_vad(), agent_config={})
        mock_agent_cls.assert_called_once_with(
            user_id="user1",
            topic="python",
            custom_instructions=None,
        )

    @patch("pipeline.ProfileBuilderAgent")
    @patch("pipeline.openai.LLM")
    @patch("pipeline.deepgram.STT")
    @patch("pipeline.openai.TTS")
    @patch("pipeline.AgentSession")
    def test_profile_session_uses_custom_models_from_config(
        self, mock_session_cls, mock_tts, mock_stt, mock_llm, mock_agent_cls
    ):
        mock_session_cls.return_value.__class_getitem__ = MagicMock(return_value=MagicMock())
        agent_config = {"llmModel": "gpt-4o", "ttsVoice": "nova"}
        build_session(self._profile_room(), self._make_vad(), agent_config=agent_config)
        mock_llm.assert_called_once_with(model="gpt-4o")
        mock_tts.assert_called_once_with(voice="nova")

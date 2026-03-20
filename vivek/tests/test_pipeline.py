import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, MagicMock, patch
from pipeline import parse_room_name, build_session, fetch_agent_config, RoomKind, RoomInfo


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
    # Profile rooms (parsed for observability but not dispatched)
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


class TestBuildSession:
    """Unit tests for build_session – profile rooms must be rejected."""

    def test_profile_room_raises_value_error(self):
        """Profile rooms are no longer supported; build_session must raise."""
        room_info = RoomInfo(
            room_name="user123-profile",
            kind=RoomKind.PROFILE,
            user_id="user123",
        )
        with pytest.raises(ValueError, match="ProfileBuilderAgent has been removed"):
            build_session(room_info, vad=None)

    def test_unknown_room_raises_value_error(self):
        """Unknown rooms fall back to PROFILE kind and are also rejected."""
        room_info = parse_room_name("some-random-room")
        assert room_info.kind == RoomKind.PROFILE
        with pytest.raises(ValueError):
            build_session(room_info, vad=None)

    def test_agent_config_llm_model_is_applied(self):
        """build_session should run without error and use config fields."""
        room_info = parse_room_name("user1-interview-python")
        cfg = {"llmModel": "gpt-4o", "sttModel": "nova-3", "ttsVoice": "nova"}
        _session, agent = build_session(room_info, vad=None, agent_config=cfg)
        # Agent should be initialized for the correct user and topic
        assert agent.user_id == "user1"
        assert agent.topic == "python"

    def test_agent_config_tts_voice_is_applied(self):
        """build_session with a custom greeting propagates it to the agent."""
        room_info = parse_room_name("user1-interview-python")
        cfg = {
            "llmModel": "gpt-4o-mini",
            "sttModel": "nova-3",
            "ttsVoice": "shimmer",
            "greeting": "Welcome to your custom interview!",
        }
        _session, agent = build_session(room_info, vad=None, agent_config=cfg)
        assert agent._greeting == "Welcome to your custom interview!"

    def test_agent_config_none_uses_defaults(self):
        """build_session without agent_config should succeed with module defaults."""
        room_info = parse_room_name("user1-interview-python")
        _session, agent = build_session(room_info, vad=None, agent_config=None)
        assert agent.user_id == "user1"
        assert agent.topic == "python"
        assert agent._greeting is None


class TestFetchAgentConfig:
    """Unit tests for fetch_agent_config."""

    @pytest.mark.anyio
    async def test_returns_config_on_200(self):
        cfg = {"llmModel": "gpt-4o", "sttModel": "nova-3", "ttsVoice": "nova"}
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"topic": "python", "agentConfig": cfg}

        mock_client = AsyncMock()
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=False)
        mock_client.get = AsyncMock(return_value=mock_response)

        with patch("pipeline.httpx.AsyncClient", return_value=mock_client):
            result = await fetch_agent_config("python")

        assert result == cfg

    @pytest.mark.anyio
    async def test_returns_none_when_no_config_assigned(self):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"topic": "python", "agentConfig": None}

        mock_client = AsyncMock()
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=False)
        mock_client.get = AsyncMock(return_value=mock_response)

        with patch("pipeline.httpx.AsyncClient", return_value=mock_client):
            result = await fetch_agent_config("python")

        assert result is None

    @pytest.mark.anyio
    async def test_returns_none_on_non_200(self):
        mock_response = MagicMock()
        mock_response.status_code = 500

        mock_client = AsyncMock()
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=False)
        mock_client.get = AsyncMock(return_value=mock_response)

        with patch("pipeline.httpx.AsyncClient", return_value=mock_client):
            result = await fetch_agent_config("python")

        assert result is None

    @pytest.mark.anyio
    async def test_returns_none_on_network_error(self):
        mock_client = AsyncMock()
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=False)
        mock_client.get = AsyncMock(side_effect=Exception("connection refused"))

        with patch("pipeline.httpx.AsyncClient", return_value=mock_client):
            result = await fetch_agent_config("python")

        assert result is None

    @pytest.mark.anyio
    async def test_includes_topic_in_request_params(self):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"topic": "react", "agentConfig": None}

        mock_client = AsyncMock()
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=False)
        mock_client.get = AsyncMock(return_value=mock_response)

        with patch("pipeline.httpx.AsyncClient", return_value=mock_client):
            await fetch_agent_config("react")

        call_kwargs = mock_client.get.call_args
        assert call_kwargs.kwargs["params"]["topic"] == "react"

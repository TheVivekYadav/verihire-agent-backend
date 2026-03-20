import pytest
from pipeline import parse_room_name, build_session, RoomKind, RoomInfo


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

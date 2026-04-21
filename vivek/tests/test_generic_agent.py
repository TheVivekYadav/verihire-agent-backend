from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from generic_agent import _build_dynamic_tools, _is_end_interview_tool


class MockResponse:
    def __init__(self, status_code: int, body: dict | None = None, text: str = ""):
        self.status_code = status_code
        self._body = body or {}
        self.text = text

    def json(self):
        return self._body


def _tool_config(name: str = "end_interview") -> list[dict]:
    return [
        {
            "name": name,
            "description": "End the interview.",
            "webhookUrl": "http://backend.test/api/webhooks/interview/end",
            "parameters": {
                "type": "object",
                "properties": {
                    "summary": {"type": "string"},
                },
            },
        }
    ]


async def _invoke_tool_with_response(tool, response: MockResponse):
    mock_client = AsyncMock()
    mock_client.post = AsyncMock(return_value=response)

    mock_context_manager = MagicMock()
    mock_context_manager.__aenter__ = AsyncMock(return_value=mock_client)
    mock_context_manager.__aexit__ = AsyncMock(return_value=False)

    with patch("dynamic_tools.httpx.AsyncClient", return_value=mock_context_manager):
        with patch("generic_agent._log_agent_event", new_callable=AsyncMock):
            return await tool._func(summary="Solid interview")


class TestEndInterviewCompletionFlag:
    def test_detects_end_interview_tool_names(self):
        assert _is_end_interview_tool("end_interview")
        assert _is_end_interview_tool("endInterview")
        assert _is_end_interview_tool("end-interview")
        assert not _is_end_interview_tool("knowledge_search")

    @pytest.mark.asyncio
    async def test_successful_end_interview_marks_completed(self):
        completed = False

        def mark_completed():
            nonlocal completed
            completed = True

        tools = _build_dynamic_tools(
            _tool_config("end_interview"),
            user_id="user_123",
            session_id="session_123",
            topic="python",
            on_interview_end_success=mark_completed,
        )

        result = await _invoke_tool_with_response(
            tools[0],
            MockResponse(200, {"message": "Interview saved successfully"}),
        )

        assert result == "Interview saved successfully"
        assert completed is True

    @pytest.mark.asyncio
    async def test_failed_end_interview_does_not_mark_completed(self):
        completed = False

        def mark_completed():
            nonlocal completed
            completed = True

        tools = _build_dynamic_tools(
            _tool_config("endInterview"),
            user_id="user_123",
            session_id="session_123",
            topic="python",
            on_interview_end_success=mark_completed,
        )

        result = await _invoke_tool_with_response(
            tools[0],
            MockResponse(500, text="backend failed"),
        )

        assert result == "Error: 500 backend failed"
        assert completed is False

    @pytest.mark.asyncio
    async def test_other_successful_tool_does_not_mark_completed(self):
        completed = False

        def mark_completed():
            nonlocal completed
            completed = True

        tools = _build_dynamic_tools(
            _tool_config("knowledge_search"),
            user_id="user_123",
            session_id="session_123",
            topic="python",
            on_interview_end_success=mark_completed,
        )

        await _invoke_tool_with_response(tools[0], MockResponse(200, {"message": "Found context"}))

        assert completed is False

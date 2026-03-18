"""
Tests for vivek/memory_service.py

All external dependencies (mem0 Memory / MemoryClient) are mocked so the
suite runs without network access, a running Qdrant instance, or a valid
OpenAI API key.
"""
import asyncio
import importlib
import sys
from types import ModuleType
from unittest.mock import AsyncMock, MagicMock, patch

import pytest


# ---------------------------------------------------------------------------
# Helpers – reload memory_service with a clean module state
# ---------------------------------------------------------------------------

def _reload_memory_service() -> ModuleType:
    """Force a fresh import of memory_service (resets the module-level singleton)."""
    if "memory_service" in sys.modules:
        del sys.modules["memory_service"]
    import memory_service as ms
    return ms


# ---------------------------------------------------------------------------
# _normalise_results
# ---------------------------------------------------------------------------

class TestNormaliseResults:
    """Unit tests for the private _normalise_results helper."""

    def setup_method(self):
        self.ms = _reload_memory_service()

    def test_plain_list_of_dicts_returned_as_is(self):
        raw = [{"memory": "fact A"}, {"memory": "fact B"}]
        assert self.ms._normalise_results(raw) == raw

    def test_dict_with_results_key_unwrapped(self):
        raw = {"results": [{"memory": "fact A"}]}
        result = self.ms._normalise_results(raw)
        assert result == [{"memory": "fact A"}]

    def test_non_dict_items_wrapped(self):
        raw = ["plain string memory"]
        result = self.ms._normalise_results(raw)
        assert result == [{"memory": "plain string memory"}]

    def test_empty_list_returns_empty_list(self):
        assert self.ms._normalise_results([]) == []

    def test_non_list_non_dict_returns_empty_list(self):
        assert self.ms._normalise_results(None) == []
        assert self.ms._normalise_results(42) == []

    def test_dict_without_results_key_returns_empty_list(self):
        assert self.ms._normalise_results({"other": "value"}) == []


# ---------------------------------------------------------------------------
# MemoryService.add
# ---------------------------------------------------------------------------

class TestMemoryServiceAdd:
    """Tests for MemoryService.add()."""

    @pytest.mark.asyncio
    async def test_add_calls_mem0_add(self):
        ms = _reload_memory_service()
        mock_mem = MagicMock()
        mock_mem.add = MagicMock(return_value=None)

        with patch.object(ms, "_get_mem0", return_value=mock_mem):
            with patch("asyncio.to_thread", new_callable=AsyncMock) as mock_to_thread:
                await ms.memory_service.add("user_1", "Scored 80% in Python")
                mock_to_thread.assert_called_once_with(
                    mock_mem.add, "Scored 80% in Python", user_id="user_1"
                )

    @pytest.mark.asyncio
    async def test_add_is_noop_when_mem0_unavailable(self):
        ms = _reload_memory_service()
        with patch.object(ms, "_get_mem0", return_value=None):
            # Should not raise
            await ms.memory_service.add("user_1", "some memory")

    @pytest.mark.asyncio
    async def test_add_swallows_exceptions(self):
        ms = _reload_memory_service()
        mock_mem = MagicMock()

        with patch.object(ms, "_get_mem0", return_value=mock_mem):
            with patch("asyncio.to_thread", new_callable=AsyncMock, side_effect=RuntimeError("qdrant down")):
                # Should not raise
                await ms.memory_service.add("user_1", "some memory")


# ---------------------------------------------------------------------------
# MemoryService.search
# ---------------------------------------------------------------------------

class TestMemoryServiceSearch:
    """Tests for MemoryService.search()."""

    @pytest.mark.asyncio
    async def test_search_returns_normalised_results(self):
        ms = _reload_memory_service()
        mock_mem = MagicMock()
        raw_response = [{"memory": "Strong on decorators"}, {"memory": "Weak on threading"}]

        with patch.object(ms, "_get_mem0", return_value=mock_mem):
            with patch("asyncio.to_thread", new_callable=AsyncMock, return_value=raw_response):
                results = await ms.memory_service.search("user_1", "Python decorators")

        assert results == raw_response

    @pytest.mark.asyncio
    async def test_search_returns_empty_list_when_mem0_unavailable(self):
        ms = _reload_memory_service()
        with patch.object(ms, "_get_mem0", return_value=None):
            results = await ms.memory_service.search("user_1", "Python")
        assert results == []

    @pytest.mark.asyncio
    async def test_search_returns_empty_list_on_exception(self):
        ms = _reload_memory_service()
        mock_mem = MagicMock()

        with patch.object(ms, "_get_mem0", return_value=mock_mem):
            with patch("asyncio.to_thread", new_callable=AsyncMock, side_effect=RuntimeError("timeout")):
                results = await ms.memory_service.search("user_1", "Python")

        assert results == []

    @pytest.mark.asyncio
    async def test_search_unwraps_dict_response(self):
        ms = _reload_memory_service()
        mock_mem = MagicMock()
        raw_response = {"results": [{"memory": "fact A"}]}

        with patch.object(ms, "_get_mem0", return_value=mock_mem):
            with patch("asyncio.to_thread", new_callable=AsyncMock, return_value=raw_response):
                results = await ms.memory_service.search("user_1", "Python")

        assert results == [{"memory": "fact A"}]

    @pytest.mark.asyncio
    async def test_search_passes_limit_to_mem0(self):
        ms = _reload_memory_service()
        mock_mem = MagicMock()

        with patch.object(ms, "_get_mem0", return_value=mock_mem):
            with patch("asyncio.to_thread", new_callable=AsyncMock, return_value=[]) as mock_to_thread:
                await ms.memory_service.search("user_1", "query", limit=3)

        assert mock_to_thread.call_args.kwargs.get("limit") == 3


# ---------------------------------------------------------------------------
# _build_mem0 – configuration selection
# ---------------------------------------------------------------------------

class TestBuildMem0:
    """Tests for the _build_mem0 factory function."""

    def test_returns_memory_client_when_mem0_api_key_set(self):
        ms = _reload_memory_service()

        mock_client_cls = MagicMock()
        mock_client_instance = MagicMock()
        mock_client_cls.return_value = mock_client_instance

        mock_mem0_module = MagicMock()
        mock_mem0_module.MemoryClient = mock_client_cls

        with patch.dict("sys.modules", {"mem0": mock_mem0_module}):
            with patch.object(ms, "_MEM0_API_KEY", "test-api-key"):
                result = ms._build_mem0()

        mock_client_cls.assert_called_once_with(api_key="test-api-key")
        assert result is mock_client_instance

    def test_returns_memory_with_qdrant_config_when_qdrant_url_set(self):
        ms = _reload_memory_service()

        mock_memory_cls = MagicMock()
        mock_memory_instance = MagicMock()
        mock_memory_cls.from_config = MagicMock(return_value=mock_memory_instance)

        mock_mem0_module = MagicMock()
        mock_mem0_module.Memory = mock_memory_cls

        with patch.dict("sys.modules", {"mem0": mock_mem0_module}):
            with patch.object(ms, "_MEM0_API_KEY", None):
                with patch.object(ms, "_QDRANT_URL", "http://qdrant:6333"):
                    result = ms._build_mem0()

        assert result is mock_memory_instance
        config_arg = mock_memory_cls.from_config.call_args.args[0]
        assert config_arg["vector_store"]["provider"] == "qdrant"
        assert config_arg["vector_store"]["config"]["url"] == "http://qdrant:6333"

    def test_returns_none_on_import_error(self):
        ms = _reload_memory_service()

        with patch.dict("sys.modules", {"mem0": None}):
            result = ms._build_mem0()

        assert result is None

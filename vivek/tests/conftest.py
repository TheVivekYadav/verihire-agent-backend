import os
import sys
from types import ModuleType
from unittest.mock import MagicMock

# Set required environment variables for tests before any agent modules are imported
os.environ.setdefault("AGENT_SECRET", "test-agent-secret")

# ---------------------------------------------------------------------------
# Stub livekit and related packages so tests run without the real packages.
# ---------------------------------------------------------------------------

def _make_mock_module(name: str) -> ModuleType:
    mod = ModuleType(name)
    mod.__spec__ = None  # type: ignore[attr-defined]
    return mod


class _SubscriptableMock(MagicMock):
    """MagicMock subclass that supports generic subscript syntax (e.g. RunContext[T])."""
    def __class_getitem__(cls, item):
        return cls
    def __getitem__(self, item):
        return self


_livekit = _make_mock_module("livekit")
_livekit_agents = _make_mock_module("livekit.agents")
_livekit_agents.AgentSession = _SubscriptableMock
_livekit_agents.Agent = MagicMock
_livekit_agents.JobContext = MagicMock
_livekit_agents.JobProcess = MagicMock
_livekit_agents.RoomInputOptions = MagicMock
_livekit_agents.RoomOutputOptions = MagicMock
_livekit_agents.WorkerOptions = MagicMock

_livekit_agents.RunContext = _SubscriptableMock
_livekit_agents.function_tool = lambda f: f
_livekit_agents.cli = MagicMock()
_livekit_agents.metrics = MagicMock()
_livekit_agents.voice = MagicMock()

_livekit_plugins = _make_mock_module("livekit.plugins")
_livekit_plugins_openai = _make_mock_module("livekit.plugins.openai")
_livekit_plugins_openai.LLM = MagicMock
_livekit_plugins_openai.TTS = MagicMock
_livekit_plugins_deepgram = _make_mock_module("livekit.plugins.deepgram")
_livekit_plugins_deepgram.STT = MagicMock
_livekit_plugins_silero = _make_mock_module("livekit.plugins.silero")
_livekit_plugins_silero.VAD = MagicMock()

sys.modules.setdefault("livekit", _livekit)
sys.modules.setdefault("livekit.agents", _livekit_agents)
sys.modules.setdefault("livekit.plugins", _livekit_plugins)
sys.modules.setdefault("livekit.plugins.openai", _livekit_plugins_openai)
sys.modules.setdefault("livekit.plugins.deepgram", _livekit_plugins_deepgram)
sys.modules.setdefault("livekit.plugins.silero", _livekit_plugins_silero)


"""mem0 memory service for VeriHire interview agents.

Provides persistent, user-scoped memory across interview sessions.
When ``QDRANT_URL`` is set, memories are stored in Qdrant so they survive
restarts.  Without it the service falls back to mem0's in-memory store
(memories are lost when the process exits, but the agent still functions).

When ``MEM0_API_KEY`` is set the managed mem0 cloud service is used instead,
which provides persistence without needing a local Qdrant instance.

Usage::

    from memory_service import memory_service

    # Persist a memory for a user (call after interview ends)
    await memory_service.add(user_id, "Scored 72% in Python interview. Strong on decorators, weak on threading.")

    # Retrieve relevant memories before starting a session
    memories = await memory_service.search(user_id, "Python programming")
"""
from __future__ import annotations

import asyncio
import logging
import os
from typing import Any, Dict, List, Optional

logger = logging.getLogger("verihire.memory")

# ── Environment ───────────────────────────────────────────────────────────────

_QDRANT_URL: Optional[str] = os.getenv("QDRANT_URL")
_MEM0_API_KEY: Optional[str] = os.getenv("MEM0_API_KEY")
_OPENAI_API_KEY: Optional[str] = os.getenv("OPENAI_API_KEY")

# ── Lazy singleton ────────────────────────────────────────────────────────────

_mem0_instance: Any = None


def _build_mem0() -> Any:
    """Construct the appropriate mem0 client based on available configuration."""
    try:
        if _MEM0_API_KEY:
            # Managed mem0 cloud – no local infrastructure required.
            from mem0 import MemoryClient  # type: ignore[import]

            logger.info("Memory: using mem0 cloud (MEM0_API_KEY is set)")
            return MemoryClient(api_key=_MEM0_API_KEY)

        from mem0 import Memory  # type: ignore[import]

        config: Dict[str, Any] = {
            "llm": {
                "provider": "openai",
                "config": {
                    "model": "gpt-4o-mini",
                    "api_key": _OPENAI_API_KEY,
                },
            },
            "embedder": {
                "provider": "openai",
                "config": {
                    "model": "text-embedding-3-small",
                    "api_key": _OPENAI_API_KEY,
                },
            },
        }

        if _QDRANT_URL:
            config["vector_store"] = {
                "provider": "qdrant",
                "config": {
                    "url": _QDRANT_URL,
                    "collection_name": "mem0_memories",
                },
            }
            logger.info("Memory: using Qdrant backend at %s", _QDRANT_URL)
        else:
            logger.info(
                "Memory: QDRANT_URL not set – using in-memory storage "
                "(memories will not persist across restarts)"
            )

        return Memory.from_config(config)

    except Exception as exc:
        logger.error("Failed to initialise mem0: %s", exc)
        return None


def _get_mem0() -> Any:
    """Return the shared mem0 instance, initialising it on first call."""
    global _mem0_instance
    if _mem0_instance is None:
        _mem0_instance = _build_mem0()
    return _mem0_instance


# ── Service ───────────────────────────────────────────────────────────────────


class MemoryService:
    """Async wrapper around the (synchronous) mem0 Memory client.

    mem0's ``Memory`` class is synchronous; we wrap every call in
    ``asyncio.to_thread`` so that it does not block the event loop.
    """

    async def add(self, user_id: str, text: str) -> None:
        """Persist *text* as a memory for *user_id*.

        The call is fire-and-forget: failures are logged but never raised so
        that a memory-store outage never interrupts an interview session.
        """
        mem = _get_mem0()
        if mem is None:
            return
        try:
            await asyncio.to_thread(mem.add, text, user_id=user_id)
        except Exception as exc:  # pragma: no cover
            logger.error("Error adding memory for user %s: %s", user_id, exc)

    async def search(
        self,
        user_id: str,
        query: str,
        limit: int = 5,
    ) -> List[Dict[str, Any]]:
        """Return memories relevant to *query* for *user_id*.

        Always returns a list (empty on error or when mem0 is unavailable).
        Each item is a dict with at least a ``"memory"`` key.
        """
        mem = _get_mem0()
        if mem is None:
            return []
        try:
            raw = await asyncio.to_thread(mem.search, query, user_id=user_id, limit=limit)
            return _normalise_results(raw)
        except Exception as exc:  # pragma: no cover
            logger.error("Error searching memories for user %s: %s", user_id, exc)
            return []

    async def list_all(self, user_id: str) -> List[Dict[str, Any]]:
        """Return all memories stored for *user_id*.

        Always returns a list (empty on error).
        """
        mem = _get_mem0()
        if mem is None:
            return []
        try:
            raw = await asyncio.to_thread(mem.get_all, user_id=user_id)
            return _normalise_results(raw)
        except Exception as exc:  # pragma: no cover
            logger.error("Error listing memories for user %s: %s", user_id, exc)
            return []

    async def delete(self, memory_id: str) -> None:
        """Delete a specific memory by its ID.

        Fire-and-forget; failures are logged but not raised.
        """
        mem = _get_mem0()
        if mem is None:
            return
        try:
            await asyncio.to_thread(mem.delete, memory_id)
        except Exception as exc:  # pragma: no cover
            logger.error("Error deleting memory %s: %s", memory_id, exc)


def _normalise_results(raw: Any) -> List[Dict[str, Any]]:
    """Convert mem0 search output to a uniform ``[{"memory": str, ...}]`` list.

    Different mem0 versions return either a plain list or a dict with a
    ``"results"`` key; this helper handles both formats.
    """
    if isinstance(raw, dict):
        raw = raw.get("results", [])
    if not isinstance(raw, list):
        return []
    return [
        item if isinstance(item, dict) else {"memory": str(item)}
        for item in raw
    ]


# Singleton exported for use across modules
memory_service = MemoryService()

"""Isolated Geniffy memory client for PS-05 Agent Relay.

All Geniffy Python SDK calls live strictly in this module.
Geniffy is the single source of truth; no local memory database is maintained.
"""

from __future__ import annotations

import logging
import os
import re
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from geniffy import Geniffy

logger = logging.getLogger(__name__)

DEFAULT_SPACE = "team_relay"

load_dotenv()

_client: Optional[Geniffy] = None


def _get_client() -> Geniffy:
    """Return a lazily initialized Geniffy client using GENIFFY_API_KEY from env."""
    global _client
    if _client is None:
        api_key = os.getenv("GENIFFY_API_KEY", "").strip()
        if not api_key:
            raise RuntimeError(
                "GENIFFY_API_KEY is not set. Add it to your local .env file."
            )
        _client = Geniffy(api_key=api_key)
    return _client


_SECRET_PATTERNS = (
    # Env-style secret assignments: GENIFFY_API_KEY=..., API_KEY=..., SECRET=..., TOKEN=...
    (
        re.compile(
            r"(?i)\b([A-Z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD|PRIVATE_KEY)[A-Z0-9_]*)\s*=\s*([^\s\"'`]+|\"[^\"]*\"|'[^']*')"
        ),
        r"\1=[REDACTED_SECRET]",
    ),
    # Bearer tokens
    (
        re.compile(r"(?i)\bBearer\s+[A-Za-z0-9\-._~+/]+=*"),
        "Bearer [REDACTED_SECRET]",
    ),
    # Common prefixed secret keys (sk_live_..., sk-..., gfy_..., ghp_..., AIza...)
    (
        re.compile(r"\b(?:sk_live_|sk_test_|sk-|gfy_|ghp_|gho_|AIza)[A-Za-z0-9_\-]{8,}\b"),
        "[REDACTED_SECRET]",
    ),
)


def redact_secrets(text: str) -> str:
    """Strip API keys, tokens, and secret assignments before writing to Geniffy."""
    cleaned = text
    for pattern, repl in _SECRET_PATTERNS:
        cleaned = pattern.sub(repl, cleaned)
    return cleaned


def _resolve_space(space_id: Optional[str] = None) -> str:
    return (space_id or os.getenv("GENIFFY_SPACE") or DEFAULT_SPACE).strip()


def active_space(space_id: Optional[str] = None) -> str:
    """Return the active Geniffy space name."""
    return _resolve_space(space_id)


def _extract_request_id(exc: BaseException) -> str:
    req_id = getattr(exc, "request_id", None)
    if req_id:
        return str(req_id)
    response = getattr(exc, "response", None)
    headers = getattr(response, "headers", None)
    if headers is not None:
        header_val = headers.get("x-request-id") or headers.get("X-Request-ID")
        if header_val:
            return str(header_val)
    return "unknown"


def _log_error(operation: str, exc: BaseException) -> None:
    request_id = _extract_request_id(exc)
    logger.error(
        "Geniffy %s failed | X-Request-ID=%s | %s: %s",
        operation,
        request_id,
        type(exc).__name__,
        exc,
    )


def space_for(space_id: Optional[str] = None) -> Geniffy:
    """Return a Geniffy client scoped to the configured or requested space."""
    target = _resolve_space(space_id)
    try:
        return _get_client().space(target)
    except Exception as exc:
        _log_error(f"space_for({target})", exc)
        raise


def recall(
    cue: str,
    *,
    project: Optional[str] = None,
    space_id: Optional[str] = None,
    budget_chars: int = 6000,
) -> str:
    """Fetch a task-scoped briefing from Geniffy."""
    try:
        mem = space_for(space_id)
        return mem.briefing(project=project, cue=cue, budget_chars=budget_chars)
    except Exception as exc:
        _log_error("recall/briefing", exc)
        raise


def remember(
    note: str,
    wait: bool = False,
    *,
    title: Optional[str] = None,
    labels: Optional[Dict[str, str]] = None,
    space_id: Optional[str] = None,
) -> str:
    """Persist a note to Geniffy and return its source_id.

    When wait=False (default), returns immediately without blocking on indexing.
    """
    try:
        mem = space_for(space_id)
        safe_note = redact_secrets(note)
        source = mem.memories.add(safe_note, title=title, labels=labels)
        if wait:
            wait_for_source(source.id, space_id=space_id)
        return source.id
    except Exception as exc:
        _log_error("remember/memories.add", exc)
        raise


def wait_for_source(
    source_id: str,
    *,
    space_id: Optional[str] = None,
    timeout: float = 120.0,
    interval: float = 2.0,
) -> Any:
    """Block until Geniffy finishes learning the given source_id."""
    try:
        mem = space_for(space_id)
        return mem.sources.wait(source_id, timeout=timeout, interval=interval)
    except Exception as exc:
        _log_error(f"wait_for_source({source_id})", exc)
        raise


def search_memories(
    query: str,
    *,
    limit: int = 10,
    space_id: Optional[str] = None,
) -> List[Any]:
    """Search stored memories in the Geniffy space."""
    try:
        mem = space_for(space_id)
        return mem.search(query, limit=limit)
    except Exception as exc:
        _log_error("search_memories/search", exc)
        raise


def ask_memory(
    question: str,
    *,
    space_id: Optional[str] = None,
    use_context: bool = False,
) -> str:
    """Query Geniffy memory using ask() (or context() when requested)."""
    try:
        mem = space_for(space_id)
        if use_context:
            return mem.context(question)
        answer = mem.ask(question)
        for attr in ("answer", "text", "content"):
            val = getattr(answer, attr, None)
            if val:
                return str(val)
        return str(answer)
    except Exception as exc:
        _log_error("ask_memory/ask", exc)
        raise


def correct_memory(
    memory_id: int,
    updated_text: str,
    *,
    space_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Correct an outdated or broken memory entry by memory_id."""
    try:
        mem = space_for(space_id)
        return mem.memories.correct(memory_id, redact_secrets(updated_text))
    except Exception as exc:
        _log_error(f"correct_memory({memory_id})", exc)
        raise


def delete_memory(
    memory_id: int,
    *,
    space_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Delete a single memory entry by memory_id from the Geniffy space."""
    try:
        mem = space_for(space_id)
        mem.memories.delete(memory_id)
        return {"deleted": memory_id}
    except Exception as exc:
        _log_error(f"delete_memory({memory_id})", exc)
        raise


def forget(space_id: Optional[str] = None) -> Dict[str, Any]:
    """Erase all memories in the specified (or configured) Geniffy space."""
    target = _resolve_space(space_id)
    try:
        return _get_client().forget_space(target)
    except Exception as exc:
        _log_error(f"forget({target})", exc)
        raise

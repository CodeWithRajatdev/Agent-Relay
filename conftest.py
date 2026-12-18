"""Pytest hooks for automatic deduplicated DEAD_END logging and run telemetry."""

from __future__ import annotations

import hashlib
import json
import logging
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Set

import pytest

REPO_ROOT = Path(__file__).resolve().parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from src.memory.memory import remember  # noqa: E402

logger = logging.getLogger("relay.conftest")

SYNC_QUEUE_PATH = REPO_ROOT / ".relay_sync.json"
METRICS_PATH = REPO_ROOT / ".relay_metrics.json"

_seen_failure_hashes: Set[str] = set()
_session_start_time: float = 0.0
_passed_count: int = 0
_failed_count: int = 0


def _append_sync_source(source_id: str) -> None:
    data: Dict[str, Any] = {"pending_sources": []}
    if SYNC_QUEUE_PATH.exists():
        try:
            raw = json.loads(SYNC_QUEUE_PATH.read_text(encoding="utf-8"))
            if isinstance(raw, dict) and isinstance(raw.get("pending_sources"), list):
                data = raw
            elif isinstance(raw, list):
                data = {"pending_sources": raw}
        except Exception:
            data = {"pending_sources": []}

    if source_id not in data["pending_sources"]:
        data["pending_sources"].append(source_id)

    SYNC_QUEUE_PATH.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def _append_metrics(entry: Dict[str, Any]) -> None:
    runs: List[Dict[str, Any]] = []
    if METRICS_PATH.exists():
        try:
            raw = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
            if isinstance(raw, list):
                runs = raw
        except Exception:
            runs = []

    runs.append(entry)
    METRICS_PATH.write_text(json.dumps(runs, indent=2) + "\n", encoding="utf-8")


def pytest_sessionstart(session: pytest.Session) -> None:
    global _session_start_time, _passed_count, _failed_count
    _seen_failure_hashes.clear()
    _session_start_time = time.perf_counter()
    _passed_count = 0
    _failed_count = 0


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item: pytest.Item, call: pytest.CallInfo[Any]):
    global _passed_count, _failed_count
    outcome = yield
    rep = outcome.get_result()

    if rep.when == "call" and rep.passed:
        _passed_count += 1
        return

    if rep.when not in ("call", "setup") or not rep.failed:
        return

    _failed_count += 1

    test_name = item.name
    rel_file = str(Path(str(item.fspath)).resolve().relative_to(REPO_ROOT)).replace("\\", "/")

    exc_type = "AssertionError"
    short_summary = ""
    if call.excinfo is not None:
        exc_type = call.excinfo.typename
        short_summary = f"{exc_type}: {call.excinfo.value}"
    else:
        short_summary = str(rep.longreprtext).strip().splitlines()[-1] if rep.longreprtext else "Test failed"

    # Keep summary single-line and concise.
    short_summary = " ".join(short_summary.split())[:300]

    dedup_key = f"{test_name}|{exc_type}|{rel_file}"
    short_hash = hashlib.sha256(dedup_key.encode("utf-8")).hexdigest()[:12]
    if short_hash in _seen_failure_hashes:
        return
    _seen_failure_hashes.add(short_hash)

    note = (
        f"[RELAY_EVENT:DEAD_END | file={rel_file} | test={test_name}] "
        f"{short_summary}"
    )

    try:
        source_id = remember(
            note,
            wait=False,
            title=f"dead-end-{test_name}",
            labels={"event": "dead_end", "file": rel_file, "test": test_name},
        )
        _append_sync_source(source_id)
    except Exception as exc:
        logger.warning("Could not log test failure to Geniffy (non-fatal): %s", exc)


def pytest_sessionfinish(session: pytest.Session, exitstatus: int) -> None:
    elapsed = round(time.perf_counter() - _session_start_time, 3) if _session_start_time else 0.0
    metric = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "passed": _passed_count,
        "failed": _failed_count,
        "elapsed_seconds": elapsed,
        "exitstatus": int(exitstatus),
    }
    try:
        _append_metrics(metric)
    except Exception as exc:
        logger.warning("Could not write .relay_metrics.json (non-fatal): %s", exc)

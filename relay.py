"""Tiny CLI helper for PS-05 Agent Relay handoff and reset."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path
from typing import List

REPO_ROOT = Path(__file__).resolve().parent
SYNC_QUEUE_PATH = REPO_ROOT / ".relay_sync.json"
METRICS_PATH = REPO_ROOT / ".relay_metrics.json"


def _load_pending_sources() -> List[str]:
    if not SYNC_QUEUE_PATH.exists():
        return []
    try:
        raw = json.loads(SYNC_QUEUE_PATH.read_text(encoding="utf-8"))
    except Exception:
        return []
    if isinstance(raw, dict) and isinstance(raw.get("pending_sources"), list):
        return [str(s) for s in raw["pending_sources"] if s]
    if isinstance(raw, list):
        return [str(s) for s in raw if s]
    return []


def cmd_handoff() -> int:
    from src.memory.memory import wait_for_source

    pending = _load_pending_sources()
    start = time.perf_counter()

    for source_id in pending:
        wait_for_source(source_id)

    elapsed = time.perf_counter() - start
    SYNC_QUEUE_PATH.write_text(
        json.dumps({"pending_sources": []}, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Synced in {elapsed:.1f}s — Baton Ready for Agent B!")
    return 0


def cmd_reset(wipe_space: bool = False) -> int:
    result = subprocess.run(
        ["git", "checkout", "--", "sandbox_app/"],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        stderr = result.stderr.strip()
        print(f"Warning: git checkout -- sandbox_app/ failed: {stderr}", file=sys.stderr)
    else:
        print("Reset sandbox_app/ via git checkout.")

    for path in (SYNC_QUEUE_PATH, METRICS_PATH):
        if path.exists():
            path.unlink()
            print(f"Removed {path.name}.")

    if wipe_space:
        from src.memory.memory import forget

        res = forget()
        print(f"Wiped Geniffy space: {res}")

    return 0


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="PS-05 Agent Relay CLI")
    subparsers = parser.add_subparsers(dest="command", required=True)

    subparsers.add_parser(
        "handoff",
        help="Wait for all queued Geniffy sources to finish indexing and clear the queue.",
    )

    reset_parser = subparsers.add_parser(
        "reset",
        help="Restore sandbox_app/ and clear local relay queue/metrics files.",
    )
    reset_parser.add_argument(
        "--wipe-space",
        action="store_true",
        help="Also erase all memories in the configured Geniffy space.",
    )

    args = parser.parse_args(argv)
    if args.command == "handoff":
        return cmd_handoff()
    if args.command == "reset":
        return cmd_reset(wipe_space=args.wipe_space)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())

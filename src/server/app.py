"""FastAPI control plane for PS-05 Agent Relay.

All memory reads/writes go LIVE to Geniffy through src/memory/memory.py.
GENIFFY_API_KEY never leaves the server. No local memory database.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any, Dict, List

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from src.memory.memory import (
    active_space,
    ask_memory,
    correct_memory,
    delete_memory,
    forget,
    recall,
    redact_secrets,
    remember,
    search_memories,
    wait_for_source,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
INDEX_HTML = REPO_ROOT / "src" / "app" / "index.html"
ASSETS_DIR = REPO_ROOT / "src" / "app" / "assets"
SYNC_QUEUE_PATH = REPO_ROOT / ".relay_sync.json"
METRICS_PATH = REPO_ROOT / ".relay_metrics.json"
SANDBOX_DIR = REPO_ROOT / "sandbox_app"

RECALL_CUE = "ledger bugs dead ends handoff"

app = FastAPI(title="Agent Relay Control Plane")

if ASSETS_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(ASSETS_DIR)), name="assets")


class AskBody(BaseModel):
    question: str


class CorrectBody(BaseModel):
    memory_id: str
    updated_text: str


class DeadEndBody(BaseModel):
    note: str
    file: str = "manual"
    test: str = "control_plane"


class ForgetMemoryBody(BaseModel):
    memory_id: str


def _read_pending() -> List[str]:
    if not SYNC_QUEUE_PATH.exists():
        return []
    try:
        raw = json.loads(SYNC_QUEUE_PATH.read_text(encoding="utf-8"))
    except Exception:
        return []
    if isinstance(raw, dict):
        raw = raw.get("pending_sources", [])
    return [str(s) for s in raw if s] if isinstance(raw, list) else []


def _write_pending(ids: List[str]) -> None:
    SYNC_QUEUE_PATH.write_text(
        json.dumps({"pending_sources": ids}, indent=2) + "\n", encoding="utf-8"
    )


def _read_metrics() -> List[Dict[str, Any]]:
    if not METRICS_PATH.exists():
        return []
    try:
        raw = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
    except Exception:
        return []
    return raw if isinstance(raw, list) else []


def _mem_to_dict(m: Any) -> Dict[str, Any]:
    return {
        "id": getattr(m, "id", None),
        "text": getattr(m, "text", str(m)),
        "kind": getattr(m, "kind", None),
        "status": getattr(m, "status", None),
        "learned_at": getattr(m, "learned_at", None),
        "said_at": getattr(m, "said_at", None),
    }


def _safe(fn, default):
    """Run a live Geniffy call; return (value, error_string)."""
    try:
        return fn(), None
    except Exception as exc:  # already logged with X-Request-ID in memory.py
        return default, f"{type(exc).__name__}: {exc}"


@app.get("/")
def index() -> FileResponse:
    if not INDEX_HTML.exists():
        raise HTTPException(status_code=404, detail="src/app/index.html missing")
    return FileResponse(INDEX_HTML, media_type="text/html")


@app.get("/api/state")
def api_state() -> Dict[str, Any]:
    briefing, b_err = _safe(lambda: recall(cue=RECALL_CUE), "")
    dead_ends, d_err = _safe(lambda: search_memories("DEAD END"), [])
    handoffs, h_err = _safe(lambda: search_memories("HANDOFF"), [])

    repo_bytes = sum(p.stat().st_size for p in SANDBOX_DIR.glob("*.py")) if SANDBOX_DIR.exists() else 0
    briefing_bytes = len((briefing or "").encode("utf-8"))
    ratio = round(repo_bytes / briefing_bytes, 2) if briefing_bytes else None

    metrics = _read_metrics()
    last = metrics[-1] if metrics else None
    baseline = metrics[0] if metrics else None

    errors = [e for e in (b_err, d_err, h_err) if e]
    return {
        "space": active_space(),
        "briefing": briefing,
        "dead_ends": [_mem_to_dict(m) for m in dead_ends],
        "handoffs": [_mem_to_dict(m) for m in handoffs],
        "pending_count": len(_read_pending()),
        "metrics": {
            "runs": metrics,
            "last": last,
            "baseline": baseline,
            "total_runs": len(metrics),
            "failed_cycles": sum(1 for r in metrics if r.get("failed", 0) > 0),
        },
        "compression": {
            "repo_bytes": repo_bytes,
            "briefing_bytes": briefing_bytes,
            "ratio": ratio,
        },
        "errors": errors,
    }


@app.post("/api/handoff")
def api_handoff() -> Dict[str, Any]:
    pending = _read_pending()
    start = time.perf_counter()
    synced: List[str] = []
    try:
        for sid in pending:
            wait_for_source(sid)
            synced.append(sid)
    except Exception as exc:
        # keep unsynced ids in the queue
        _write_pending([s for s in pending if s not in synced])
        raise HTTPException(status_code=502, detail=f"{type(exc).__name__}: {exc}")
    _write_pending([])
    return {"synced": len(synced), "elapsed_seconds": round(time.perf_counter() - start, 2)}


@app.post("/api/ask")
def api_ask(body: AskBody) -> Dict[str, Any]:
    if not body.question.strip():
        raise HTTPException(status_code=400, detail="question is required")
    try:
        return {"answer": ask_memory(body.question)}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"{type(exc).__name__}: {exc}")


@app.post("/api/correct")
def api_correct(body: CorrectBody) -> Dict[str, Any]:
    try:
        memory_id = int(body.memory_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="memory_id must be an integer")
    if not body.updated_text.strip():
        raise HTTPException(status_code=400, detail="updated_text is required")
    try:
        return {"result": correct_memory(memory_id, body.updated_text)}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"{type(exc).__name__}: {exc}")


@app.post("/api/dead-end")
def api_log_dead_end(body: DeadEndBody) -> Dict[str, Any]:
    raw_note = body.note.strip()
    if not raw_note:
        raise HTTPException(status_code=400, detail="note is required")
    safe_text = redact_secrets(raw_note)
    if "DEAD_END" in safe_text or "DEAD END" in safe_text:
        formatted = safe_text
    else:
        formatted = (
            f"[RELAY_EVENT:DEAD_END | file={body.file} | test={body.test}] "
            f"{safe_text}"
        )
    try:
        source_id = remember(
            formatted,
            wait=False,
            title=f"dead-end-{body.test}",
            labels={"event": "dead_end", "file": body.file, "test": body.test},
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"{type(exc).__name__}: {exc}")

    pending = _read_pending()
    if source_id not in pending:
        pending.append(source_id)
        _write_pending(pending)
    return {
        "source_id": source_id,
        "pending_count": len(pending),
        "note": formatted,
    }


@app.post("/api/forget-memory")
def api_forget_memory(body: ForgetMemoryBody) -> Dict[str, Any]:
    try:
        memory_id = int(body.memory_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="memory_id must be an integer")
    try:
        return delete_memory(memory_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"{type(exc).__name__}: {exc}")


@app.post("/api/forget-space")
def api_forget_space() -> Dict[str, Any]:
    try:
        result = forget()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"{type(exc).__name__}: {exc}")
    _write_pending([])
    return {"result": result}

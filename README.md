<p align="center">
  <img src="https://www.buildathon.studio1hq.com/brand-kit/readme-banner.jpg" alt="Buildathon 2026 by Studio1" width="100%" />
</p>

<h1 align="center">Agent Relay (PS-05)</h1>

<p align="center">Shared persistent memory across coding agents so a fresh agent in any IDE skips failed fixes and finishes the job on try #1.</p>

<p align="center">
  <img src="https://img.shields.io/badge/Buildathon-2026-2f8cff?style=flat-square" alt="Buildathon 2026" />
  <img src="https://img.shields.io/badge/Problem%20statement-PS--05-f26a1b?style=flat-square" alt="Problem statement" />
  <img src="https://img.shields.io/badge/Memory-Geniffy-17b26a?style=flat-square" alt="Built with Geniffy" />
</p>

<p align="center">
  <a href="#demo">Demo</a> ·
  <a href="#the-problem">Problem</a> ·
  <a href="#how-geniffy-is-used">Geniffy</a> ·
  <a href="#run-it-locally">Run it</a> ·
  <a href="#team">Team</a>
</p>

---

## Demo

| | |
| --- | --- |
| Video (3 minutes) | `<add-3-min-demo-video-link>` |
| Live app | Local FastAPI Control Plane (`http://127.0.0.1:8000`) |
| Slides (PDF) | [docs/slides.pdf](docs/slides.pdf) |
| Problem statement | PS-05 · Shared Memory for Coding Agents ([all statements](https://www.buildathon.studio1hq.com/problem-statements)) |

### Built with Geniffy (MCP Connection Proof)

VS Code (`Copilot · ps05-agent-relay`) and Antigravity IDE are both connected directly to the Geniffy MCP server sharing space `team_relay`:

![Geniffy MCP Connected in VS Code](docs/mcp-proof.jpg)

![Geniffy MCP Configured in Antigravity IDE](docs/mcp-proof-antigravity.png)

## The problem

Coding agents across IDEs (VS Code, Antigravity, Claude Code, Cursor, Codex, OpenCode) start every session blank. When a developer switches tools or closes a session, the next agent re-reads the codebase from scratch, repeats fixes that already failed, and wastes time and tokens.

## What we built

**Agent Relay** gives coding agents a shared project brain in Geniffy (`team_relay`) plus a local **Control Plane** and **Pytest auto-capture hook**:

1. **Shared Agent Protocol ([AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md)):** Enforces `briefing()` at session start, `DEAD END` search before any edit, `correct()` for outdated fixes, and structured `HANDOFF | DONE | NEXT | BROKEN` notes at session end.
2. **Automatic Dead-End & Telemetry Hook ([conftest.py](conftest.py)):** Automatically captures deduplicated `pytest` failures into Geniffy (`[RELAY_EVENT:DEAD_END]`), queues `source_id`s for indexing, and records real run cycles and wall-clock time in `.relay_metrics.json`.
3. **Sync Readiness Gate & Reset CLI ([relay.py](relay.py)):** `python relay.py handoff` waits for `mem.sources.wait(source_id)` before Agent B starts, and `python relay.py reset` restores the demo sandbox.
4. **Agent Relay Control Plane ([src/server/app.py](src/server/app.py) + [src/app/index.html](src/app/index.html)):** A Neo-Brutalist FastAPI + Vanilla JS + local GSAP 3.15.1 dashboard showing the cross-agent baton state, live briefing, dead-end registry, ground-truth metrics, `ask()` Project Brain Q&A, inline `correct()` / `delete()` memory hygiene, `⌘K` command palette, and guarded `forget_space()` wipe controls.

## How Geniffy is used

| Step | What happens | Code |
| --- | --- | --- |
| Save | `pytest` failures auto-log `[RELAY_EVENT:DEAD_END]` via `remember()` and agents log `HANDOFF` notes over MCP; `relay.py handoff` waits via `sources.wait()` | [src/memory/memory.py](src/memory/memory.py), [conftest.py](conftest.py), [relay.py](relay.py) |
| Return | Agent A finishes in VS Code; Agent B opens fresh in Antigravity IDE (no manual re-explanation) | [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md) |
| Retrieve | Agent B calls `briefing(cue=...)` and `search("DEAD END")`; Control Plane fetches live `briefing()`, `search()`, and `ask()` | [src/memory/memory.py](src/memory/memory.py), [src/server/app.py](src/server/app.py) |
| Continue | Agent B skips known dead ends, fixes [sandbox_app/ledger.py](sandbox_app/ledger.py) on try #1, and updates stale notes via `correct()` | [sandbox_app/ledger.py](sandbox_app/ledger.py), [src/server/app.py](src/server/app.py) |

- **Spaces:** One shared project space (`team_relay`), with separate space-scoped API keys for Agent A (VS Code) and Agent B (Antigravity IDE).
- **Data:** Synthetic order/webhook ledger test data only ([sandbox_app/](sandbox_app/)); no secrets stored in Geniffy; `correct()` and `forget_space()` ("Wipe Space") supported in the UI and CLI; **Skills → Review** ("Approve before agents use them") enabled for `team_relay`.

## Impact

- **Real, verifiable telemetry (no guessed token counts):** [conftest.py](conftest.py) and [src/server/app.py](src/server/app.py) measure **Test-Fix Cycles to Green**, **Wall-Clock Time**, and **Context Compression Ratio** (full `sandbox_app/` bytes vs. compact `briefing()` payload bytes).
- Agent B avoids repeating failed attempts and resolves the multi-file contract bugs ([sandbox_app/partner_gateway.py](sandbox_app/partner_gateway.py) integer paise + `idem_{order_id}_v2` idempotency + atomic rollback) on the first run.

## How it works

![Architecture](docs/architecture.png)

1. **Agent A (VS Code)** edits [sandbox_app/ledger.py](sandbox_app/ledger.py) and runs `pytest`. [conftest.py](conftest.py) automatically logs failed runs as `DEAD END`s to Geniffy (`team_relay`) via [src/memory/memory.py](src/memory/memory.py) and queues `source_id`s in `.relay_sync.json`.
2. **Sync Gate:** `python relay.py handoff` (or the **Sync Now** button in the Control Plane) calls `mem.sources.wait(source_id)` until Geniffy finishes indexing.
3. **Agent B (Antigravity IDE)** starts fresh, calls `briefing()` + `search("DEAD END")` over Geniffy MCP, skips the failed approaches, and passes all tests in [sandbox_app/test_ledger.py](sandbox_app/test_ledger.py).
4. **Control Plane:** [src/server/app.py](src/server/app.py) serves [src/app/index.html](src/app/index.html) along with `/assets/` ([styles.css](src/app/assets/styles.css), [app.js](src/app/assets/app.js), and local GSAP 3.15.1 plugins), keeping `GENIFFY_API_KEY` strictly server-side.

## Project structure

```
.
├── README.md                  # project overview & Buildathon checklist
├── AGENTS.md                  # shared agent workflow rules (briefing, dead ends, handoff)
├── CLAUDE.md                  # mirror of AGENTS.md for Claude Code compatibility
├── requirements.txt           # Python dependencies
├── .env.example               # required env vars (GENIFFY_API_KEY, GENIFFY_SPACE)
├── .gitignore                 # ignores .env, .venv, .relay_sync.json, .relay_metrics.json
├── conftest.py                # pytest hook for auto DEAD_END logging & run telemetry
├── relay.py                   # CLI for handoff sync (sources.wait) & demo reset
├── docs/
│   ├── architecture.png       # system flow diagram
│   ├── mcp-proof.jpg          # VS Code + Geniffy MCP connection proof
│   ├── mcp-proof-antigravity.png # Antigravity IDE + Geniffy MCP config proof
│   └── slides.pdf             # Buildathon 7-slide deck (PDF)
├── sandbox_app/               # 3-file Order & Webhook Ledger demo target
│   ├── partner_gateway.py     # external gateway contract (integer paise + idempotency v2)
│   ├── ledger.py              # intentionally buggy starter service
│   └── test_ledger.py         # integration tests
└── src/
    ├── memory/
    │   └── memory.py          # the ONLY module that talks to Geniffy
    ├── app/
    │   ├── index.html         # Neo-Brutalist Control Plane UI
    │   └── assets/
    │       ├── styles.css     # Neo-Brutalist design system & responsive layout
    │       ├── app.js         # live FastAPI bindings, ⌘K palette & GSAP motion
    │       └── gsap/          # local GSAP 3.15.1 + ScrollTrigger/SplitText/DrawSVG/ScrambleText/CustomEase/Flip
    └── server/
        └── app.py             # FastAPI backend routes (/api/state, /api/handoff, /api/ask, /api/dead-end, /api/correct, /api/forget-memory, /api/forget-space)
```

## Run it locally

```bash
git clone https://github.com/CodeWithRajatdev/Agent-Relay.git
cd Agent-Relay
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env          # add GENIFFY_API_KEY= and GENIFFY_SPACE=team_relay
```

Start the Control Plane dashboard:

```bash
uvicorn src.server.app:app --reload
```

Open `http://127.0.0.1:8000` in your browser.

Run the sandbox test suite (auto-logs failures to Geniffy):

```bash
pytest
python relay.py handoff       # wait for Geniffy indexing ("Baton Ready for Agent B!")
```

Reset the sandbox demo back to the buggy baseline:

```bash
python relay.py reset
```

Never commit `.env`. Keep `GENIFFY_API_KEY` in server code or local terminal environment variables only.

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | HTML + Neo-Brutalist CSS + Vanilla JS + local GSAP 3.15.1 |
| Backend | Python + FastAPI + Uvicorn |
| Test Hook & CLI | Pytest (`conftest.py`) + `relay.py` |
| AI Agents | VS Code (Agent A) + Antigravity IDE (Agent B) via Geniffy MCP |
| Memory | Geniffy (`geniffy` Python SDK + MCP Server) |

## Team

**Team:** AmongUs

| Name | Role | GitHub |
| --- | --- | --- |
| Rajat Chakraborty | Solo Builder | [@CodeWithRajatdev](https://github.com/CodeWithRajatdev) |

## Submission checklist

- [x] `GENIFFY_API_KEY` is used only in server code or the terminal, is not committed, and `.env.example` is included
- [x] Geniffy saves and retrieves information in the core flow, not only in a hello-world call
- [x] Agents share one project space (`team_relay`), and a fresh agent continues the work without re-explaining
- [x] The README explains where and how Geniffy is used, with links to the files
- [ ] The demo shows save, return, retrieve and continue
- [ ] Only test or consented data is stored, and each user's memory is kept separate
- [ ] The 3-minute video and the slides (PDF) are linked
- [ ] The developer feedback form is submitted

---

<p align="center">Built at <a href="https://www.buildathon.studio1hq.com">Buildathon 2026</a> by Studio1 · Memory by <a href="https://geniffy.com">Geniffy</a></p>

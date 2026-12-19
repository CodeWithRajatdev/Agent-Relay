<p align="center">
  <img src="https://www.buildathon.studio1hq.com/brand-kit/readme-banner.jpg" alt="Buildathon 2026 by Studio1" width="100%" />
</p>

<h1 align="center">⚡ Agent Relay (PS-05)</h1>

<p align="center">
  <a href="https://github.com/CodeWithRajatdev/Agent-Relay">
    <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=700&size=20&duration=2600&pause=900&color=EA580C&center=true&vCenter=true&width=720&lines=Pass+the+Baton%2C+Not+the+Bugs.;VS+Code+%E2%86%94+Geniffy+MCP+%E2%86%94+Antigravity+IDE;Zero+Amnesia+%C2%B7+Auto+Dead-End+Shield+%C2%B7+Try+%231+Green" alt="Agent Relay Typing Banner" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Buildathon-2026-2f8cff?style=for-the-badge&logo=rocket&logoColor=white" alt="Buildathon 2026" />
  <img src="https://img.shields.io/badge/Problem-PS--05-f26a1b?style=for-the-badge" alt="Problem statement PS-05" />
  <img src="https://img.shields.io/badge/Memory-Geniffy-17b26a?style=for-the-badge" alt="Built with Geniffy" />
  <img src="https://img.shields.io/badge/Python-3.12+-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/FastAPI-0.168-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/GSAP-3.15-88CE02?style=for-the-badge&logo=greensock&logoColor=black" alt="GSAP" />
</p>

<p align="center">
  <img src="https://img.shields.io/github/last-commit/CodeWithRajatdev/Agent-Relay?style=flat-square&color=17b26a" alt="Last Commit" />
  <img src="https://img.shields.io/github/repo-size/CodeWithRajatdev/Agent-Relay?style=flat-square&color=2f8cff" alt="Repo Size" />
  <img src="https://img.shields.io/github/stars/CodeWithRajatdev/Agent-Relay?style=flat-square&color=f26a1b" alt="GitHub Stars" />
</p>

<p align="center">
  <a href="#demo">🎬 Demo</a> ·
  <a href="#the-problem">🔥 Problem</a> ·
  <a href="#what-we-built">🛠️ Product</a> ·
  <a href="#how-geniffy-is-used">🧠 Geniffy</a> ·
  <a href="#how-it-works">⚙️ Architecture</a> ·
  <a href="#run-it-locally">🚀 Run Locally</a> ·
  <a href="#team">👤 Team</a>
</p>

---

## 🎬 Demo

| Deliverable | Link / Location |
| --- | --- |
| **Video (2 minutes)** | [Watch demo on YouTube](https://youtu.be/pkiyME8U1_Y) |
| **Live App (Local)** | Neo-Brutalist FastAPI Control Plane (`http://127.0.0.1:8000`) |
| **Slides (PDF)** | [docs/slides.pdf](docs/slides.pdf) · Editable: [docs/slides.pptx](docs/slides.pptx) |
| **Problem Statement** | **PS-05 · Shared Memory for Coding Agents** ([all statements](https://www.buildathon.studio1hq.com/problem-statements)) |

### Control Plane Product Preview

<p align="center">
  <img src="docs/product-ui.png" alt="Agent Relay Neo-Brutalist Control Plane UI" width="100%" />
</p>

### Built with Geniffy (Live MCP Connection Proof)

Both **Agent A (VS Code Copilot)** and **Agent B (Antigravity IDE)** connect directly to `https://api.geniffy.com/mcp` sharing project space **`team_relay`**:

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Agent A · VS Code MCP Connected</strong><br/><br/>
      <img src="docs/mcp-proof.jpg" alt="Geniffy MCP Connected in VS Code" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Agent B · Antigravity IDE MCP Configured</strong><br/><br/>
      <img src="docs/mcp-proof-antigravity.png" alt="Geniffy MCP Configured in Antigravity IDE" width="100%" />
    </td>
  </tr>
</table>

---

## 🔥 The problem

Coding agents across IDEs (**VS Code, Antigravity, Claude Code, Cursor, Codex, OpenCode**) start every session blank. When a developer switches tools or closes a session, the next agent re-reads the codebase from scratch, repeats fixes that already failed, and forces the developer to pay twice in time and tokens.

---

## 🛠️ What we built

**Agent Relay** connects multiple coding agents to one shared persistent project brain in **Geniffy (`team_relay`)** — paired with an automatic failure hook, a sync readiness gate, and a live human-in-the-loop Control Plane:

- 📋 **Shared Agent Protocol ([AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md)):** Enforces `briefing()` at session start, `DEAD END` search before any edit, `correct()` when fixes go stale, and structured `HANDOFF | DONE | NEXT | BROKEN` notes at session end.
- 🛡️ **Automatic Dead-End & Telemetry Hook ([conftest.py](conftest.py)):** Captures deduplicated `pytest` failures straight into Geniffy (`[RELAY_EVENT:DEAD_END]`), queues `source_id`s in `.relay_sync.json`, and logs ground-truth run cycles & wall-clock times in `.relay_metrics.json`.
- 🚦 **Sync Readiness Gate & Reset CLI ([relay.py](relay.py)):** `python relay.py handoff` waits on `mem.sources.wait(source_id)` until indexing completes (*"Baton Ready for Agent B!"*), and `python relay.py reset` restores the demo sandbox cleanly.
- 🖥️ **Neo-Brutalist Control Plane ([src/server/app.py](src/server/app.py) + [src/app/index.html](src/app/index.html)):** FastAPI + Vanilla JS + local GSAP 3.15.1 dashboard featuring live briefing, dead-end registry, ground-truth telemetry, `ask()` Project Brain Q&A, inline `correct()` / `delete()`, `⌘K` command palette, Neo-Brutalist celebration bursts, and double-guarded `forget_space()` wipe controls.

---

## 🧠 How Geniffy is used

| Step | What happens | Code |
| --- | --- | --- |
| **1. Save** | `pytest` failures auto-log `[RELAY_EVENT:DEAD_END]` via `remember()` and Agent A logs a `HANDOFF` over MCP; `relay.py handoff` waits via `sources.wait()` | [src/memory/memory.py](src/memory/memory.py), [conftest.py](conftest.py), [relay.py](relay.py) |
| **2. Return** | Agent A finishes in VS Code; fresh Agent B opens in Antigravity IDE with zero manual re-explanation | [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md) |
| **3. Retrieve** | Agent B calls `briefing(cue=...)` & `search("DEAD END")`; Control Plane fetches live `briefing()`, `search()`, and `ask()` | [src/memory/memory.py](src/memory/memory.py), [src/server/app.py](src/server/app.py) |
| **4. Continue** | Agent B skips every failed path, fixes [sandbox_app/ledger.py](sandbox_app/ledger.py) on try #1, and updates outdated notes via `correct()` | [sandbox_app/ledger.py](sandbox_app/ledger.py), [src/server/app.py](src/server/app.py) |

- **Spaces:** One isolated shared project space (`team_relay`) with space-scoped keys per coding tool.
- **Data & Hygiene:** Synthetic Order & Webhook Ledger test data only ([sandbox_app/](sandbox_app/)); local secret redaction (`redact_secrets`) before saving; `correct()` and `forget_space()` ("Wipe Space") supported in UI & CLI; **Skills → Review** approval gate active for `team_relay`.

---

## 📈 Impact

- **100% Ground-Truth Telemetry (zero guessed token bills):** [conftest.py](conftest.py) and [src/server/app.py](src/server/app.py) measure **Test-Fix Cycles to Green**, **Wall-Clock Time vs. Baseline**, and **Context Compression Ratio** (8,473 B `sandbox_app/` codebase vs. compact Geniffy `briefing()` payload — `1.42×` live).
- **Try #1 Green Handoff:** Agent B skips all known dead ends and resolves all 3 cross-file contract bugs in [sandbox_app/partner_gateway.py](sandbox_app/partner_gateway.py) / [sandbox_app/ledger.py](sandbox_app/ledger.py) (integer paise contract, `idem_{order_id}_v2` idempotency, atomic rollback on HTTP 502) on its first run.

---

## ⚙️ How it works

<p align="center">
  <img src="docs/architecture.png" alt="PS-05 Agent Relay Bidirectional Workflow Architecture" width="100%" />
</p>

```mermaid
sequenceDiagram
    autonumber
    participant A as Agent A (VS Code)
    participant P as Pytest Hook (conftest.py)
    participant G as Geniffy Space (team_relay)
    participant B as Agent B (Antigravity IDE)
    participant UI as Control Plane (FastAPI)

    A->>P: Runs pytest on sandbox_app/
    P->>G: Auto-logs [RELAY_EVENT:DEAD_END] via remember()
    A->>G: Saves HANDOFF (DONE / NEXT / BROKEN) via MCP
    UI->>G: Sync Gate waits via sources.wait() -> Baton Ready
    B->>G: Calls briefing() + search("DEAD END") via MCP
    G-->>B: Returns dead ends + handoff (zero amnesia)
    B->>P: Applies working fix -> 3/3 tests pass on Try #1
    UI->>G: Live ask(), correct(), forget_space() & metrics
```

---

## 📂 Project structure & API

<details>
<summary><strong>Click to expand full repository tree</strong></summary>

```text
.
├── README.md                     # Buildathon overview, visuals & submission checklist
├── AGENTS.md                     # Shared agent workflow rules (briefing, dead ends, handoff)
├── CLAUDE.md                     # Mirror of AGENTS.md for Claude Code compatibility
├── requirements.txt              # Pinned Python dependencies
├── .env.example                  # Required env vars (GENIFFY_API_KEY, GENIFFY_SPACE)
├── .gitignore                    # Ignores .env, .venv, .relay_sync.json, .relay_metrics.json, ~$*
├── conftest.py                   # Pytest hook for auto DEAD_END logging & run telemetry
├── relay.py                      # CLI for handoff sync (sources.wait) & demo reset
├── docs/
│   ├── architecture.png          # Bidirectional relay system diagram
│   ├── product-ui.png            # Neo-Brutalist Control Plane product screenshot
│   ├── mcp-proof.jpg             # VS Code + Geniffy MCP connection proof
│   ├── mcp-proof-antigravity.png # Antigravity IDE + Geniffy MCP config proof
│   ├── slides.pptx               # Editable 7-slide Buildathon deck
│   └── slides.pdf                # Exported 7-slide Buildathon deck (PDF)
├── sandbox_app/                  # 3-file Order & Webhook Ledger demo target
│   ├── partner_gateway.py        # External gateway contract (integer paise + idempotency v2)
│   ├── ledger.py                 # Intentionally buggy starter service
│   └── test_ledger.py            # Integration tests
└── src/
    ├── memory/
    │   └── memory.py             # The ONLY module that talks to Geniffy SDK
    ├── app/
    │   ├── index.html            # Neo-Brutalist Control Plane UI
    │   └── assets/
    │       ├── styles.css        # Neo-Brutalist design system & responsive layout
    │       ├── app.js            # Live FastAPI bindings, ⌘K palette, GSAP motion & confetti
    │       └── gsap/             # Local GSAP 3.15.1 + ScrollTrigger/SplitText/DrawSVG/Flip
    └── server/
        └── app.py                # FastAPI backend API routes
```

</details>

<details>
<summary><strong>Click to expand FastAPI Control Plane endpoints</strong></summary>

| Method | Route | Geniffy Method | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/state` | `briefing()`, `search()` | Live briefing, dead ends, handoffs, telemetry & compression ratio |
| `POST` | `/api/handoff` | `sources.wait()` | Blocks until queued `source_id`s finish indexing (*Baton Ready*) |
| `POST` | `/api/ask` | `ask()` | Zero-hallucination project Q&A strictly from memory |
| `POST` | `/api/dead-end` | `memories.add()` | Manually log a redacted `[RELAY_EVENT:DEAD_END]` |
| `POST` | `/api/correct` | `memories.correct()` | Retire an outdated memory and save the updated fix |
| `POST` | `/api/forget-memory` | `memories.delete()` | Forget a single memory entry |
| `POST` | `/api/forget-space` | `forget_space()` | Double-confirmed space wipe for `team_relay` |

</details>

---

## 🚀 Run it locally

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

Open **`http://127.0.0.1:8000`** in your browser.

Run the sandbox test suite (auto-logs failures to Geniffy) & sync the baton:

```bash
pytest
python relay.py handoff       # wait for Geniffy indexing ("Baton Ready for Agent B!")
```

Reset the sandbox demo back to the buggy baseline:

```bash
python relay.py reset
```

> **Security:** Never commit `.env`. Keep `GENIFFY_API_KEY` strictly in server code or local terminal environment variables.

---

## 🧩 Tech stack

| Layer | Choice |
| --- | --- |
| **Frontend** | HTML + Neo-Brutalist CSS + Vanilla JS + local GSAP 3.15.1 + Canvas 2D FX |
| **Backend** | Python + FastAPI + Uvicorn |
| **Test Hook & CLI** | Pytest (`conftest.py`) + `relay.py` |
| **AI Agents** | VS Code (Agent A) + Antigravity IDE (Agent B) via Geniffy MCP |
| **Memory** | Geniffy (`geniffy` Python SDK + MCP Server) |

---

## 👤 Team

**Team:** AmongUs

| Name | Role | GitHub |
| --- | --- | --- |
| **Rajat Chakraborty** | Solo Builder | [@CodeWithRajatdev](https://github.com/CodeWithRajatdev) |

---

## ✅ Submission checklist

- [x] `GENIFFY_API_KEY` is used only in server code or the terminal, is not committed, and `.env.example` is included
- [x] Geniffy saves and retrieves information in the core flow, not only in a hello-world call
- [x] Agents share one project space (`team_relay`), and a fresh agent continues the work without re-explaining
- [x] The README explains where and how Geniffy is used, with links to the files
- [x] Only test or consented data is stored, and project memory is isolated in `team_relay`
- [x] The demo shows save, return, retrieve and continue
- [x] The 3-minute video and the slides (PDF) are linked
- [ ] The developer feedback form is submitted

---

<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:EA580C,50:F59E0B,100:17B26A&height=90&section=footer" width="100%" alt="Footer Wave" />
</p>

<p align="center">Built at <a href="https://www.buildathon.studio1hq.com">Buildathon 2026</a> by Studio1 · Memory by <a href="https://geniffy.com">Geniffy</a></p>

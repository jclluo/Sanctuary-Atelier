<div align="center">

<img src="docs/logo.png" width="112" alt="Sanctuary Atelier logo">

# Sanctuary Atelier

**A local-first, dual-mode productivity workbench combining a structured study desk with interactive living companion rooms, a Lofi console, and an auditable local AI assistant.**

**English** | [简体中文](README.zh-CN.md)

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite 6](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Local-First](https://img.shields.io/badge/Storage-Local--First-22C55E)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

</div>

![Sanctuary Atelier — Atelier mode: overview, focus timer, AI companion](docs/preview-atelier.webp)

---

## Highlights

### 1. Dual-Mode Experience: Atelier & Sanctuary
- **Atelier Mode (Structured Desk)**: Clean, keyboard-friendly surfaces for **Overview**, **Tasks** (priorities, due dates, subtasks, drag/reorder), **Calendar** (day/month view + `.ics` import), **Pomodoro** (timestamp-accurate timer, presets, custom intervals, full-screen **Zen Focus**, and **Focus Lock**), **Archival Memo** (auto-saving parchment notebook with one-click promote-to-task), and a **Command Palette** (`Ctrl/Cmd + K`).
- **Sanctuary Mode (Living Companion Rooms)**: Switch seamlessly into interactive scenic rooms without leaving your workflow:
  - **Claude's Sunlit Rotunda Library & Reading Room**: Animated courtyard sky window, drifting dust motes, gilded real-time astronomical wall clock, and interactive companion anchors.
  - **Bathyal Tide Room**: Deep-sea porthole animation, floating ambient particles, companion roaming, and an embedded **3D wall mirror widget** that sleeps cleanly into the wall and flips between Calendar, Pomodoro, and Tasks on demand.
- **Bilingual UI & Adaptive Themes**: Instant English / Simplified Chinese toggle, Light & Dark lighting modes, and dual room palettes (*Claude Library* & *Whale Tide Room*).

<p align="center">
  <img src="docs/sanctuary-claude-desk.webp" width="49%" alt="Claude's sunlit rotunda library, with the focus timer and AI companion panel">
  <img src="docs/sanctuary-claude-reading.webp" width="49%" alt="Claude's gothic reading room at candlelight">
</p>

### 2. Scene Lofi Desk Console
- Built-in persistent audio player with a live 8-bar Web Audio equalizer, **Fisher-Yates no-repeat shuffle** with previous-track history, **auto-play during Focus**, and floating console popups reachable from both the Atelier sidebar and the Sanctuary HUD.
- One track ships with the repo - *Indigo Observatory* - so a fresh clone has sound out of the box.
- Bring your own: drop any `.m4a` into `atelier/public/assets/music/` and add one line to `MUSIC_TRACKS` in `atelier/src/lib/pomodoro.ts`:

  ```ts
  { id: 'my-track', title: 'My Track', zh: '我的曲子', bpm: 72, key: 'D major', secs: 130, lead: 'Felt Piano' },
  ```

  The `id` must match the file name without its extension; the rest is display metadata.

### 3. Local AI Companion with Reviewable Actions
- Connects to a local **[Ollama](https://ollama.com)** instance (with an offline fallback mode when Ollama is not running).
- Ask your companion to triage today's tasks, schedule calendar events, or start a Pomodoro focus block. Every write action produces a structured proposal card with **Apply / Dismiss / Undo** controls and an **Audit** tab.

### 4. Agent Skill Included (External AI Agent Integration)
Sanctuary Atelier ships with a ready-to-use Agent Skill at [`.agents/skills/sanctuary-atelier/SKILL.md`](.agents/skills/sanctuary-atelier/SKILL.md) and a zero-dependency Node CLI at [`.agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs`](.agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs).

Any compatible AI agent (**Antigravity**, **Claude Code**, **Codex**, **OpenCode**, **Cursor**, etc.) can automatically discover this skill and manage your tasks, calendar events, and archival memo:
- **Live sync**: Sends partial entity merges to `http://127.0.0.1:5173/api/workbench-data` when Atelier is running, updating open browser tabs and Sanctuary widgets in real time.
- **Offline fallback**: Atomically updates `atelier/data/workbench.json` (with `.bak` backup and `rev` increment) when the server is closed.

```bash
# Example commands any agent (or you) can run directly
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs list-tasks --status todo
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs add-task --title "Prepare slide deck" --due 2026-12-12 --priority 2
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs add-event --title "Project Sync" --date 2026-12-10 --time 15:00 --end-time 16:00 --color brass
```

> To make the skill available across other workspaces, copy or symlink `.agents/skills/sanctuary-atelier` into your global skills directory (e.g. `~/.agents/skills/sanctuary-atelier`) and set `ATELIER_DATA_FILE` to your local `atelier/data/workbench.json` path.

---

## Quick Start

### Prerequisites
- **Node.js 20+** (22 LTS recommended; see `.nvmrc`)
- **pnpm** (`corepack enable` or `npm install -g pnpm`)

### Install & Run

```bash
git clone <your-repo-url>
cd sanctuary-atelier
pnpm run install:app
pnpm dev
```

Open **http://127.0.0.1:5173** in your browser. Your data is created automatically at `atelier/data/workbench.json`.

### Available Commands

| Command | Description |
| --- | --- |
| `pnpm run install:app` | Install dependencies inside `atelier/` |
| `pnpm dev` | Start local-only server at `http://127.0.0.1:5173` |
| `pnpm dev:lan` | Start with private-LAN access (`0.0.0.0:5173`) for iPad / phone companion use |
| `pnpm typecheck` | Run TypeScript check (`tsc --noEmit`) |
| `pnpm build` | Typecheck and build production bundle into `atelier/dist/` |
| `pnpm preview` | Preview production bundle locally |

### Windows Quick Launch & Native Launcher
- **One-click script**: Double-click [`start-atelier.cmd`](start-atelier.cmd) to start the local server and open your browser.
- **Native Windows launcher (optional)**: Compile the lightweight C# tray/app launcher in [`launcher/`](launcher/AtelierLauncher.cs) with:
  ```powershell
  powershell -ExecutionPolicy Bypass -File launcher\build.ps1
  ```

---

## Local Data, Privacy & Security

- **Zero accounts, zero cloud**: Everything stays on your machine in `atelier/data/workbench.json` (git-ignored by default so personal data is never committed).
- **Safe atomic persistence**: Every write saves a rolling backup (`workbench.json.bak`), writes to a temporary file, and atomically renames into place. You can also export/import full JSON backups from Settings.
- **Strict origin & host guards**: By default the server binds strictly to `127.0.0.1` and rejects non-loopback `Host`/`Origin` headers. When LAN mode (`pnpm dev:lan`) is explicitly enabled, only loopback and RFC-1918 private LAN origins (`10.x`, `192.168.x`, `172.16-31.x`, `*.local`) are accepted.

---

## Repository Structure

```text
.
├── atelier/                                  # Main Vite + React + TypeScript application
│   ├── public/assets/
│   │   ├── music/                            # bundled demo track (.m4a) - add your own here
│   │   ├── scenes/                           # Living Sanctuary room layers & sprites
│   │   └── portraits/                        # Companion portraits
│   ├── src/
│   │   ├── components/
│   │   │   ├── sanctuary/                    # Library, Reading Room & Tide Room canvases + 3D mirror
│   │   │   ├── surfaces/                     # Overview, Tasks, Calendar, Pomodoro, Memo
│   │   │   ├── MusicDeck.tsx                 # Persistent Lofi player + shared MusicConsolePopup
│   │   │   └── CompanionDrawer.tsx           # Local Ollama AI drawer & audit trail
│   │   ├── context/WorkbenchContext.tsx      # Unified state, disk sync & audio engine
│   │   └── lib/                              # Pomodoro engine, i18n, ICS parser, storage
│   └── vite.config.ts                        # Local JSON disk store & private LAN middleware
├── .agents/skills/sanctuary-atelier/         # Cross-agent skill & zero-dependency CLI
│   ├── SKILL.md
│   └── scripts/atelier-cli.mjs
├── launcher/                                 # Optional Windows native C# launcher source
├── start-atelier.cmd                         # Windows quick-start helper
├── README.md                                 # English documentation (default)
└── README.zh-CN.md                           # Simplified Chinese documentation
```

---

## License

[MIT](LICENSE)

<div align="center">

<img src="docs/logo.png" width="112" alt="Sanctuary Atelier logo">

# Sanctuary Atelier

**A local-first, dual-mode productivity workbench pairing a refined study desk with interactive living companion rooms, adaptive room palettes, a Lofi & ambient audio console, and an auditable AI assistant.**

**English** | [简体中文](README.zh-CN.md)

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite 6](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Local-First](https://img.shields.io/badge/Storage-Local--First-22C55E)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

</div>

<p align="center">
  <img src="docs/preview-library-today.jpg" width="49%" alt="Today desk in Claude's Library palette">
  <img src="docs/preview-tide-today.jpg" width="49%" alt="Today desk in the Bathyal Tide Room palette">
</p>

---

## Highlights

### 1. Redesigned Desk & Dual-Mode Architecture
- **Today Hero Dashboard**: Opens with a time-aware serif greeting, daily focus totals, completed count, streak stats, and a live cropped view of your active room that smoothly expands into full-screen Sanctuary mode (`Ctrl/Cmd + Shift + S`). Switching rooms adapts the entire desk palette across four distinct themes—**Claude's Library** (obsidian & amber), **Tide Room** (bathyal navy & glacial cyan), **Cloud Atlas** (astral violet & warm peach), and **First Snow** (moonlit jade & blossom gold)—each with Dark and Light variants on an identical layout.
- **Unified Planning Surfaces**:
  - **Tasks**: Hierarchical subtasks, drag-to-reorder, High / Medium / Low segmented priorities, smart due-date chips with custom calendar popover, one-click **Use for focus** binding, and live status counts.
  - **Calendar**: Monday-first Month / Week / Day views with unified event color tokens, collapsible event composer, custom 24-hour time picker, drag-to-reschedule, and `.ics` import/export.
  - **Focus**: Shared circular desk timer synchronized across Today, Focus, the top navigation tab (`Focus · 24:32`), the Library wall clock, the Tide Room porthole, and the Sky room dials, with exact background-tab completion, full-screen **Zen Focus**, and **Focus Lock**.
  - **Notes**: Ruled archival notebook with baseline-aligned lines, Markdown preview, one-click promote-to-task, and live persistence status (`Saving… / Saved / Not saved, retrying…`).
  - **Command Palette**: Press `Ctrl/Cmd + K` anywhere for instant navigation and quick actions.

### 2. Living Sanctuary Rooms & Adaptive Lighting
- **Claude's Library & Reading Room**:
  - **Time-of-day lighting**: Follows your local clock across **Day** (sunlit courtyard shafts), **Golden Hour** (warm amber dusk), and **Night** (moonlit courtyard + flickering brass desk candle).
  - **Diegetic controls**: Gilded SVG enamel wall clock driving the shared Pomodoro timer, three interactive character anchors (Desk, Courtyard Arch, Marble Gallery), desk bell, glass-styled Todo & Calendar folios, and a pixelated clock-iris dissolve into the candlelit pixel-art **Reading Room**.
- **Bathyal Tide Room**:
  - **2.5D Underwater Porthole**: Animated water refraction, passing humpback whale, six pulsing jellyfish, distant fish schools, caustic reflections, and an etched-glass countdown timer.
  - **Recessed 3D Wall Mirror**: Sleeps cleanly into smoked glass when dormant, shows a clear agenda-first schedule (with tap-to-expand month calendar) on the front, and flips 180° to Focus & Todo controls with full keyboard accessibility (`inert` hidden faces and arrow-key day navigation).
- **Cloud Atlas (Gemini)**:
  - **Observatory above the clouds**: Milky Way sky panorama, brass telescope, moon-phase dial, warm desk lamp, and **Astral Violet / Wisteria Dawn** palettes.
  - **Interactive atmosphere & poses**: Three poses (**Rest**, **Atlas**, **Observe**) with auto-roaming, subtle blinking, flickering lamp glow, rising teacup steam, twinkling starfield, periodic and tap-triggered shooting stars, plus an in-room Pomodoro dial and quick Tasks/Calendar bar.
- **First Snow (White Dragon)**:
  - **Moonlit alpine pavilion**: Cloud-sea mountain peaks, green aurora, snow-dusted white blossoms, floating lotus lanterns, and **Moonlit Jade / Snow Blossom** palettes.
  - **Interactive atmosphere & poses**: Three poses (**Lotus**, **Peaks**, **Pool**) with auto-roaming, natural blinking, animated water ripples (reacting to tail/lantern motion and taps), shimmering moon reflection, drifting petals, plus an in-room Pomodoro dial and quick Tasks/Calendar bar.
- **Zero-Flash Room Switching & Responsive Framing**:
  - Switching between rooms preloads and decodes target scene layers, character rigs, and portraits behind a soft palette-tinted threshold veil before crossfading—eliminating asset pop-in.
  - Enlarged, blurred scene backdrops replace flat black letterbox bars when the companion drawer opens or on narrow screens; phone viewports display a readable **Next** commitment banner and 44 px touch controls.

<p align="center">
  <img src="docs/sanctuary-library.jpg" width="32.5%" alt="Claude's Library with wall clock and sunlit courtyard">
  <img src="docs/sanctuary-tide.jpg" width="32.5%" alt="Tide Room with underwater porthole and recessed 3D mirror">
  <img src="docs/sanctuary-reading.jpg" width="32.5%" alt="Claude's candlelit Reading Room">
</p>
<p align="center">
  <img src="docs/sanctuary-cloud-atlas.webp" width="49%" alt="Cloud Atlas observatory with Gemini">
  <img src="docs/sanctuary-first-snow.webp" width="49%" alt="First Snow moonlit pavilion with White Dragon">
</p>

### 3. Persistent Lofi Desk Console & 6-Layer Ambient Soundscapes
- Full-width bottom music strip on the desk and compact expandable disc pill inside Sanctuary rooms, featuring **Atelier Sessions** (8 original acoustic-sampled instrumental compositions) and **Atelier Radio** (7 curated Lofi tracks), a live 8-bar Web Audio equalizer, **Fisher-Yates no-repeat shuffle** with previous-track history, and **auto-play during Focus**.
- **6-Layer Field-Recorded Ambient Soundscapes**: Blend seamless stereo nature and room loops (*Rain on Glass*, *Distant Thunder*, *Forest Breeze*, *Ocean Waves*, *Fireplace*, *Night Garden*) with independent **0–100%** sliders and one-click presets (*Stormy Study*, *Forest Rain*, *Deep Tide*, *Midnight Hearth*). See [`atelier/public/assets/ambient/field/credits.txt`](atelier/public/assets/ambient/field/credits.txt) for CC0 / CC BY 4.0 audio attribution.
- *Indigo Observatory* ships bundled with the repo so a fresh clone has audio out of the box. Drop any additional `.m4a` into `atelier/public/assets/music/` and register it with a unique `slot` in `atelier/src/lib/pomodoro.ts`:

  ```ts
  { slot: 19, id: 'my-track', title: 'My Track', zh: '我的曲子', bpm: 72, key: 'D major', secs: 130, lead: 'Felt Piano' },
  ```

### 4. Flexible AI Companion (Local Ollama + Cloud / Custom APIs)
- Connect to local **[Ollama](https://ollama.com)** (automatically picks the first available local model when unconfigured) or switch in Settings to:
  - **OpenAI & OpenAI-Compatible** (presets for **OpenAI**, **DeepSeek**, **OpenRouter**, plus custom gateways)
  - **Anthropic Claude** (native `/v1/messages` API)
  - **Google Gemini** (native `generateContent` API)
  - **Offline Local Fallback** when no backend is configured
- All companion write actions (add/complete/delete task, add event, start Pomodoro) appear as reviewable proposal cards with **Apply / Dismiss / Undo** controls and a persistent **Audit** tab.

### 5. Built-in Agent Skill — Let External AI Agents Edit Tasks & Calendar
Sanctuary Atelier includes a ready-to-use Agent Skill at [`.agents/skills/sanctuary-atelier/SKILL.md`](.agents/skills/sanctuary-atelier/SKILL.md) paired with a zero-dependency Node CLI at [`.agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs`](.agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs).

External AI agents (**Antigravity**, **Claude Code**, **Codex**, **OpenCode**, **Cursor**, etc.) can automatically discover it and read/edit your workspace:
- **Tasks**: list, add, update title/priority/due date/status, mark complete, or delete.
- **Calendar**: list, add timed or all-day events, reschedule (preserving duration), edit details, or delete.
- **Archival Memo**: read, replace, or append notes.
- **Live sync + offline fallback**: Uses `http://127.0.0.1:5173/api/workbench-data` while Atelier is running (updating open tabs and the Sanctuary wall mirror automatically), and falls back to atomic merge writes on `atelier/data/workbench.json` when closed.

```bash
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs list-tasks --status todo
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs add-task --title "Prepare slide deck" --due 2026-12-12 --priority 2
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs complete-task --match "Prepare slide deck"
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs add-event --title "Project Sync" --date 2026-12-10 --time 15:00 --end-time 16:00 --color brass
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs update-event --match "Project Sync" --date 2026-12-11 --time 16:30
```

> To expose the skill across other workspaces, copy or symlink `.agents/skills/sanctuary-atelier` into your global skills folder (e.g. `~/.agents/skills/sanctuary-atelier`) and set `ATELIER_DATA_FILE` to your `atelier/data/workbench.json` path.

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

Open **http://127.0.0.1:5173** in your browser. Your local workspace file is created automatically at `atelier/data/workbench.json`.

### Available Commands

| Command | Description |
| --- | --- |
| `pnpm run install:app` | Install dependencies inside `atelier/` |
| `pnpm dev` | Start local-only server at `http://127.0.0.1:5173` |
| `pnpm dev:lan` | Start with private-LAN access (`0.0.0.0:5173`) for iPad / phone use |
| `pnpm typecheck` | Run TypeScript check (`tsc --noEmit`) |
| `pnpm build` | Typecheck and build production bundle into `atelier/dist/` |
| `pnpm preview` | Preview production bundle locally |

### Windows Quick Launch & Native Launcher
- **One-click script**: Double-click [`start-atelier.cmd`](start-atelier.cmd) to start the server and open your browser.
- **Native Windows launcher (optional)**: Compile the lightweight C# tray launcher in [`launcher/`](launcher/AtelierLauncher.cs):
  ```powershell
  powershell -ExecutionPolicy Bypass -File launcher\build.ps1
  ```

---

## Local Data Safety, Privacy & Security

- **Zero accounts, zero cloud**: All tasks, events, memos, and focus logs stay locally in `atelier/data/workbench.json` (git-ignored by default).
- **Resilient persistence & daily snapshots**:
  - Failed saves keep pending data and deletion IDs queued, retry with exponential backoff, and display a persistent unsaved banner with manual retry.
  - Corrupt `workbench.json` files refuse writes with `409`, quarantine the broken file to `workbench.corrupt-<timestamp>.json`, and leave backups untouched.
  - Atomic writes maintain rolling daily snapshots in `atelier/data/backups/workbench-YYYY-MM-DD.json` (keeping the last 14 days), alongside full JSON export/import in Settings.
- **Server-side secret isolation & proxy hardening**:
  - AI API keys are stored exclusively server-side in `atelier/data/secrets.json` (or environment variables such as `ATELIER_AI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`) and are never written to `workbench.json` or returned by `GET /api/workbench-data`.
  - `/api/ai-proxy` enforces a configured provider URL allowlist (blocking loopback, private LAN, and link-local/metadata SSRF targets), caps request bodies at 5 MB (`413`), requires a per-session token in LAN mode, and never double-sends requests after a timeout.
  - By default the server binds strictly to `127.0.0.1`; `pnpm dev:lan` restricts origins to loopback and RFC-1918 private LAN addresses.

---

## Repository Structure

```text
.
├── atelier/                                  # Main Vite + React + TypeScript application
│   ├── public/assets/
│   │   ├── ambient/                          # 6 seamless stereo ambient soundscape stems
│   │   ├── fonts/                            # Bundled local display & UI webfonts
│   │   ├── music/                            # Bundled demo track (.m4a) — add your own here
│   │   ├── portraits/                        # Companion expression portraits
│   │   └── scenes/                           # Living Sanctuary room masks, rigs & underwater layers
│   ├── src/
│   │   ├── components/
│   │   │   ├── sanctuary/                    # Library, Reading Room, Tide Room, Cloud Atlas, First Snow & 3D mirror
│   │   │   ├── surfaces/                     # Today (Overview), Tasks, Calendar, Focus, Notes
│   │   │   ├── AtelierLayout.tsx             # Navigation masthead, surfaces & persistent audio strip
│   │   │   ├── CompanionDrawer.tsx           # Ollama / Cloud API companion drawer & audit trail
│   │   │   ├── DeskFields.tsx                # Custom date, 24h time, priority & task pickers
│   │   │   ├── DeskTimer.tsx                 # Shared Pomodoro dial across Today & Focus
│   │   │   ├── MonthGrid.tsx                 # Shared Monday-first accessible month grid
│   │   │   ├── MusicDeck.tsx                 # Persistent Lofi player & ambient mixer console
│   │   │   ├── RoomBanner.tsx                # Live cropped room hero & greeting banner
│   │   │   └── SettingsModal.tsx             # Theme, language, server-side AI keys & backups
│   │   ├── context/WorkbenchContext.tsx      # Unified state, dirty-tracked disk sync & transitions
│   │   └── lib/                              # Room registry, clock store, asset preloader, calendar, AI, i18n, ICS, storage
│   └── vite.config.ts                        # Hardened local JSON store, daily snapshots, secrets & AI proxy
├── .agents/skills/sanctuary-atelier/         # Cross-agent skill & zero-dependency CLI
├── docs/                                     # Logo & interface preview screenshots
├── launcher/                                 # Optional Windows native C# tray launcher
├── start-atelier.cmd                         # Windows quick-start helper
├── README.md                                 # English documentation (default)
└── README.zh-CN.md                           # Simplified Chinese documentation
```

---

## License

[MIT](LICENSE)

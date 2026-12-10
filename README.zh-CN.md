<div align="center">

<img src="docs/logo.png" width="112" alt="Sanctuary Atelier logo">

# Sanctuary Atelier

**一款本地优先的双模式桌面效率工作台：将结构化书桌工具与实景交互陪伴房间、Lofi 音乐台及可审计的本地 AI 伙伴融为一体。**

[English](README.md) | **简体中文**

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite 6](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Local-First](https://img.shields.io/badge/Storage-Local--First-22C55E)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

</div>

![Sanctuary Atelier 工作台模式：总览、专注计时与本地 AI 伙伴](docs/preview-atelier.webp)

---

## 核心特性

### 1. 双模式体验：Atelier 工作台 & Sanctuary 陪伴房间
- **Atelier 工作台模式**：提供 **总览（Overview）**、**待办（Tasks）**（优先级、截止日期、子任务、排序）、**日程（Calendar）**（支持 `.ics` 导入）、**番茄钟（Pomodoro）**（基于时间戳精准计时、预设/自定义时长、全屏 **Zen 专注模式** 与 **专注锁**）、**手账备忘录（Archival Memo）**（自动落盘、支持一键转为任务）以及全局命令面板（`Ctrl/Cmd + K`）。
- **Sanctuary 实景陪伴模式**：无需跳出工作流，即可切换至可交互的沉浸式房间：
  - **Claude 穹顶书房 & 阅读室**：日光庭院窗景动画、浮尘微粒、真实走针的天文齿轮挂钟，以及多锚点陪伴交互。
  - **深海潮汐室（Tide Room）**：海底圆窗动态景深、漂浮微粒、角色自主漫游，以及嵌入右墙的 **3D 魔镜组件**（平时自然休眠融入墙面，唤起后可翻转切换日历、番茄钟与待办）。
- **双语界面与多套氛围主题**：一键切换英文 / 简体中文、明暗光线，以及 *Claude 书斋* / *深海潮汐室* 两套房间配色。

<p align="center">
  <img src="docs/sanctuary-claude-desk.webp" width="49%" alt="Claude 的圆厅书房，右侧是专注计时与 AI 伙伴面板">
  <img src="docs/sanctuary-claude-reading.webp" width="49%" alt="Claude 的烛光阅读室">
</p>

### 2. 场景 Lofi 音乐台
- 常驻播放器，带 8 段实时 Web Audio 频谱、**Fisher-Yates 不重复随机**（保留上一条历史）、**专注时自动播放**，以及 Atelier 侧栏和 Sanctuary 右上角均可调出的悬浮控制台。
- 仓库里随附一首 *靛紫观星台（Indigo Observatory）*，fresh clone 下来直接有声音。
- 想加自己的曲子：把 `.m4a` 放进 `atelier/public/assets/music/`，再到 `atelier/src/lib/pomodoro.ts` 的 `MUSIC_TRACKS` 里加一行：

  ```ts
  { id: 'my-track', title: 'My Track', zh: '我的曲子', bpm: 72, key: 'D major', secs: 130, lead: 'Felt Piano' },
  ```

  `id` 必须和文件名（去掉扩展名）一致，其余字段只是展示信息。

### 3. 本地 AI 伙伴与写操作审计
- 原生对接本地 **[Ollama](https://ollama.com)**（离线时自动降级到本地智能模式），可通过对话整理今日待办、排入日程或开启番茄专注。
- 所有写操作均先生成可审查的动作卡片，支持一键 **确认执行 / 忽略 / 撤销（Undo）** 与完整审计记录。

### 4. 内置 Agent Skill（支持其他 AI Agent 直接管理待办与日历）
仓库自带标准化 Agent Skill：[`.agents/skills/sanctuary-atelier/SKILL.md`](.agents/skills/sanctuary-atelier/SKILL.md)，并附带零依赖 Node CLI：[`.agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs`](.agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs)。

任何支持 Agent Skills 的工具（**Antigravity**、**Claude Code**、**Codex**、**OpenCode**、**Cursor** 等）打开本仓库即可自动识别该技能，安全地读写你的任务、日历日程与备忘录：
- **在线实时同步**：检测到本地服务运行时，自动通过 `http://127.0.0.1:5173/api/workbench-data` 做实体级增量合并，浏览器与 Sanctuary 墙镜中的任务和日历会实时刷新。
- **离线原子落盘**：服务未启动时，自动回退为对 `atelier/data/workbench.json` 的原子读写（写前备份 `.bak`、递增 `rev`、临时文件替换），不破坏其他配置与专注记录。

```bash
# 任意 Agent（或你在终端）均可直接调用
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs list-tasks --status todo
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs add-task --title "整理周报" --due 2026-12-12 --priority 2
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs add-event --title "项目复盘" --date 2026-12-10 --time 15:00 --end-time 16:00 --color brass
```

> 如希望在其他工作区也能让 Agent 调用本技能，可将 `.agents/skills/sanctuary-atelier` 复制或软链接到全局技能目录（如 `~/.agents/skills/sanctuary-atelier`），并设置环境变量 `ATELIER_DATA_FILE` 指向本地的 `atelier/data/workbench.json`。

---

## 快速开始

### 环境要求
- **Node.js 20+**（推荐 22 LTS，见 `.nvmrc`）
- **pnpm**（执行 `corepack enable` 或 `npm install -g pnpm`）

### 安装与启动

```bash
git clone <your-repo-url>
cd sanctuary-atelier
pnpm run install:app
pnpm dev
```

浏览器打开 **http://127.0.0.1:5173** 即可使用。首次运行会在 `atelier/data/workbench.json` 自动初始化本地数据文件。

### 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm run install:app` | 安装 `atelier/` 目录依赖 |
| `pnpm dev` | 启动仅本机访问的开发服务（`http://127.0.0.1:5173`） |
| `pnpm dev:lan` | 启动局域网模式（`0.0.0.0:5173`），方便 iPad / 手机同屏联动 |
| `pnpm typecheck` | 执行 TypeScript 类型检查（`tsc --noEmit`） |
| `pnpm build` | 类型检查并构建生产包至 `atelier/dist/` |
| `pnpm preview` | 本地预览生产构建 |

### Windows 快捷启动与原生启动器
- **一键脚本**：双击 [`start-atelier.cmd`](start-atelier.cmd) 即可启动服务并自动打开浏览器。
- **原生 Windows 启动器（可选）**：如需编译 [`launcher/`](launcher/AtelierLauncher.cs) 中的轻量 C# 桌面启动器，运行：
  ```powershell
  powershell -ExecutionPolicy Bypass -File launcher\build.ps1
  ```

---

## 本地数据、隐私与安全

- **零账号、零云端**：所有待办、日程、备忘与专注统计均存储在本地 `atelier/data/workbench.json`（默认已加入 `.gitignore`，不会误提交个人数据）。
- **原子落盘与备份**：每次写入都会自动保留 `workbench.json.bak` 备份并通过 `.tmp` 原子替换；设置页也提供完整的 JSON 导入导出。
- **严格的来源保护**：默认仅监听 `127.0.0.1` 并拦截非本机 `Host`/`Origin` 请求；显式开启 `pnpm dev:lan` 后，也仅放行本机及 RFC-1918 私有局域网网段（`10.x`、`192.168.x`、`172.16-31.x`、`*.local`）。

---

## 目录结构

```text
.
├── atelier/                                  # 主应用（Vite + React + TypeScript）
│   ├── public/assets/
│   │   ├── music/                            # 随仓库附带的 demo 曲目（.m4a），想加自己的歌放这里
│   │   ├── scenes/                           # Sanctuary 房间场景图层与立绘
│   │   └── portraits/                        # 伙伴头像
│   ├── src/
│   │   ├── components/
│   │   │   ├── sanctuary/                    # 书房、阅读室、潮汐室画布与 3D 魔镜
│   │   │   ├── surfaces/                     # 总览、待办、日历、番茄钟、备忘录
│   │   │   ├── MusicDeck.tsx                 # 常驻 Lofi 音乐台与共享弹窗控制台
│   │   │   └── CompanionDrawer.tsx           # 本地 Ollama AI 抽屉与审计日志
│   │   ├── context/WorkbenchContext.tsx      # 统一状态、磁盘同步与音频引擎
│   │   └── lib/                              # 番茄钟引擎、双语词典、ICS 解析与存储
│   └── vite.config.ts                        # 本地 JSON 磁盘存储与局域网中间件
├── .agents/skills/sanctuary-atelier/         # 跨 Agent 技能与零依赖 CLI
│   ├── SKILL.md
│   └── scripts/atelier-cli.mjs
├── launcher/                                 # 可选 Windows 原生 C# 启动器源码
├── start-atelier.cmd                         # Windows 快捷启动脚本
├── README.md                                 # 英文文档（默认）
└── README.zh-CN.md                           # 简体中文文档
```

---

## 开源协议

[MIT](LICENSE)

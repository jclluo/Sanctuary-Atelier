<div align="center">

<img src="docs/logo.png" width="112" alt="Sanctuary Atelier logo">

# Sanctuary Atelier

**一款本地优先的双模式桌面效率工作台：将精致的书桌规划工具、实景动态陪伴房间、自适应房间配色、Lofi 与环境音混音台及可审计的 AI 伙伴融为一体。**

[English](README.md) | **简体中文**

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite 6](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Local-First](https://img.shields.io/badge/Storage-Local--First-22C55E)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

</div>

<p align="center">
  <img src="docs/preview-library-today.jpg" width="49%" alt="Claude 图书馆配色下的 Today 总览界面">
  <img src="docs/preview-tide-today.jpg" width="49%" alt="深海潮汐室配色下的 Today 总览界面">
</p>

---

## 核心特性

### 1. 全新书桌界面与双模式联动
- **Today 总览头图**：顶部集成随本地时间变化的衬线问候语、当日专注时长/完成数/连续天数统计，以及当前房间的实时实景预览；按 `Ctrl/Cmd + Shift + S` 或点击头图即可平滑跨入全屏 Sanctuary 模式。切换房间时，整套桌面会在四套主题间无缝换肤——**Claude 图书馆**（黑曜石与暖琥珀）、**深海潮汐室**（深海蓝灰与冰青）、**云上星台**（星河紫夜 / 紫藤晨曦）与**初雪神域**（月下青玉 / 雪中白梅），每套均支持深浅双色。
- **统一的定制规划页面**：
  - **待办（Tasks）**：支持多层子任务、拖拽排序、高/中/低分段优先级控件、带自定义日历弹层的快捷截止日期胶囊、一键绑定专注任务（**用于专注**）以及实时状态统计。
  - **日历（Calendar）**：全站统一周一为首日的月/周/日视图、统一日程色标、可折叠新建表单、24 小时制自定义时间选择器、拖拽改期与 `.ics` 导入导出。
  - **专注（Focus）**：Today、Focus、顶栏标签（`专注 · 24:32`）、书房挂钟、潮汐室圆窗与云上/初雪房间表盘共享同一倒计时；采用独立时钟订阅避免全局高频重渲染，并支持后台标签页准时结束提醒、全屏 **Zen 专注**与**专注锁**。
  - **手记（Notes）**：行高与横线精准对齐的归档笔记本，支持 Markdown 预览、一键转为待办以及实时落盘状态指示（`正在保存… / 已保存 / 未保存，正在重试…`）。
  - **命令面板**：任意页面按 `Ctrl/Cmd + K` 呼出全局搜索与快捷操作。

### 2. 实景陪伴房间与昼夜光影
- **Claude 穹顶书房 & 阅读室**：
  - **本地时间昼夜光影**：自动随本机时间切换 **白昼**（日光庭院光束）、**黄昏**（低角度暖金余晖）与 **深夜**（月色庭院 + 桌面摇曳烛火），让深夜问候与室内光感完全一致。
  - **场景化交互组件**：左墙鎏金 SVG 挂钟直接控制共享番茄钟，支持书桌/庭院拱门/大理石长廊三锚点切换、桌面黄铜铃、磨砂玻璃风待办与日历手记面板，以及带像素溶解时钟光圈的烛光像素风 **阅读室**。
- **深海潮汐室（Tide Room）**：
  - **2.5D 海底圆窗**：多层水波折射、巡游座头鲸、6 只异步律动水母、远处鱼群、焦散光斑与刻在玻璃上的倒计时。
  - **嵌入式 3D 智能墙镜**：休眠时自然融入烟熏玻璃墙面，唤起后默认展示清晰大字今日日程（点击可展开完整月历），并可 3D 翻转至番茄钟与待办面，完整支持键盘无障碍操作（隐藏面 `inert` 防误触、方向键切日期）。
- **云上星台（Cloud Atlas · 极米喵）**：
  - **云海观星室**：银河星空穹顶、黄铜望远镜、月相挂盘、暖光台灯与 **星河紫夜 / 紫藤晨曦** 双色主题。
  - **动态氛围与交互**：支持 **小憩 / 星图 / 观星** 三种姿势及定时自动漫游，带自然眨眼、闪烁星海、定时与点击触发的流星雨、台灯暖晕、茶杯热气、睡眠星尘轨迹，以及房间内嵌番茄钟圆盘与待办/日历快捷栏。
- **初雪神域（First Snow · 小白）**：
  - **月下雪峰亭台**：云海雪山、极光夜空、覆雪白梅、水面浮灯与 **月下青玉 / 雪中白梅** 双色主题。
  - **动态氛围与交互**：支持 **捧莲 / 望山 / 放灯** 三种姿势及定时自动漫游，带自然眨眼、随龙尾/莲灯与点击扩散的水面涟漪、月光波纹、飘落花瓣与莲灯微光，以及房间内嵌番茄钟圆盘与待办/日历快捷栏。
- **零闪现跨房过渡 & 自适应画面**：
  - 在不同房间之间切换时，自动预加载并解码目标房间的场景图层、角色立绘与头像，配合对应色调的柔和过渡轻纱平滑溶入，彻底消除首次切换时的逐层弹出。
  - 房间四周采用放大模糊的同场景底图填满留白，不再出现死黑边框；手机窄屏下顶部自动展示“下一项日程”横条及 44 px 触控栏。

<p align="center">
  <img src="docs/sanctuary-library.jpg" width="32.5%" alt="Claude 穹顶书房与鎏金挂钟">
  <img src="docs/sanctuary-tide.jpg" width="32.5%" alt="深海潮汐室与嵌入式 3D 魔镜">
  <img src="docs/sanctuary-reading.jpg" width="32.5%" alt="Claude 的烛光阅读室">
</p>
<p align="center">
  <img src="docs/sanctuary-cloud-atlas.webp" width="49%" alt="云上星台与极米喵">
  <img src="docs/sanctuary-first-snow.webp" width="49%" alt="初雪神域与小白">
</p>

### 3. 常驻 Lofi 音乐台 & 6 路实录环境音混音台
- 书桌底部常驻整条音乐栏，Sanctuary 顶部收纳为紧凑唱片胶囊；曲库包含 **Atelier Sessions**（8 首原声采样器乐新曲）与 **Atelier Radio**（7 首精选 Lofi 曲目），内置 8 段实时 Web Audio 频谱、**Fisher-Yates 不重复随机**（保留上一首历史）与**专注时自动播放**。
- **6 路实地录制立体声环境音**：支持细雨、远雷、林风、海浪、壁炉、夜虫独立 **0–100%** 混音调节，以及一键氛围预设（雷雨书斋、雨中森林、深海夜潮、午夜壁炉）；CC0 / CC BY 4.0 音频署名见 [`atelier/public/assets/ambient/field/credits.txt`](atelier/public/assets/ambient/field/credits.txt)。
- 仓库默认随附 *靛紫观星台（Indigo Observatory）*，开箱即有声。想添加自己的曲目，将 `.m4a` 放进 `atelier/public/assets/music/` 并在 `atelier/src/lib/pomodoro.ts` 中使用唯一 `slot` 注册一行即可：

  ```ts
  { slot: 19, id: 'my-track', title: 'My Track', zh: '我的曲子', bpm: 72, key: 'D major', secs: 130, lead: 'Felt Piano' },
  ```

### 4. 灵活的 AI 伙伴（本地 Ollama + 云端 / 自定义 API）
- 支持本地 **[Ollama](https://ollama.com)**（未指定模型时自动选用首个已检测到的本地模型），也可在设置中切换至：
  - **OpenAI 及兼容接口**（内置 **OpenAI**、**DeepSeek**、**OpenRouter** 一键预设及自定义网关）
  - **Anthropic Claude**（原生 `/v1/messages`）
  - **Google Gemini**（原生 `generateContent`）
  - **离线本地模式**：无后端时自动降级，依然可体验任务与日程卡片
- 所有写入动作（增删改待办、排日程、开番茄钟）均以可审阅卡片呈现，支持 **确认执行 / 忽略 / 撤销（Undo）** 与完整审计记录。

### 5. 内置 Agent Skill — 让外部 AI Agent 直接读写待办与日历
仓库内置标准 Agent Skill：[`.agents/skills/sanctuary-atelier/SKILL.md`](.agents/skills/sanctuary-atelier/SKILL.md) 与零依赖 CLI：[`.agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs`](.agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs)。

外部 AI Agent（**Antigravity**、**Claude Code**、**Codex**、**OpenCode**、**Cursor** 等）可自动发现并直接管理你的工作台数据：
- **待办（Tasks）**：查询、新增、更新标题/优先级/截止日期/状态、完成或删除。
- **日历（Calendar）**：查询、新增定时或全天日程、改期（自动保留原时长）、编辑或删除。
- **手记（Memo）**：读取、替换或追加笔记。
- **在线同步 + 离线原子落盘**：服务运行时走 `http://127.0.0.1:5173/api/workbench-data` 实时同步浏览器与墙镜；关闭时自动回退为对 `atelier/data/workbench.json` 的原子合并写入。

```bash
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs list-tasks --status todo
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs add-task --title "整理周报" --due 2026-12-12 --priority 2
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs complete-task --match "整理周报"
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs add-event --title "项目复盘" --date 2026-12-10 --time 15:00 --end-time 16:00 --color brass
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs update-event --match "项目复盘" --date 2026-12-11 --time 16:30
```

> 若要在其他目录也让外部 Agent 调用本技能，可将 `.agents/skills/sanctuary-atelier` 复制或软链接到全局技能目录（如 `~/.agents/skills/sanctuary-atelier`），并设置环境变量 `ATELIER_DATA_FILE` 指向本地 `atelier/data/workbench.json`。

---

## 快速开始

### 环境要求
- **Node.js 20+**（推荐 22 LTS，见 `.nvmrc`）
- **pnpm**（`corepack enable` 或 `npm install -g pnpm`）

### 安装与启动

```bash
git clone <your-repo-url>
cd sanctuary-atelier
pnpm run install:app
pnpm dev
```

打开浏览器访问 **http://127.0.0.1:5173**。本地数据文件会自动初始化在 `atelier/data/workbench.json`。

### 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm run install:app` | 安装 `atelier/` 目录依赖 |
| `pnpm dev` | 启动仅本机访问服务（`http://127.0.0.1:5173`） |
| `pnpm dev:lan` | 启动私有局域网模式（`0.0.0.0:5173`），供 iPad / 手机联动 |
| `pnpm typecheck` | 运行 TypeScript 类型检查（`tsc --noEmit`） |
| `pnpm build` | 类型检查并构建生产包至 `atelier/dist/` |
| `pnpm preview` | 本地预览生产构建 |

### Windows 快捷启动与原生托盘启动器
- **一键脚本**：双击 [`start-atelier.cmd`](start-atelier.cmd) 启动服务并自动打开浏览器。
- **原生 Windows 托盘启动器（可选）**：编译 [`launcher/`](launcher/AtelierLauncher.cs)：
  ```powershell
  powershell -ExecutionPolicy Bypass -File launcher\build.ps1
  ```

---

## 数据安全、隐私与本地防护

- **零账号、零云端**：所有待办、日程、笔记与专注记录均留在本地 `atelier/data/workbench.json`（默认已 git-ignore）。
- **高可靠持久化与每日快照**：
  - 保存失败时会保留未写入数据与待删除 ID，按指数退避自动重试，并在界面常驻“未保存”提示条与手动重试按钮。
  - 若 `workbench.json` 损坏，写入请求直接返回 `409` 拒绝覆盖，将损坏文件隔离至 `workbench.corrupt-<timestamp>.json`，完好保留备份。
  - 写入采用 `.tmp` 原子替换，并在 `atelier/data/backups/workbench-YYYY-MM-DD.json` 滚动保留最近 14 天的每日快照；设置页同时支持完整 JSON 导入导出。
- **服务端密钥隔离与代理加固**：
  - AI API Key 仅存放在本机服务端 `atelier/data/secrets.json`（或 `ATELIER_AI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` 等环境变量），绝不写入 `workbench.json`，也不会通过 `GET /api/workbench-data` 下发给浏览器或局域网设备。
  - `/api/ai-proxy` 强制校验已配置的公网 provider 白名单（拦截本机、内网与 metadata SSRF 地址）、限制请求体最大 5 MB（超限返回 `413`）、LAN 模式强制校验会话 token，且代理超时后不再直连重发以防重复计费。
  - 默认仅绑定 `127.0.0.1`；开启 `pnpm dev:lan` 后仅放行本机及 RFC-1918 私有局域网来源。

---

## 目录结构

```text
.
├── atelier/                                  # 主应用（Vite + React + TypeScript）
│   ├── public/assets/
│   │   ├── ambient/                          # 6 路无缝循环立体声环境音
│   │   ├── fonts/                            # 本地内置字体文件
│   │   ├── music/                            # 随仓库附带的 demo 曲目（.m4a），可自行扩展
│   │   ├── portraits/                        # 伙伴表情头像
│   │   └── scenes/                           # Sanctuary 房间遮罩、角色立绘与海底图层
│   ├── src/
│   │   ├── components/
│   │   │   ├── sanctuary/                    # 书房、阅读室、潮汐室、云上星台、初雪神域画布与 3D 魔镜
│   │   │   ├── surfaces/                     # Today 总览、待办、日历、专注、手记页面
│   │   │   ├── AtelierLayout.tsx             # 顶栏导航、工作区宿主与常驻底部音乐栏
│   │   │   ├── CompanionDrawer.tsx           # Ollama / 云端 API 伙伴抽屉与审计日志
│   │   │   ├── DeskFields.tsx                # 自定义日期、24 小时时间、优先级与任务选择器
│   │   │   ├── DeskTimer.tsx                 # Today 与 Focus 共享的番茄钟表盘
│   │   │   ├── MonthGrid.tsx                 # 全站共享的周一首日无障碍月历网格
│   │   │   ├── MusicDeck.tsx                 # 常驻 Lofi 播放器与 6 路环境音混音台
│   │   │   ├── RoomBanner.tsx                # 实时裁切房间头图与时段问候栏
│   │   │   └── SettingsModal.tsx             # 外观、双语、服务端 API Key 管理与备份
│   │   ├── context/WorkbenchContext.tsx      # 统一状态、脏标记落盘同步与跨房预加载过渡
│   │   └── lib/                              # 房间注册表、独立时钟订阅、资产预加载、日历、AI、双语、ICS 与存储
│   └── vite.config.ts                        # 本地 JSON 磁盘存储、每日快照、密钥管理与安全 AI 代理
├── .agents/skills/sanctuary-atelier/         # 跨 Agent 技能与零依赖 CLI
├── docs/                                     # 品牌 Logo 与界面预览图
├── launcher/                                 # 可选 Windows 原生 C# 托盘启动器源码
├── start-atelier.cmd                         # Windows 快捷启动脚本
├── README.md                                 # 英文文档（默认）
└── README.zh-CN.md                           # 简体中文文档
```

---

## 开源协议

[MIT](LICENSE)

# AI Authorship

English · [简体中文](README.zh-CN.md)

![AI Authorship — 清晰区分你写的内容与各 AI 写入的段落](docs/cover.png)

一个轻量的 Obsidian 插件：使用标准 HTML 注释标记（`ai-block`）将 AI 自动写入的 Markdown 段落与人工撰写内容清晰区分开来，保持笔记 100% 纯文本、可在任意编辑器中干净阅读。

![演示：Live Preview 左侧标尺、悬停显示认领按钮、点击展开原始 HTML 注释、一键认领以及纯文本 Source Mode](docs/demo.gif)

默认主题与自定义主题（含 [Cairn Theme](https://github.com/iBlinkQ/cairn-theme)）浅色、暗色模式均开箱即用：

![AI Authorship 在默认主题浅/暗色与 Cairn 主题浅/暗色下的渲染效果](docs/themes.png)

开箱即默认预置 **GPT**、**Claude**、**Antigravity** 三组 2px 双色渐变标尺——在设置页可从 **8 组渐变预设**、**16 种热门 Agent 纯色**或自定义起止双 hex 中一键切换：

![AI Authorship 设置页颜色选择器：1 排 8 枚双色渐变、2 排 16 枚纯色、自定义双 hex 输入，以及右侧 GPT / Claude / Antigravity 的 2px 双色渐变标尺实时效果](docs/colors-zh.png)

## 60 秒快速上手（给 AI 智能体配置规则）

当 Claude Code、Codex、Cursor、Antigravity 或定时 Bot 开始往你的 Obsidian 仓库写入内容时，只需把下面这段规则粘贴进 `AGENTS.md`、`CLAUDE.md`、Cursor 规则或智能体系统提示词即可（也可在 **设置 → AI Authorship** 点击 **「复制规则」** 按钮或命令面板一键复制）：

```markdown
## AI Authorship (ai-block)

- Unmarked Markdown represents human-authored writing. Never wrap or overwrite human paragraphs.
- Wrap every AI-written or automated Markdown block with standalone HTML comment markers:
  `<!-- ai-block source="<Tool or Product>" [author="<Persona>"] mode="auto" date="YYYY-MM-DD" -->`
  ...native Markdown content...
  `<!-- /ai-block -->`
- Required: `source` (e.g. `"Claude Code"`, `"Codex"`, `"Save to Obsidian"`, `"Orca Bot"`). Optional: `author` (persona name), `mode` (`"auto"` or `"assist"`), `date` (`"YYYY-MM-DD"`).
- On same-day reruns, replace only the matching `ai-block` for the same `source`, `author`, and `date`.
```

配套技能 [Save to Obsidian](https://github.com/iBlinkQ/save-to-obsidian) 也已支持在初始化时选择开启 `ai-block` 标注并自动引导安装本插件。

## 开放微契约（`ai-block`）

标记格式极简且不绑定任何工具或厂商，任何技能、脚本、MCP 服务或插件都可以安全输出：

```markdown
<!-- ai-block source="Orca Bot" author="Jason" mode="auto" date="2026-12-26" -->
1. Released `v0.3.2` to staging and verified regression tests.
2. Synced missing audio assets.
<!-- /ai-block -->
```

纯工具或资讯源（无具体角色写入者）可省略 `author`：

```markdown
<!-- ai-block source="AIHOT" mode="auto" date="2026-12-28" -->
Daily summary...

- **Headline**: Details...
<!-- /ai-block -->
```

| 属性 | 是否必填 | 含义 |
| --- | --- | --- |
| `source` | 必填 | 产品、平台或工具名称（如 `"Claude Code"`、`"Save to Obsidian"`、`"Orca Bot"`、`"AIHOT"`） |
| `author` | 可选 | 具体写入者或 Bot 角色名（如 `"Jason"`、`"Tina"`） |
| `mode` | 可选 | `"auto"`（左侧实线标尺，默认）或 `"assist"`（左侧虚线标尺） |
| `date` | 可选 | 写入或运行日期（`"YYYY-MM-DD"`） |

即使不安装本插件，笔记在 Obsidian 和任何其他 Markdown 编辑器中仍 100% 干净可读。

## 核心特性

- **Live Preview（CodeMirror 6）**：将首行注释折叠为克制的右上角来源/作者角标，无空行收起尾行注释，并在左侧绘制 2px 作者标尺（不干扰列表缩进与嵌套）。点击角标或将光标移入注释行即可展开原始注释；切换到 Source Mode 保持纯源码零装饰。
- **一键认领**：审阅并修改完 AI 内容后，悬停角标点击 `✓`，或运行 `Claim current AI block as human`，即可单步原子移除首尾注释（支持 `Cmd+Z` / `Ctrl+Z` 一键撤销）。
- **Reading View（`MarkdownPostProcessor`）**：在阅读视图中呈现一致的左侧标尺与右上角角标，并自动隐藏仅含注释的空区块。
- **围栏代码块与 Frontmatter 防误伤**：自动跳过 YAML Frontmatter 与围栏代码块（```` ``` ```` / `~~~`）中的示例注释。
- **来源配色与 2px 双色渐变标尺**：默认预置 **GPT**（翠蓝渐变）、**Claude**（陶玫渐变）与 **Antigravity**（蓝紫渐变），无缝兼容实线 `auto` 与虚线 `assist` 模式及渐变角标圆点。支持 **8 组渐变预设**（含紫红石墨等）、**16 种热门 Agent 去重纯色**与自定义起止双 hex；面板提供明确「收起」/ `Escape` 折叠与删除规则二次确认弹窗，防止误触。
- **界面语言跟随 Obsidian**：Obsidian 设为简体中文（`zh`）时自动显示简体中文，其他语言（含繁体中文）默认显示英文。
- **主题软耦合**：为未配置规则的来源内置适配浅/暗双色的 6 色矿物墨调色板，并暴露 `--ai-block-bar-width`、`--ai-block-bar-offset`、`--ai-block-bar-color`、`--ai-block-bar-color-end`、`--ai-block-bg`、`--ai-block-badge-*`、`--ai-block-palette-0..5` 等 CSS 变量供主题按需覆写。
- **精简命令集**：
  - `Toggle block markers`（全局显示/隐藏标注）
  - `Claim current AI block as human`（认领当前 AI 块为人工主导）
  - `Copy agent rules snippet`（一键复制智能体规则片段）

## 安装

1. **官方社区插件市场（推荐）**：前往 [Obsidian 社区插件目录](https://community.obsidian.md/plugins/ai-authorship) 一键安装，或在 Obsidian **设置 → 第三方插件 → 浏览** 中搜索 `AI Authorship`。
2. **GitHub Releases 手动安装**：前往 [最新 Release](https://github.com/iBlinkQ/obsidian-ai-authorship/releases/latest) 下载 `main.js`、`manifest.json`、`styles.css`，放入 `<你的仓库>/.obsidian/plugins/ai-authorship/`，在 Obsidian **设置 → 第三方插件** 中启用 **AI Authorship**。
3. **BRAT**：将 `https://github.com/iBlinkQ/obsidian-ai-authorship` 添加为 beta 插件。

## 本地开发

```bash
npm install
npm test      # 运行解析器、调色板与认领逻辑单测
npm run lint  # 运行 type-aware ESLint + eslint-plugin-obsidianmd
npm run build # 类型检查并构建 main.js
npm run sync  # 构建并同步 main.js、manifest.json、styles.css 到目标仓库
```

## 许可协议

[MIT](LICENSE)

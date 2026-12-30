# AI Authorship

English · [简体中文](README.zh-CN.md)

![AI Authorship — Know what you wrote, and which AI wrote the rest.](docs/cover.png)

An Obsidian plugin that visually distinguishes AI-authored Markdown blocks from human writing using lightweight HTML comment markers (`ai-block`), keeping your notes 100% plain-text and readable in any editor.

When AI assistants and automation write directly into your Obsidian vault, it quickly becomes hard to tell which paragraphs are your own thinking and which were generated. **AI Authorship** decouples authorship metadata (standard HTML comments) from visual presentation (a restrained 2px left spine + top-right source/author badge) without touching your Markdown syntax or breaking Live Preview.

![Demo showing Live Preview spines, hover claim button, revealing raw HTML comments, claiming a block as human-authored, and plain-text Source Mode](docs/demo.gif)

Works out of the box on Obsidian's default theme and custom themes (including [Cairn Theme](https://github.com/iBlinkQ/cairn-theme)) in both light and dark modes:

![AI Authorship rendered in Default Light, Default Dark, Cairn Light, and Cairn Dark themes](docs/themes.png)

Out of the box, **GPT**, **Claude**, and **Antigravity** ship with distinct 2px dual-color gradient spines — customize any source or author with 8 gradient presets, 16 solid Agent-inspired colors, or custom dual-hex pairs:

![AI Authorship settings color picker showing 8 dual-color gradients, 16 solid presets, custom dual-hex inputs, and Live Preview 2px gradient spines for GPT, Claude, and Antigravity](docs/colors.png)

## Quick Start for AI Agents

Drop this rule snippet into your `AGENTS.md`, `CLAUDE.md`, Cursor rules, or agent system prompt (also available via the **Copy rules** button in **Settings → AI Authorship** or the command palette):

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

Compatible skills like [Save to Obsidian](https://github.com/iBlinkQ/save-to-obsidian) also support emitting `ai-block` markers automatically.

## Open Micro-Spec (`ai-block`)

The comment format is intentionally minimal and vendor-neutral so any skill, script, MCP server, or plugin can emit it safely:

```markdown
<!-- ai-block source="Orca Bot" author="Jason" mode="auto" date="2026-12-26" -->
1. Released `v0.3.2` to staging and verified regression tests.
2. Synced missing audio assets.
<!-- /ai-block -->
```

Pure tool or feed sources without a named persona omit `author`:

```markdown
<!-- ai-block source="AIHOT" mode="auto" date="2026-12-28" -->
Daily summary...

- **Headline**: Details...
<!-- /ai-block -->
```

| Attribute | Required | Meaning |
|---|---|---|
| `source` | Yes | Product, platform, or tool name (`"Claude Code"`, `"Save to Obsidian"`, `"Orca Bot"`, `"AIHOT"`) |
| `author` | Optional | Specific writer or bot persona (`"Jason"`, `"Tina"`) |
| `mode` | Optional | `"auto"` (solid left bar, default) or `"assist"` (dashed left bar) |
| `date` | Optional | Authoring or run date (`"YYYY-MM-DD"`) |

Without this plugin installed, notes remain 100% clean plain-text Markdown in Obsidian and every other Markdown viewer.

## Features

- **Live Preview (CodeMirror 6)**: Folds the opening marker into a compact top-right source/author badge, collapses the closing marker with zero blank-line gap, and draws a 2px left authorship spine without disturbing Markdown list indentation. Click the badge or move the cursor onto either marker to reveal raw comments; switch to Source Mode to see untouched Markdown.
- **One-click claiming**: After reviewing and editing an AI block into your own thinking, hover the Live Preview badge and click `✓`, or run `Claim current AI block as human`, to strip both markers atomically (single-step Undo).
- **Reading View (`MarkdownPostProcessor`)**: Mirrors the Live Preview left spine and badge across single- and multi-section blocks while hiding marker-only comment sections.
- **Code-fence & frontmatter safe**: Ignores example `<!-- ai-block -->` markers inside fenced code blocks (```` ``` ```` / `~~~`) and YAML frontmatter.
- **Source colors & 2px dual-color gradients**: Pre-configured rules for **GPT** (emerald → blue), **Claude** (coral → berry), and **Antigravity** (blue → violet) apply seamless 2px dual-color gradient spines (compatible with both solid `auto` and dashed `assist` modes) and matching gradient badge dots. Pick from **8 curated gradient presets**, **16 deduplicated Agent-inspired solid colors**, or custom start/end hex values — with explicit **Collapse** / `Escape` controls and a confirmation modal before deleting a rule.
- **Follows Obsidian UI language**: Automatically displays Simplified Chinese when Obsidian's language is set to Simplified Chinese (`zh`), and English for all other languages.
- **Theme soft-coupling**: Ships with a restrained 6-color light/dark mineral-ink palette for unconfigured sources, harmonized for Obsidian's default theme and custom themes (including [Cairn Theme](https://github.com/iBlinkQ/cairn-theme)), exposing CSS variables (`--ai-block-bar-width`, `--ai-block-bar-offset`, `--ai-block-bar-color`, `--ai-block-bar-color-end`, `--ai-block-bg`, `--ai-block-badge-*`, `--ai-block-palette-0..5`) for optional theme overrides.
- **Commands**:
  - `Toggle block markers`
  - `Claim current AI block as human`
  - `Copy agent rules snippet`

## Installation

1. **Community plugins (recommended)**: Install **AI Authorship** directly from the [Obsidian Community Directory](https://community.obsidian.md/plugins/ai-authorship) (or search for `AI Authorship` in Obsidian **Settings → Community plugins → Browse**).
2. **GitHub Releases (manual)**: Download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/iBlinkQ/obsidian-ai-authorship/releases/latest) into `<your-vault>/.obsidian/plugins/ai-authorship/`, then enable **AI Authorship** in Obsidian **Settings → Community plugins**.
3. **BRAT**: Add `https://github.com/iBlinkQ/obsidian-ai-authorship` as a beta plugin.

## Development

```bash
npm install
npm test      # Run parser, palette, and claim unit tests
npm run lint  # Run type-aware ESLint + eslint-plugin-obsidianmd
npm run build # Type-check and build main.js
npm run sync  # Build and copy main.js, manifest.json, styles.css to target vault
```

## License

[MIT](LICENSE)

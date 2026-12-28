/**
 * Ready-to-paste rule snippet for AGENTS.md, CLAUDE.md, Cursor Rules, or agent system prompts.
 */
export const AGENT_RULES_SNIPPET = `## AI Authorship (ai-block)

- Unmarked Markdown represents human-authored writing. Never wrap or overwrite human paragraphs.
- Wrap every AI-written or automated Markdown block with standalone HTML comment markers:
  \`<!-- ai-block source="<Tool or Product>" [author="<Persona>"] mode="auto" date="YYYY-MM-DD" -->\`
  ...native Markdown content...
  \`<!-- /ai-block -->\`
- Required: \`source\` (e.g. \`"Claude Code"\`, \`"Codex"\`, \`"Save to Obsidian"\`, \`"Orca Bot"\`). Optional: \`author\` (persona name), \`mode\` (\`"auto"\` or \`"assist"\`), \`date\` (\`"YYYY-MM-DD"\`).
- On same-day reruns, replace only the matching \`ai-block\` for the same \`source\`, \`author\`, and \`date\`.`;

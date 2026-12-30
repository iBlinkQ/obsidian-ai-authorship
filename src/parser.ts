import type { AiBlock, BlockSectionPosition, ParseResult } from "./types";

const OPEN_LINE_RE = /^[ \t]*<!--\s*ai-block(?:\s+([\s\S]*?))?-->[ \t]*$/;
const CLOSE_LINE_RE = /^[ \t]*<!--\s*\/ai-block\s*-->[ \t]*$/;
const ATTR_RE = /([a-zA-Z_][\w-]*)="((?:\\.|[^"\\])*)"/g;
const FENCE_OPEN_RE = /^[ ]{0,3}(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE_RE = /^[ ]{0,3}(`{3,}|~{3,})[ \t]*$/;

interface OpenFrame {
  openLine: number;
  depth: number;
  source: string;
  author?: string;
  mode?: string;
  date?: string;
  attrs: Record<string, string>;
}

interface ParsedOpeningTag {
  source: string;
  author?: string;
  mode?: string;
  date?: string;
  attrs: Record<string, string>;
}

/**
 * Parses a standalone `<!-- ai-block ... -->` line.
 * Returns null if the line is not a valid opening marker or lacks a non-empty `source`.
 */
export function parseOpeningMarker(line: string): ParsedOpeningTag | null {
  const match = OPEN_LINE_RE.exec(line);
  if (!match) return null;

  const rawBody = match[1] ?? "";
  // Reject multiple HTML comments packed onto one line.
  if (rawBody.includes("-->")) return null;

  const attrs: Record<string, string> = {};
  ATTR_RE.lastIndex = 0;

  let cursor = 0;
  let attrMatch: RegExpExecArray | null;
  while ((attrMatch = ATTR_RE.exec(rawBody)) !== null) {
    // Only whitespace is allowed between attributes.
    const gap = rawBody.slice(cursor, attrMatch.index);
    if (gap.trim().length > 0) return null;

    const key = attrMatch[1];
    const value = attrMatch[2].replace(/\\(.)/g, "$1");
    attrs[key] = value;
    cursor = attrMatch.index + attrMatch[0].length;
  }

  // Trailing non-whitespace outside attributes invalidates the marker.
  if (rawBody.slice(cursor).trim().length > 0) return null;

  const source = attrs.source?.trim();
  if (!source) return null;

  const author = attrs.author?.trim() || undefined;
  const mode = attrs.mode?.trim() || undefined;
  const date = attrs.date?.trim() || undefined;

  return { source, author, mode, date, attrs };
}

/** Returns true when a line is a standalone `<!-- /ai-block -->` closing marker. */
export function isClosingMarker(line: string): boolean {
  return CLOSE_LINE_RE.test(line);
}

/**
 * Finds the end line index (0-based, inclusive) of YAML frontmatter starting at line 0.
 * Returns -1 when the document has no closed frontmatter block.
 */
function findFrontmatterEnd(lines: readonly string[]): number {
  if (lines.length === 0 || lines[0].trim() !== "---") return -1;
  for (let i = 1; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed === "---" || trimmed === "...") {
      return i;
    }
  }
  return -1;
}

/**
 * Parses paired `ai-block` comment regions from a line sequence.
 *
 * Skips YAML frontmatter and fenced code blocks (backticks and tildes),
 * uses a LIFO stack for nested blocks, and records unclosed / stray markers
 * in `diagnostics` without letting unclosed blocks swallow subsequent content.
 */
export function parseAiBlocksFromLines(lines: readonly string[]): ParseResult {
  const blocks: AiBlock[] = [];
  const strayCloseLines: number[] = [];
  const stack: OpenFrame[] = [];

  const frontmatterEnd = findFrontmatterEnd(lines);
  let activeFence: { char: string; length: number } | null = null;

  for (let i = frontmatterEnd + 1; i < lines.length; i++) {
    const line = lines[i];

    if (activeFence) {
      const closeFence = FENCE_CLOSE_RE.exec(line);
      if (
        closeFence &&
        closeFence[1][0] === activeFence.char &&
        closeFence[1].length >= activeFence.length
      ) {
        activeFence = null;
      }
      continue;
    }

    const openFence = FENCE_OPEN_RE.exec(line);
    if (openFence) {
      const marker = openFence[1];
      const info = openFence[2];
      // CommonMark: backtick fence info strings may not contain backticks.
      if (marker[0] !== "`" || !info.includes("`")) {
        activeFence = { char: marker[0], length: marker.length };
        continue;
      }
    }

    if (isClosingMarker(line)) {
      const frame = stack.pop();
      if (!frame) {
        strayCloseLines.push(i);
        continue;
      }

      const contentStartLine = frame.openLine + 1;
      const contentEndLine = i - 1;
      let firstContentLine = -1;
      let lastContentLine = -1;

      for (let ln = contentStartLine; ln <= contentEndLine; ln++) {
        const contentLine = lines[ln];
        if (
          contentLine.trim().length > 0 &&
          !parseOpeningMarker(contentLine) &&
          !isClosingMarker(contentLine)
        ) {
          if (firstContentLine === -1) firstContentLine = ln;
          lastContentLine = ln;
        }
      }

      blocks.push({
        openLine: frame.openLine,
        closeLine: i,
        contentStartLine,
        contentEndLine,
        firstContentLine,
        lastContentLine,
        depth: frame.depth,
        source: frame.source,
        author: frame.author,
        mode: frame.mode,
        date: frame.date,
        attrs: frame.attrs,
      });
      continue;
    }

    const opening = parseOpeningMarker(line);
    if (opening) {
      stack.push({
        openLine: i,
        depth: stack.length,
        source: opening.source,
        author: opening.author,
        mode: opening.mode,
        date: opening.date,
        attrs: opening.attrs,
      });
    }
  }

  blocks.sort((a, b) => a.openLine - b.openLine || a.depth - b.depth);
  const unclosedLines = stack.map((frame) => frame.openLine).sort((a, b) => a - b);

  return {
    blocks,
    diagnostics: {
      unclosedLines,
      strayCloseLines,
    },
  };
}

/** Parses paired `ai-block` comment regions from a full Markdown string. */
export function parseAiBlocks(text: string): ParseResult {
  const normalized = text.replace(/\r\n?/g, "\n");
  return parseAiBlocksFromLines(normalized.split("\n"));
}

/** Formats the visible badge text for an `ai-block`. */
export function formatBlockLabel(
  block: Pick<AiBlock, "source" | "author" | "date">,
  showDate = false
): string {
  const base = block.author ? `${block.source} · ${block.author}` : block.source;
  if (showDate && block.date) {
    return `${base} · ${block.date}`;
  }
  return base;
}

/** Labels used when rendering an `ai-block` hover tooltip. */
export interface TooltipLabels {
  source: string;
  author: string;
  mode: string;
  date: string;
  separator?: string;
}

const DEFAULT_TOOLTIP_LABELS: TooltipLabels = {
  source: "Source",
  author: "Author",
  mode: "Mode",
  date: "Date",
  separator: ": ",
};

/** Formats a concise hover tooltip describing block authorship metadata. */
export function formatBlockTooltip(
  block: Pick<AiBlock, "source" | "author" | "mode" | "date">,
  labels: TooltipLabels = DEFAULT_TOOLTIP_LABELS
): string {
  const sep = labels.separator ?? ": ";
  const parts = [`${labels.source}${sep}${block.source}`];
  if (block.author) parts.push(`${labels.author}${sep}${block.author}`);
  if (block.mode) parts.push(`${labels.mode}${sep}${block.mode}`);
  if (block.date) parts.push(`${labels.date}${sep}${block.date}`);
  return parts.join(" · ");
}

/**
 * Finds the innermost `ai-block` covering a rendered Reading View section
 * `[lineStart, lineEnd]` (0-based inclusive).
 *
 * Returns null if the section lies outside all blocks or only covers marker lines
 * of an empty block.
 */
export function findBlockForSection(
  blocks: readonly AiBlock[],
  lineStart: number,
  lineEnd: number
): AiBlock | null {
  let best: AiBlock | null = null;
  for (const block of blocks) {
    if (block.firstContentLine === -1) continue;
    // The section must stay inside [openLine, closeLine] and overlap content lines.
    if (
      lineStart >= block.openLine &&
      lineEnd <= block.closeLine &&
      lineEnd >= block.contentStartLine &&
      lineStart <= block.contentEndLine
    ) {
      if (!best || block.depth >= best.depth) {
        best = block;
      }
    }
  }
  return best;
}

/**
 * Determines whether a rendered section `[lineStart, lineEnd]` is the single,
 * first, middle, or last visible section within `block`.
 */
export function getSectionPosition(
  block: Pick<AiBlock, "firstContentLine" | "lastContentLine">,
  lineStart: number,
  lineEnd: number
): BlockSectionPosition {
  const isStart =
    block.firstContentLine !== -1 &&
    lineStart <= block.firstContentLine &&
    lineEnd >= block.firstContentLine;
  const isEnd =
    block.lastContentLine !== -1 &&
    lineStart <= block.lastContentLine &&
    lineEnd >= block.lastContentLine;

  if (isStart && isEnd) return "single";
  if (isStart) return "start";
  if (isEnd) return "end";
  return "middle";
}

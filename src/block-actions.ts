import type { AiBlock } from "./types";

export interface TextEdit {
  from: number;
  to: number;
  insert: string;
}

/**
 * Computes non-overlapping character edits that remove ONLY the opening and
 * closing `ai-block` marker lines, leaving all block content intact.
 */
export function computeClaimEdits(
  docLength: number,
  openFrom: number,
  openTo: number,
  closeFrom: number,
  closeTo: number
): TextEdit[] {
  // Empty block (`closeLine === openLine + 1`): collapse both marker lines together.
  if (openTo + 1 === closeFrom) {
    if (closeTo < docLength) {
      return [{ from: openFrom, to: closeTo + 1, insert: "" }];
    }
    if (openFrom > 0) {
      return [{ from: openFrom - 1, to: closeTo, insert: "" }];
    }
    return [{ from: openFrom, to: closeTo, insert: "" }];
  }

  const edits: TextEdit[] = [];
  // Opening marker always has a following newline because openLine < closeLine.
  edits.push({ from: openFrom, to: openTo + 1, insert: "" });

  if (closeTo < docLength) {
    edits.push({ from: closeFrom, to: closeTo + 1, insert: "" });
  } else if (closeFrom > 0) {
    // Closing marker is the last line of the document; strip its preceding newline.
    edits.push({ from: closeFrom - 1, to: closeTo, insert: "" });
  } else {
    edits.push({ from: closeFrom, to: closeTo, insert: "" });
  }

  return edits;
}

/** Applies sorted non-overlapping TextEdits to a string (used in unit tests). */
export function applyTextEdits(text: string, edits: readonly TextEdit[]): string {
  let result = "";
  let cursor = 0;
  for (const edit of edits) {
    result += text.slice(cursor, edit.from) + edit.insert;
    cursor = edit.to;
  }
  return result + text.slice(cursor);
}

/**
 * Returns the innermost `ai-block` containing 0-based `line` (inclusive of markers).
 */
export function findBlockAtLine(
  blocks: readonly AiBlock[],
  line: number
): AiBlock | null {
  let best: AiBlock | null = null;
  for (const block of blocks) {
    if (line >= block.openLine && line <= block.closeLine) {
      if (!best || block.depth >= best.depth) {
        best = block;
      }
    }
  }
  return best;
}

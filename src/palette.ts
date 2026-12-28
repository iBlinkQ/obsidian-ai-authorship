import type {
  AiAuthorshipSettings,
  AiBlock,
  BlockPresentation,
  SourceStyleRule,
} from "./types";

export const PALETTE_SIZE = 6;

/**
 * FNV-1a 32-bit hash returning a stable slot in `[0, PALETTE_SIZE)`.
 * Distinguishes different authors under the same source (e.g. Jason vs Tina).
 */
export function computePaletteIndex(source: string, author?: string): number {
  const key = (author ? `${source}::${author}` : source).trim().toLowerCase();
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % PALETTE_SIZE;
}

function normalizeMatchKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s*·\s*/g, " · ").replace(/\s+/g, " ");
}

/**
 * Finds the most specific matching user rule:
 * 1. Exact match on `source · author` (when author is present)
 * 2. Exact match on `source`
 */
export function findMatchingRule(
  block: Pick<AiBlock, "source" | "author">,
  rules: readonly SourceStyleRule[]
): SourceStyleRule | null {
  if (rules.length === 0) return null;

  const sourceKey = normalizeMatchKey(block.source);
  const fullKey = block.author
    ? normalizeMatchKey(`${block.source} · ${block.author}`)
    : null;

  let sourceMatch: SourceStyleRule | null = null;
  for (const rule of rules) {
    const ruleKey = normalizeMatchKey(rule.match);
    if (!ruleKey) continue;
    if (fullKey && ruleKey === fullKey) {
      return rule;
    }
    if (!sourceMatch && ruleKey === sourceKey) {
      sourceMatch = rule;
    }
  }
  return sourceMatch;
}

const SAFE_COLOR_RE =
  /^(#[0-9a-fA-F]{3,8}|(?:rgb|hsl)a?\(\s*[\d.,%\s/]+\)|var\(--[a-zA-Z0-9-]+\))$/;

/** Validates a user-provided CSS color string before injecting it inline. */
export function sanitizeCustomColor(color: string): string | null {
  const trimmed = color.trim();
  if (!trimmed) return null;
  return SAFE_COLOR_RE.test(trimmed) ? trimmed : null;
}

/** Resolves visibility, palette slot, and optional custom color for a block. */
export function resolveBlockPresentation(
  block: Pick<AiBlock, "source" | "author">,
  settings: AiAuthorshipSettings
): BlockPresentation {
  if (!settings.enabled) {
    return { visible: false, paletteIndex: 0, customColor: null };
  }

  const rule = findMatchingRule(block, settings.rules);
  if (rule && !rule.visible) {
    return { visible: false, paletteIndex: 0, customColor: null };
  }

  return {
    visible: true,
    paletteIndex: computePaletteIndex(block.source, block.author),
    customColor: rule ? sanitizeCustomColor(rule.color) : null,
  };
}

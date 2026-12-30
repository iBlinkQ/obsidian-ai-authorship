import type {
  AiAuthorshipSettings,
  AiBlock,
  BlockPresentation,
  SourceStyleRule,
} from "./types";

export const PALETTE_SIZE = 6;

/**
 * 16 deduplicated preset colors curated from popular AI Agent brand palettes
 * plus complementary mineral-ink neutrals, ordered around the hue wheel.
 */
export const PRESET_COLORS = [
  { id: "claude", hex: "#D97757" },
  { id: "cursor", hex: "#E05A1E" },
  { id: "amber", hex: "#B58214" },
  { id: "moss", hex: "#6F8F3D" },
  { id: "copilot", hex: "#219653" },
  { id: "chatgpt", hex: "#10A37F" },
  { id: "perplexity", hex: "#20808D" },
  { id: "cerulean", hex: "#2B82A8" },
  { id: "antigravity", hex: "#4285F4" },
  { id: "deepseek", hex: "#4D6BFE" },
  { id: "qwen", hex: "#6F4EF2" },
  { id: "cline", hex: "#9F58FA" },
  { id: "rose", hex: "#C45C88" },
  { id: "berry", hex: "#B8424F" },
  { id: "umber", hex: "#8F6F52" },
  { id: "slate", hex: "#6B7682" },
] as const;

export type PresetColorId = (typeof PRESET_COLORS)[number]["id"];
export type PresetColor = (typeof PRESET_COLORS)[number];

export const PRESET_GRADIENTS = [
  { id: "claude", start: "#D97757", end: "#C44569" },
  { id: "flame", start: "#E05A1E", end: "#C48A10" },
  { id: "mossTeal", start: "#6F8F3D", end: "#10A37F" },
  { id: "gpt", start: "#10A37F", end: "#2563EB" },
  { id: "antigravity", start: "#4285F4", end: "#9F58FA" },
  { id: "qwen", start: "#6F4EF2", end: "#C45C88" },
  { id: "sunset", start: "#C45C88", end: "#4285F4" },
  { id: "plumSlate", start: "#C0427A", end: "#626A77" },
] as const;

export type PresetGradientId = (typeof PRESET_GRADIENTS)[number]["id"];
export type PresetGradient = (typeof PRESET_GRADIENTS)[number];

/** Finds a preset color matching a CSS hex string (case-insensitive). */
export function findPresetColorByHex(color: string): PresetColor | null {
  const normalized = color.trim().toLowerCase();
  if (!normalized) return null;
  for (const preset of PRESET_COLORS) {
    if (preset.hex.toLowerCase() === normalized) {
      return preset;
    }
  }
  return null;
}

/** Finds a preset gradient matching start and end CSS hex strings (case-insensitive). */
export function findPresetGradient(
  start: string,
  end: string
): PresetGradient | null {
  const s = start.trim().toLowerCase();
  const e = end.trim().toLowerCase();
  if (!s || !e) return null;
  for (const gradient of PRESET_GRADIENTS) {
    if (
      gradient.start.toLowerCase() === s &&
      gradient.end.toLowerCase() === e
    ) {
      return gradient;
    }
  }
  return null;
}

function parseHexRgb(color: string): [number, number, number] | null {
  const trimmed = color.trim();
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split("").map((ch) => parseInt(ch + ch, 16));
    return [r, g, b];
  }
  const longMatch = /^#([0-9a-fA-F]{6})[0-9a-fA-F]{0,2}$/.exec(trimmed);
  if (longMatch) {
    const num = parseInt(longMatch[1], 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }
  return null;
}

/**
 * Linearly interpolates between two CSS colors at ratio `t` in `[0, 1]`.
 * Computes exact `rgb(...)` for hex pairs and falls back to `color-mix()` otherwise.
 */
export function interpolateColor(start: string, end: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const rgbStart = parseHexRgb(start);
  const rgbEnd = parseHexRgb(end);
  if (rgbStart && rgbEnd) {
    const r = Math.round(rgbStart[0] + (rgbEnd[0] - rgbStart[0]) * clamped);
    const g = Math.round(rgbStart[1] + (rgbEnd[1] - rgbStart[1]) * clamped);
    const b = Math.round(rgbStart[2] + (rgbEnd[2] - rgbStart[2]) * clamped);
    return `rgb(${r}, ${g}, ${b})`;
  }
  const endPct = Math.round(clamped * 100);
  const startPct = 100 - endPct;
  return `color-mix(in srgb, ${start} ${startPct}%, ${end} ${endPct}%)`;
}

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

/** Resolves visibility, palette slot, and optional custom solid/gradient colors for a block. */
export function resolveBlockPresentation(
  block: Pick<AiBlock, "source" | "author">,
  settings: AiAuthorshipSettings
): BlockPresentation {
  if (!settings.enabled) {
    return {
      visible: false,
      paletteIndex: 0,
      customColor: null,
      customColorEnd: null,
    };
  }

  const rule = findMatchingRule(block, settings.rules);
  if (rule && !rule.visible) {
    return {
      visible: false,
      paletteIndex: 0,
      customColor: null,
      customColorEnd: null,
    };
  }

  const customColor = rule ? sanitizeCustomColor(rule.color) : null;
  const customColorEnd =
    rule && customColor && rule.colorEnd
      ? sanitizeCustomColor(rule.colorEnd)
      : null;

  return {
    visible: true,
    paletteIndex: computePaletteIndex(block.source, block.author),
    customColor,
    customColorEnd,
  };
}

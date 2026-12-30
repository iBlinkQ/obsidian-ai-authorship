export interface AiBlock {
  /** 0-based line index of the opening `<!-- ai-block ... -->` comment. */
  openLine: number;
  /** 0-based line index of the closing `<!-- /ai-block -->` comment. */
  closeLine: number;
  /** 0-based first line strictly inside the block (`openLine + 1`). */
  contentStartLine: number;
  /** 0-based last line strictly inside the block (`closeLine - 1`). */
  contentEndLine: number;
  /** 0-based index of the first non-empty content line, or -1 if empty. */
  firstContentLine: number;
  /** 0-based index of the last non-empty content line, or -1 if empty. */
  lastContentLine: number;
  /** Nesting depth (0 = top-level). */
  depth: number;
  /** Product, platform, or tool name (required by contract). */
  source: string;
  /** Specific writer or bot persona name (optional). */
  author?: string;
  /** Authoring mode, e.g. "auto" or "assist" (optional). */
  mode?: string;
  /** Authoring or run date, e.g. "2026-12-26" (optional). */
  date?: string;
  /** All parsed attributes from the opening comment. */
  attrs: Record<string, string>;
}

export interface ParseDiagnostics {
  /** 0-based line indices of unclosed opening markers. */
  unclosedLines: number[];
  /** 0-based line indices of unmatched closing markers. */
  strayCloseLines: number[];
}

export interface ParseResult {
  blocks: AiBlock[];
  diagnostics: ParseDiagnostics;
}

export interface SourceStyleRule {
  /** Matches `source · author` or `source` (case-insensitive). */
  match: string;
  /** Custom CSS color (or gradient start color); empty string uses the default palette. */
  color: string;
  /** Optional gradient end CSS color. Empty/undefined renders a solid bar. */
  colorEnd?: string;
  /** When false, matching blocks render without AI authorship decoration. */
  visible: boolean;
}

export const DEFAULT_SOURCE_RULES: readonly SourceStyleRule[] = [
  { match: "GPT", color: "#10A37F", colorEnd: "#2563EB", visible: true },
  { match: "Claude", color: "#D97757", colorEnd: "#C44569", visible: true },
  { match: "Antigravity", color: "#4285F4", colorEnd: "#9F58FA", visible: true },
];

const LEGACY_SOLID_DEFAULT_COLORS: Record<string, { start: string; end: string }> = {
  gpt: { start: "#10A37F", end: "#2563EB" },
  claude: { start: "#D97757", end: "#C44569" },
  antigravity: { start: "#4285F4", end: "#9F58FA" },
};

export interface AiAuthorshipSettings {
  enabled: boolean;
  showDateInBadge: boolean;
  showSubtleBackground: boolean;
  rules: SourceStyleRule[];
  defaultRulesSeeded?: boolean;
  defaultGradientsUpgraded?: boolean;
}

export const DEFAULT_SETTINGS: AiAuthorshipSettings = {
  enabled: true,
  showDateInBadge: false,
  showSubtleBackground: true,
  rules: DEFAULT_SOURCE_RULES.map((r) => ({ ...r })),
  defaultRulesSeeded: true,
  defaultGradientsUpgraded: true,
};

/**
 * Hydrates persisted settings and seeds the default trio (GPT, Claude,
 * Antigravity) once when upgrading from an empty pre-seeded config or on
 * fresh install. Also upgrades untouched legacy solid trio rules to the
 * default dual-color gradients once. Subsequent user edits/deletions persist.
 */
export function resolveLoadedSettings(
  saved: Partial<AiAuthorshipSettings> | null | undefined
): { settings: AiAuthorshipSettings; shouldPersist: boolean } {
  const parsedRules: SourceStyleRule[] = Array.isArray(saved?.rules)
    ? saved.rules.map((r) => ({
        match: typeof r?.match === "string" ? r.match : "",
        color: typeof r?.color === "string" ? r.color : "",
        colorEnd: typeof r?.colorEnd === "string" ? r.colorEnd : "",
        visible: typeof r?.visible === "boolean" ? r.visible : true,
      }))
    : [];

  const shouldSeedDefaults =
    !saved?.defaultRulesSeeded && parsedRules.length === 0;

  let shouldUpgradeGradients = false;
  let rules: SourceStyleRule[];
  if (shouldSeedDefaults) {
    rules = DEFAULT_SOURCE_RULES.map((r) => ({ ...r }));
  } else if (!saved?.defaultGradientsUpgraded) {
    shouldUpgradeGradients = true;
    rules = parsedRules.map((rule) => {
      const legacy =
        LEGACY_SOLID_DEFAULT_COLORS[rule.match.trim().toLowerCase()];
      if (
        legacy &&
        !rule.colorEnd?.trim() &&
        rule.color.trim().toLowerCase() === legacy.start.toLowerCase()
      ) {
        return { ...rule, colorEnd: legacy.end };
      }
      return rule;
    });
  } else {
    rules = parsedRules;
  }

  return {
    settings: {
      enabled:
        typeof saved?.enabled === "boolean"
          ? saved.enabled
          : DEFAULT_SETTINGS.enabled,
      showDateInBadge:
        typeof saved?.showDateInBadge === "boolean"
          ? saved.showDateInBadge
          : DEFAULT_SETTINGS.showDateInBadge,
      showSubtleBackground:
        typeof saved?.showSubtleBackground === "boolean"
          ? saved.showSubtleBackground
          : DEFAULT_SETTINGS.showSubtleBackground,
      rules,
      defaultRulesSeeded: true,
      defaultGradientsUpgraded: true,
    },
    shouldPersist: shouldSeedDefaults || shouldUpgradeGradients,
  };
}

export interface BlockPresentation {
  visible: boolean;
  paletteIndex: number;
  customColor: string | null;
  customColorEnd: string | null;
}

export type BlockSectionPosition = "single" | "start" | "middle" | "end";

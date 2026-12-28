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
  /** Custom CSS color (e.g. `#4a7396`); empty string uses the default palette. */
  color: string;
  /** When false, matching blocks render without AI authorship decoration. */
  visible: boolean;
}

export interface AiAuthorshipSettings {
  enabled: boolean;
  showDateInBadge: boolean;
  showSubtleBackground: boolean;
  rules: SourceStyleRule[];
}

export const DEFAULT_SETTINGS: AiAuthorshipSettings = {
  enabled: true,
  showDateInBadge: false,
  showSubtleBackground: true,
  rules: [],
};

export interface BlockPresentation {
  visible: boolean;
  paletteIndex: number;
  customColor: string | null;
}

export type BlockSectionPosition = "single" | "start" | "middle" | "end";

import { getLanguage, type MarkdownPostProcessorContext } from "obsidian";
import { getUiStrings } from "./i18n";
import { interpolateColor, resolveBlockPresentation } from "./palette";
import {
  findBlockForSection,
  formatBlockLabel,
  formatBlockTooltip,
  getSectionPosition,
  parseAiBlocks,
} from "./parser";
import type { AiAuthorshipSettings, AiBlock, ParseResult } from "./types";

interface ParseCacheEntry {
  text: string;
  result: ParseResult;
}

const MAX_CACHE_ENTRIES = 8;

/**
 * Creates a MarkdownPostProcessor for Obsidian Reading View that mirrors the
 * Live Preview authorship spine and top-right source/author badge.
 */
export function createReadingViewPostProcessor(
  getSettings: () => AiAuthorshipSettings
): (el: HTMLElement, ctx: MarkdownPostProcessorContext) => void {
  const parseCache: ParseCacheEntry[] = [];

  function getCachedParse(text: string): ParseResult {
    for (let i = parseCache.length - 1; i >= 0; i--) {
      if (parseCache[i].text === text) {
        return parseCache[i].result;
      }
    }
    const result = parseAiBlocks(text);
    parseCache.push({ text, result });
    if (parseCache.length > MAX_CACHE_ENTRIES) {
      parseCache.shift();
    }
    return result;
  }

  function isMarkerOnlySection(
    el: HTMLElement,
    blocks: readonly AiBlock[],
    lineStart: number,
    lineEnd: number,
    settings: AiAuthorshipSettings
  ): boolean {
    if (el.children.length > 0 || (el.textContent?.trim() ?? "") !== "") {
      return false;
    }
    for (const block of blocks) {
      const presentation = resolveBlockPresentation(block, settings);
      if (!presentation.visible) continue;
      if (
        (lineStart === block.openLine && lineEnd === block.openLine) ||
        (lineStart === block.closeLine && lineEnd === block.closeLine)
      ) {
        return true;
      }
    }
    return false;
  }

  return (el: HTMLElement, ctx: MarkdownPostProcessorContext): void => {
    const settings = getSettings();
    if (!settings.enabled) return;

    const info = ctx.getSectionInfo(el);
    if (!info) return;

    const { blocks } = getCachedParse(info.text);
    if (blocks.length === 0) return;

    if (isMarkerOnlySection(el, blocks, info.lineStart, info.lineEnd, settings)) {
      el.addClass("ai-block-comment-only");
      return;
    }

    const block = findBlockForSection(blocks, info.lineStart, info.lineEnd);
    if (!block) return;

    const presentation = resolveBlockPresentation(block, settings);
    if (!presentation.visible) return;

    const pos = getSectionPosition(block, info.lineStart, info.lineEnd);

    el.addClass("ai-block-reading", `ai-block-pos-${pos}`);
    if (settings.showSubtleBackground) {
      el.addClass("ai-block-bg-enabled");
    }
    if (block.depth > 0) {
      el.addClass("ai-block-nested");
    }

    el.setAttribute("data-ai-source", block.source);
    if (block.author) {
      el.setAttribute("data-ai-author", block.author);
    }
    el.setAttribute("data-ai-mode", block.mode ?? "auto");
    el.setAttribute("data-ai-palette", String(presentation.paletteIndex));
    el.setAttribute("data-ai-block-pos", pos);

    if (presentation.customColor) {
      const cssProps: Record<string, string> = {
        "--ai-block-bar-color": presentation.customColor,
      };
      if (presentation.customColorEnd) {
        el.setAttribute("data-ai-gradient", "true");
        const span = Math.max(
          1,
          block.lastContentLine - block.firstContentLine + 1
        );
        const secStart = Math.max(block.firstContentLine, info.lineStart);
        const secEnd = Math.min(block.lastContentLine, info.lineEnd);
        const t0 = Math.max(0, (secStart - block.firstContentLine) / span);
        const t1 = Math.min(1, (secEnd - block.firstContentLine + 1) / span);
        cssProps["--ai-block-bar-color-end"] = presentation.customColorEnd;
        cssProps["--ai-block-seg-start"] = interpolateColor(
          presentation.customColor,
          presentation.customColorEnd,
          t0
        );
        cssProps["--ai-block-seg-end"] = interpolateColor(
          presentation.customColor,
          presentation.customColorEnd,
          t1
        );
        cssProps["--ai-block-wash-color"] = interpolateColor(
          presentation.customColor,
          presentation.customColorEnd,
          (t0 + t1) / 2
        );
      }
      el.setCssProps(cssProps);
    }

    if (
      (pos === "single" || pos === "start") &&
      !el.querySelector(":scope > .ai-block-header")
    ) {
      const header = createDiv({
        cls: "ai-block-header ai-block-header-reading",
      });

      const badge = header.createSpan({
        cls: "ai-block-badge",
        attr: { title: formatBlockTooltip(block, getUiStrings(getLanguage()).tooltip) },
      });

      badge.createSpan({
        cls: "ai-block-badge-dot",
        attr: { "aria-hidden": "true" },
      });

      badge.createSpan({
        cls: "ai-block-badge-text",
        text: formatBlockLabel(block, settings.showDateInBadge),
      });

      el.prepend(header);
    }
  };
}

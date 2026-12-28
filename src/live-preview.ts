import {
  EditorSelection,
  Extension,
  Range,
  StateEffect,
  StateField,
  Text,
} from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { editorLivePreviewField, Notice, setIcon } from "obsidian";
import { computeClaimEdits } from "./block-actions";
import { resolveBlockPresentation } from "./palette";
import {
  formatBlockLabel,
  formatBlockTooltip,
  parseAiBlocksFromLines,
} from "./parser";
import type {
  AiAuthorshipSettings,
  AiBlock,
  BlockPresentation,
  ParseResult,
} from "./types";

/** Dispatched to all open CM6 editors when plugin settings change. */
export const refreshAiAuthorshipEffect = StateEffect.define<void>();

function parseDoc(doc: Text): ParseResult {
  const lines: string[] = [];
  for (let i = 1; i <= doc.lines; i++) {
    lines.push(doc.line(i).text);
  }
  return parseAiBlocksFromLines(lines);
}

function isRangeTouched(
  selection: EditorSelection,
  from: number,
  to: number
): boolean {
  for (const range of selection.ranges) {
    if (range.from <= to && range.to >= from) {
      return true;
    }
  }
  return false;
}

/**
 * Atomically removes the opening and closing `ai-block` comment lines for `block`
 * inside a CodeMirror 6 view, keeping the entire operation single-step undoable.
 */
export function claimBlockInEditorView(view: EditorView, block: AiBlock): boolean {
  const doc = view.state.doc;
  const openLineNo = block.openLine + 1;
  const closeLineNo = block.closeLine + 1;
  if (openLineNo < 1 || closeLineNo > doc.lines || openLineNo >= closeLineNo) {
    return false;
  }

  const openLine = doc.line(openLineNo);
  const closeLine = doc.line(closeLineNo);
  const changes = computeClaimEdits(
    doc.length,
    openLine.from,
    openLine.to,
    closeLine.from,
    closeLine.to
  );

  view.dispatch({
    changes,
    selection: EditorSelection.cursor(Math.min(openLine.from, doc.length)),
  });
  return true;
}

class AiBlockHeaderWidget extends WidgetType {
  constructor(
    private readonly label: string,
    private readonly tooltip: string,
    private readonly paletteIndex: number,
    private readonly customColor: string | null,
    private readonly mode: string,
    private readonly openLineFrom: number,
    private readonly onClaimByOpenLine: (view: EditorView, openLineIndex: number) => void
  ) {
    super();
  }

  eq(other: AiBlockHeaderWidget): boolean {
    return (
      this.label === other.label &&
      this.tooltip === other.tooltip &&
      this.paletteIndex === other.paletteIndex &&
      this.customColor === other.customColor &&
      this.mode === other.mode &&
      this.openLineFrom === other.openLineFrom
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = createSpan({
      cls: "ai-block-header ai-block-header-cm",
      attr: {
        "data-ai-palette": String(this.paletteIndex),
        "data-ai-mode": this.mode,
      },
    });
    if (this.customColor) {
      wrapper.setCssProps({ "--ai-block-bar-color": this.customColor });
    }

    const claimBtn = wrapper.createEl("button", {
      cls: "ai-block-claim-btn",
      attr: {
        type: "button",
        title: "Claim as human-authored (remove markers)",
        "aria-label": "Claim as human-authored",
      },
    });
    setIcon(claimBtn, "check");
    claimBtn.addEventListener("mousedown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const clampedPos = Math.min(this.openLineFrom, view.state.doc.length);
      const openLineIndex = view.state.doc.lineAt(clampedPos).number - 1;
      this.onClaimByOpenLine(view, openLineIndex);
    });

    const badge = wrapper.createSpan({
      cls: "ai-block-badge",
      attr: { title: `${this.tooltip} (click to edit marker)` },
    });

    badge.createSpan({
      cls: "ai-block-badge-dot",
      attr: { "aria-hidden": "true" },
    });

    badge.createSpan({
      cls: "ai-block-badge-text",
      text: this.label,
    });

    badge.addEventListener("mousedown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const targetPos = Math.min(this.openLineFrom, view.state.doc.length);
      view.dispatch({
        selection: EditorSelection.cursor(targetPos),
        scrollIntoView: true,
      });
      view.focus();
    });

    return wrapper;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

interface LineBlockEntry {
  block: AiBlock;
  presentation: BlockPresentation;
}

function buildLineAttributes(
  block: AiBlock,
  presentation: BlockPresentation,
  pos: string
): Record<string, string> {
  const attrs: Record<string, string> = {
    "data-ai-source": block.source,
    "data-ai-mode": block.mode ?? "auto",
    "data-ai-palette": String(presentation.paletteIndex),
    "data-ai-block-pos": pos,
  };
  if (block.author) {
    attrs["data-ai-author"] = block.author;
  }
  if (presentation.customColor) {
    attrs.style = `--ai-block-bar-color: ${presentation.customColor};`;
  }
  return attrs;
}

function buildDecorations(
  doc: Text,
  selection: EditorSelection,
  parseResult: ParseResult,
  settings: AiAuthorshipSettings,
  onClaimByOpenLine: (view: EditorView, openLineIndex: number) => void
): DecorationSet {
  if (!settings.enabled || parseResult.blocks.length === 0) {
    return Decoration.none;
  }

  const decorations: Range<Decoration>[] = [];
  const visibleBlocks: Array<{ block: AiBlock; presentation: BlockPresentation }> = [];

  for (const block of parseResult.blocks) {
    const presentation = resolveBlockPresentation(block, settings);
    if (presentation.visible) {
      visibleBlocks.push({ block, presentation });
    }
  }

  if (visibleBlocks.length === 0) {
    return Decoration.none;
  }

  const openLineEntries = new Map<
    number,
    { block: AiBlock; presentation: BlockPresentation; revealed: boolean }
  >();
  const closeLineEntries = new Map<
    number,
    { block: AiBlock; presentation: BlockPresentation; revealed: boolean }
  >();
  const contentLineMap = new Map<number, LineBlockEntry>();

  for (const entry of visibleBlocks) {
    const { block, presentation } = entry;
    const openCmLine = doc.line(block.openLine + 1);
    const closeCmLine = doc.line(block.closeLine + 1);

    const openTouched = isRangeTouched(selection, openCmLine.from, openCmLine.to);
    const closeTouched = isRangeTouched(selection, closeCmLine.from, closeCmLine.to);
    const revealed = openTouched || closeTouched;

    openLineEntries.set(block.openLine, { block, presentation, revealed });
    closeLineEntries.set(block.closeLine, { block, presentation, revealed });

    for (let ln = block.contentStartLine; ln <= block.contentEndLine; ln++) {
      const existing = contentLineMap.get(ln);
      if (!existing || block.depth >= existing.block.depth) {
        contentLineMap.set(ln, entry);
      }
    }
  }

  const bgClass = settings.showSubtleBackground ? " ai-block-bg-enabled" : "";

  for (const [lineIdx, { block, presentation, revealed }] of openLineEntries) {
    const cmLine = doc.line(lineIdx + 1);
    const nestedClass = block.depth > 0 ? " ai-block-nested" : "";
    const isEmpty = block.contentEndLine < block.contentStartLine;
    const pos = isEmpty ? "single" : "start";

    if (revealed) {
      decorations.push(
        Decoration.line({
          class: `ai-block-line ai-block-marker-revealed ai-block-marker-open${bgClass}${nestedClass}`,
          attributes: buildLineAttributes(block, presentation, pos),
        }).range(cmLine.from)
      );
    } else {
      decorations.push(
        Decoration.line({
          class: `ai-block-line ai-block-header-line${bgClass}${nestedClass}`,
          attributes: buildLineAttributes(block, presentation, pos),
        }).range(cmLine.from)
      );
      const label = formatBlockLabel(block, settings.showDateInBadge);
      const tooltip = formatBlockTooltip(block);
      decorations.push(
        Decoration.replace({
          widget: new AiBlockHeaderWidget(
            label,
            tooltip,
            presentation.paletteIndex,
            presentation.customColor,
            block.mode ?? "auto",
            cmLine.from,
            onClaimByOpenLine
          ),
        }).range(cmLine.from, cmLine.to)
      );
    }
  }

  for (const [lineIdx, { block, presentation, revealed }] of closeLineEntries) {
    const cmLine = doc.line(lineIdx + 1);
    const nestedClass = block.depth > 0 ? " ai-block-nested" : "";

    if (revealed) {
      decorations.push(
        Decoration.line({
          class: `ai-block-line ai-block-marker-revealed ai-block-marker-close${bgClass}${nestedClass}`,
          attributes: buildLineAttributes(block, presentation, "end"),
        }).range(cmLine.from)
      );
    } else if (cmLine.from > 0) {
      decorations.push(Decoration.replace({}).range(cmLine.from - 1, cmLine.to));
    } else {
      decorations.push(Decoration.replace({}).range(cmLine.from, cmLine.to));
    }
  }

  for (const [lineIdx, { block, presentation }] of contentLineMap) {
    if (openLineEntries.has(lineIdx) || closeLineEntries.has(lineIdx)) {
      continue;
    }
    const cmLine = doc.line(lineIdx + 1);
    const isStart = lineIdx === block.contentStartLine;
    const isEnd = lineIdx === block.contentEndLine;
    const pos =
      isStart && isEnd ? "single" : isStart ? "start" : isEnd ? "end" : "middle";
    const nestedClass = block.depth > 0 ? " ai-block-nested" : "";

    decorations.push(
      Decoration.line({
        class: `ai-block-line ai-block-content-line ai-block-pos-${pos}${bgClass}${nestedClass}`,
        attributes: buildLineAttributes(block, presentation, pos),
      }).range(cmLine.from)
    );
  }

  return Decoration.set(decorations, true);
}

/**
 * Creates the CodeMirror 6 Live Preview extension for `ai-block` rendering.
 * Automatically disables itself in Source Mode so raw comments remain untouched.
 */
export function createLivePreviewExtension(
  getSettings: () => AiAuthorshipSettings
): Extension {
  const aiBlocksField = StateField.define<ParseResult>({
    create(state) {
      return parseDoc(state.doc);
    },
    update(value, tr) {
      return tr.docChanged ? parseDoc(tr.state.doc) : value;
    },
  });

  const handleClaimByOpenLine = (view: EditorView, openLineIndex: number): void => {
    const parsed = view.state.field(aiBlocksField, false);
    const block = parsed?.blocks.find((b) => b.openLine === openLineIndex);
    if (!block) return;

    if (claimBlockInEditorView(view, block)) {
      new Notice("Block claimed as human-authored.");
    }
  };

  const aiBlockDecorationsField = StateField.define<DecorationSet>({
    create(state) {
      if (!state.field(editorLivePreviewField, false)) {
        return Decoration.none;
      }
      return buildDecorations(
        state.doc,
        state.selection,
        state.field(aiBlocksField),
        getSettings(),
        handleClaimByOpenLine
      );
    },
    update(decorations, tr) {
      const isLivePreview = tr.state.field(editorLivePreviewField, false);
      const wasLivePreview = tr.startState.field(editorLivePreviewField, false);
      const needsRefresh = tr.effects.some((e) => e.is(refreshAiAuthorshipEffect));

      if (!isLivePreview) {
        return Decoration.none;
      }

      if (
        !tr.docChanged &&
        !tr.selection &&
        !needsRefresh &&
        isLivePreview === wasLivePreview
      ) {
        return decorations;
      }

      return buildDecorations(
        tr.state.doc,
        tr.state.selection,
        tr.state.field(aiBlocksField),
        getSettings(),
        handleClaimByOpenLine
      );
    },
    provide(field) {
      return EditorView.decorations.from(field);
    },
  });

  return [aiBlocksField, aiBlockDecorationsField];
}

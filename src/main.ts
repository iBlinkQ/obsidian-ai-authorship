import type { EditorView } from "@codemirror/view";
import { Editor, getLanguage, MarkdownView, Notice, Plugin } from "obsidian";
import { findBlockAtLine } from "./block-actions";
import { getUiStrings } from "./i18n";
import {
  claimBlockInEditorView,
  createLivePreviewExtension,
  refreshAiAuthorshipEffect,
} from "./live-preview";
import { parseAiBlocks } from "./parser";
import { createReadingViewPostProcessor } from "./reading-view";
import { AiAuthorshipSettingTab } from "./settings";
import { AGENT_RULES_SNIPPET } from "./snippets";
import {
  AiAuthorshipSettings,
  DEFAULT_SETTINGS,
  resolveLoadedSettings,
} from "./types";

interface EditorWithCm {
  cm?: EditorView;
}

export default class AiAuthorshipPlugin extends Plugin {
  settings: AiAuthorshipSettings = { ...DEFAULT_SETTINGS, rules: [] };

  async onload(): Promise<void> {
    await this.loadSettings();

    this.registerEditorExtension(
      createLivePreviewExtension(() => this.settings)
    );
    this.registerMarkdownPostProcessor(
      createReadingViewPostProcessor(() => this.settings)
    );

    this.addSettingTab(new AiAuthorshipSettingTab(this.app, this));

    const { commands } = getUiStrings(getLanguage());

    this.addCommand({
      id: "toggle-markers",
      name: commands.toggleMarkers,
      callback: async () => {
        this.settings.enabled = !this.settings.enabled;
        await this.saveSettings();
      },
    });

    this.addCommand({
      id: "claim-block",
      name: commands.claimBlock,
      editorCheckCallback: (checking: boolean, editor: Editor) => {
        const cursorLine = editor.getCursor().line;
        const { blocks } = parseAiBlocks(editor.getValue());
        const block = findBlockAtLine(blocks, cursorLine);
        if (!block) return false;
        if (checking) return true;

        const cm = (editor as unknown as EditorWithCm).cm;
        if (cm && claimBlockInEditorView(cm, block)) {
          new Notice(getUiStrings(getLanguage()).notices.claimedBlock);
        }
        return true;
      },
    });

    this.addCommand({
      id: "copy-agent-rules",
      name: commands.copyAgentRules,
      callback: async () => {
        const { notices } = getUiStrings(getLanguage());
        try {
          await navigator.clipboard.writeText(AGENT_RULES_SNIPPET);
          new Notice(notices.copiedAgentRules);
        } catch {
          new Notice(notices.clipboardUnavailableCommand);
        }
      },
    });
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<AiAuthorshipSettings> | null;
    const { settings, shouldPersist } = resolveLoadedSettings(saved);
    this.settings = settings;
    if (shouldPersist) {
      await this.saveData(this.settings);
    }
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.refreshAllViews();
  }

  refreshAllViews(): void {
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (!(leaf.view instanceof MarkdownView)) return;

      const cm = (leaf.view.editor as unknown as EditorWithCm).cm;
      if (cm) {
        cm.dispatch({ effects: refreshAiAuthorshipEffect.of(undefined) });
      }

      if (leaf.view.previewMode) {
        leaf.view.previewMode.rerender(true);
      }
    });
  }
}

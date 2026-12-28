import type { EditorView } from "@codemirror/view";
import { Editor, MarkdownView, Notice, Plugin } from "obsidian";
import { findBlockAtLine } from "./block-actions";
import {
  claimBlockInEditorView,
  createLivePreviewExtension,
  refreshAiAuthorshipEffect,
} from "./live-preview";
import { parseAiBlocks } from "./parser";
import { createReadingViewPostProcessor } from "./reading-view";
import { AiAuthorshipSettingTab } from "./settings";
import { AGENT_RULES_SNIPPET } from "./snippets";
import { AiAuthorshipSettings, DEFAULT_SETTINGS } from "./types";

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

    this.addCommand({
      id: "toggle-markers",
      name: "Toggle block markers",
      callback: async () => {
        this.settings.enabled = !this.settings.enabled;
        await this.saveSettings();
      },
    });

    this.addCommand({
      id: "claim-block",
      name: "Claim current AI block as human",
      editorCheckCallback: (checking: boolean, editor: Editor) => {
        const cursorLine = editor.getCursor().line;
        const { blocks } = parseAiBlocks(editor.getValue());
        const block = findBlockAtLine(blocks, cursorLine);
        if (!block) return false;
        if (checking) return true;

        const cm = (editor as unknown as EditorWithCm).cm;
        if (cm && claimBlockInEditorView(cm, block)) {
          new Notice("Block claimed as human-authored.");
        }
        return true;
      },
    });

    this.addCommand({
      id: "copy-agent-rules",
      name: "Copy agent rules snippet",
      callback: async () => {
        try {
          await navigator.clipboard.writeText(AGENT_RULES_SNIPPET);
          new Notice("Copied agent rules snippet to clipboard.");
        } catch {
          new Notice("Could not access clipboard.");
        }
      },
    });
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<AiAuthorshipSettings> | null;
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...(saved ?? {}),
      rules: Array.isArray(saved?.rules)
        ? saved.rules.map((r) => ({
            match: typeof r?.match === "string" ? r.match : "",
            color: typeof r?.color === "string" ? r.color : "",
            visible: typeof r?.visible === "boolean" ? r.visible : true,
          }))
        : [],
    };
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

import {
  App,
  Notice,
  PluginSettingTab,
  Setting,
  SettingDefinitionItem,
} from "obsidian";
import type AiAuthorshipPlugin from "./main";
import { sanitizeCustomColor } from "./palette";
import { AGENT_RULES_SNIPPET } from "./snippets";

export class AiAuthorshipSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: AiAuthorshipPlugin
  ) {
    super(app, plugin);
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        name: "Show AI block markers",
        desc: "Render the left authorship bar and top-right badge for paired AI block comments.",
        control: { type: "toggle", key: "enabled" },
      },
      {
        name: "Show date in badge",
        desc: "Append the block date next to source and author. The date is always available on hover.",
        control: { type: "toggle", key: "showDateInBadge" },
      },
      {
        name: "Subtle background tint",
        desc: "Apply a very light tint behind AI-authored blocks in addition to the left authorship bar.",
        control: { type: "toggle", key: "showSubtleBackground" },
      },
      {
        type: "group",
        id: "agent-quickstart",
        heading: "Quick start for AI agents",
        items: [
          {
            name: "Copy agent rules snippet",
            desc: "Copy a short rule block for AGENTS.md, CLAUDE.md, or system prompts so your agents automatically wrap generated blocks.",
            action: () => {
              void this.copyAgentRules();
            },
          },
        ],
      },
      {
        type: "list",
        id: "source-rules",
        heading: "Source and author overrides",
        emptyState:
          "No custom overrides yet. Add a rule to pick a color or hide markers for a specific source or author.",
        addItem: {
          name: "Add source rule",
          action: () => {
            this.plugin.settings.rules.push({
              match: "",
              color: "",
              visible: true,
            });
            void this.plugin.saveSettings();
            this.update();
          },
        },
        onDelete: (index) => {
          this.plugin.settings.rules.splice(index, 1);
          void this.plugin.saveSettings();
          this.update();
        },
        items: this.plugin.settings.rules.map((rule, index) => ({
          id: `rule-${index}`,
          name: rule.match || `Rule ${index + 1}`,
          searchable: false,
          render: (setting: Setting) => {
            setting.setClass("ai-authorship-rule-row");

            setting.addText((text) =>
              text
                .setPlaceholder("Source or source · author")
                .setValue(rule.match)
                .onChange(async (value) => {
                  this.plugin.settings.rules[index].match = value;
                  await this.plugin.saveSettings();
                })
            );

            setting.addText((text) =>
              text
                .setPlaceholder("#4A7396")
                .setValue(rule.color)
                .onChange(async (value) => {
                  this.plugin.settings.rules[index].color = value;
                  const valid =
                    value.trim() === "" || sanitizeCustomColor(value) !== null;
                  text.inputEl.toggleClass(
                    "ai-authorship-input-invalid",
                    !valid
                  );
                  await this.plugin.saveSettings();
                })
            );

            setting.addToggle((toggle) =>
              toggle
                .setTooltip("Show markers for this source")
                .setValue(rule.visible)
                .onChange(async (value) => {
                  this.plugin.settings.rules[index].visible = value;
                  await this.plugin.saveSettings();
                })
            );
          },
        })),
      },
    ];
  }

  private async copyAgentRules(): Promise<void> {
    try {
      await navigator.clipboard.writeText(AGENT_RULES_SNIPPET);
      new Notice("Copied agent rules snippet to clipboard.");
    } catch {
      new Notice("Could not access clipboard. Copy the snippet from the plugin documentation.");
    }
  }

  getControlValue(key: string): unknown {
    const settings: Record<string, unknown> = { ...this.plugin.settings };
    return settings[key];
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    switch (key) {
      case "enabled":
        this.plugin.settings.enabled = Boolean(value);
        break;
      case "showDateInBadge":
        this.plugin.settings.showDateInBadge = Boolean(value);
        break;
      case "showSubtleBackground":
        this.plugin.settings.showSubtleBackground = Boolean(value);
        break;
      default:
        return;
    }
    await this.plugin.saveSettings();
  }
}

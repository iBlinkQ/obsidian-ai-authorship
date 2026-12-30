import {
  App,
  getLanguage,
  Modal,
  Notice,
  PluginSettingTab,
  setIcon,
  Setting,
  SettingDefinitionItem,
} from "obsidian";
import { getUiStrings, type UiStrings } from "./i18n";
import type AiAuthorshipPlugin from "./main";
import {
  findPresetColorByHex,
  findPresetGradient,
  PRESET_COLORS,
  PRESET_GRADIENTS,
  sanitizeCustomColor,
} from "./palette";
import { AGENT_RULES_SNIPPET } from "./snippets";
import type { SourceStyleRule } from "./types";

interface ColorDisplay {
  label: string;
  startColor: string | null;
  endColor: string | null;
  isInvalid: boolean;
}

function getColorDisplay(
  color: string,
  colorEnd: string | undefined,
  settingsStrings: UiStrings["settings"]
): ColorDisplay {
  const startRaw = color.trim();
  const endRaw = (colorEnd ?? "").trim();

  if (!startRaw && !endRaw) {
    return {
      label: settingsStrings.colorAutoLabel,
      startColor: null,
      endColor: null,
      isInvalid: false,
    };
  }

  const safeStart = startRaw ? sanitizeCustomColor(startRaw) : null;
  const safeEnd = endRaw ? sanitizeCustomColor(endRaw) : null;

  if ((startRaw && !safeStart) || (endRaw && !safeEnd) || (!safeStart && safeEnd)) {
    return {
      label: settingsStrings.colorInvalidLabel,
      startColor: safeStart,
      endColor: null,
      isInvalid: true,
    };
  }

  if (safeStart && safeEnd) {
    const gradient = findPresetGradient(safeStart, safeEnd);
    return {
      label: gradient
        ? settingsStrings.presetGradients[gradient.id]
        : `${safeStart} → ${safeEnd}`,
      startColor: safeStart,
      endColor: safeEnd,
      isInvalid: false,
    };
  }

  const preset = safeStart ? findPresetColorByHex(safeStart) : null;
  if (preset) {
    return {
      label: settingsStrings.presetColors[preset.id],
      startColor: preset.hex,
      endColor: null,
      isInvalid: false,
    };
  }
  return {
    label: safeStart ?? settingsStrings.colorAutoLabel,
    startColor: safeStart,
    endColor: null,
    isInvalid: false,
  };
}

class ConfirmDeleteRuleModal extends Modal {
  constructor(
    app: App,
    private readonly ruleName: string,
    private readonly strings: UiStrings["settings"],
    private readonly onConfirm: () => void
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: this.strings.deleteRuleModalTitle });
    contentEl.createEl("p", {
      text: this.strings.deleteRuleModalDesc(this.ruleName),
    });

    new Setting(contentEl)
      .addButton((button) =>
        button
          .setButtonText(this.strings.deleteRuleCancel)
          .onClick(() => this.close())
      )
      .addButton((button) =>
        button
          .setButtonText(this.strings.deleteRuleConfirm)
          .setDestructive()
          .onClick(() => {
            this.close();
            this.onConfirm();
          })
      );
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

export class AiAuthorshipSettingTab extends PluginSettingTab {
  private expandedRuleIndex: number | null = null;

  constructor(
    app: App,
    private readonly plugin: AiAuthorshipPlugin
  ) {
    super(app, plugin);
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    const strings = getUiStrings(getLanguage()).settings;

    return [
      {
        name: strings.enabledName,
        desc: strings.enabledDesc,
        control: { type: "toggle", key: "enabled" },
      },
      {
        name: strings.showDateInBadgeName,
        desc: strings.showDateInBadgeDesc,
        control: { type: "toggle", key: "showDateInBadge" },
      },
      {
        name: strings.showSubtleBackgroundName,
        desc: strings.showSubtleBackgroundDesc,
        control: { type: "toggle", key: "showSubtleBackground" },
      },
      {
        type: "group",
        id: "agent-quickstart",
        heading: strings.agentQuickstartHeading,
        items: [
          {
            name: strings.copyAgentRulesName,
            desc: strings.copyAgentRulesDesc,
            render: (setting: Setting) => {
              setting.addButton((button) =>
                button
                  .setButtonText(strings.copyAgentRulesButton)
                  .setCta()
                  .onClick(() => {
                    void this.copyAgentRules();
                  })
              );
            },
          },
        ],
      },
      {
        type: "list",
        id: "source-rules",
        heading: strings.sourceRulesHeading,
        emptyState: strings.sourceRulesEmptyState,
        addItem: {
          name: strings.addSourceRuleName,
          action: () => {
            this.plugin.settings.rules.push({
              match: "",
              color: "",
              visible: true,
            });
            this.expandedRuleIndex = null;
            void this.plugin.saveSettings();
            this.update();
          },
        },
        onDelete: (index) => {
          const targetRule = this.plugin.settings.rules[index];
          if (!targetRule) return;
          const ruleLabel =
            targetRule.match.trim() || strings.defaultRuleName(index);
          new ConfirmDeleteRuleModal(this.app, ruleLabel, strings, () => {
            const currentIndex = this.plugin.settings.rules.indexOf(targetRule);
            if (currentIndex === -1) return;
            this.plugin.settings.rules.splice(currentIndex, 1);
            if (this.expandedRuleIndex === currentIndex) {
              this.expandedRuleIndex = null;
            } else if (
              this.expandedRuleIndex !== null &&
              currentIndex < this.expandedRuleIndex
            ) {
              this.expandedRuleIndex -= 1;
            }
            void this.plugin.saveSettings();
            this.update();
          }).open();
        },
        items: this.plugin.settings.rules.map((rule, index) => ({
          id: `rule-${index}`,
          name: rule.match || strings.defaultRuleName(index),
          searchable: false,
          render: (setting: Setting) => {
            return this.renderRuleRow(setting, rule, index, strings);
          },
        })),
      },
    ];
  }

  private renderRuleRow(
    setting: Setting,
    rule: SourceStyleRule,
    index: number,
    strings: UiStrings["settings"]
  ): (() => void) | void {
    setting.setClass("ai-authorship-rule-row");
    // Obsidian's declarative list update clears controlEl but reuses settingEl.
    setting.settingEl
      .querySelectorAll(".ai-authorship-color-panel")
      .forEach((el) => el.remove());

    setting.addText((text) =>
      text
        .setPlaceholder(strings.matchPlaceholder)
        .setValue(rule.match)
        .onChange(async (value) => {
          this.plugin.settings.rules[index].match = value;
          await this.plugin.saveSettings();
        })
    );

    const isExpanded = this.expandedRuleIndex === index;
    const triggerBtn = setting.controlEl.createEl("button", {
      cls: "ai-authorship-color-trigger",
      attr: {
        type: "button",
        "aria-label": strings.colorPickerAriaLabel,
        "aria-expanded": String(isExpanded),
      },
    });
    const dotEl = triggerBtn.createSpan({
      cls: "ai-authorship-color-dot",
      attr: { "aria-hidden": "true" },
    });
    const labelEl = triggerBtn.createSpan({
      cls: "ai-authorship-color-label",
    });
    const chevronEl = triggerBtn.createSpan({
      cls: "ai-authorship-color-chevron",
      attr: { "aria-hidden": "true" },
    });
    setIcon(chevronEl, isExpanded ? "chevron-up" : "chevron-down");

    const syncTrigger = (
      colorValue: string,
      colorEndValue: string | undefined
    ): void => {
      const display = getColorDisplay(colorValue, colorEndValue, strings);
      labelEl.setText(display.label);
      const isAuto = display.startColor === null;
      const isGrad = Boolean(display.startColor && display.endColor);
      dotEl.toggleClass("is-auto", isAuto);
      dotEl.toggleClass("is-gradient", isGrad);
      dotEl.setCssProps({
        "--ai-swatch-color": display.startColor ?? "transparent",
        "--ai-swatch-end": display.endColor ?? display.startColor ?? "transparent",
      });
      triggerBtn.toggleClass("ai-authorship-input-invalid", display.isInvalid);
    };
    syncTrigger(rule.color, rule.colorEnd);

    triggerBtn.addEventListener("click", () => {
      this.expandedRuleIndex = this.expandedRuleIndex === index ? null : index;
      this.update();
    });

    setting.addToggle((toggle) =>
      toggle
        .setTooltip(strings.visibleTooltip)
        .setValue(rule.visible)
        .onChange(async (value) => {
          this.plugin.settings.rules[index].visible = value;
          await this.plugin.saveSettings();
        })
    );

    // Replace the list item's ambiguous `×` affordance with a trash icon so
    // users never mistake row deletion for closing the expanded color panel.
    queueMicrotask(() => {
      const deleteBtn = setting.controlEl.querySelector<HTMLElement>(
        ".extra-setting-button"
      );
      if (deleteBtn) {
        setIcon(deleteBtn, "trash-2");
        deleteBtn.setAttribute("aria-label", strings.deleteRuleTooltip);
        deleteBtn.addClass("ai-authorship-delete-btn");
      }
    });

    if (!isExpanded) return;

    const panel = setting.settingEl.createDiv({
      cls: "ai-authorship-color-panel",
    });
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        this.expandedRuleIndex = null;
        this.update();
      }
    });

    const activeStart = rule.color.trim().toLowerCase();
    const activeEnd = (rule.colorEnd ?? "").trim().toLowerCase();

    // Row 1: 8 dual-color gradient presets + explicit Collapse button.
    const gradHeader = panel.createDiv({
      cls: "ai-authorship-color-section-header",
    });
    gradHeader.createSpan({
      cls: "ai-authorship-color-section-label",
      text: strings.colorGradientsHeading,
    });
    const closeBtn = gradHeader.createEl("button", {
      cls: "ai-authorship-color-close",
      attr: {
        type: "button",
        "aria-label": strings.colorPanelClose,
      },
    });
    closeBtn.createSpan({ text: strings.colorPanelClose });
    const closeIcon = closeBtn.createSpan({
      cls: "ai-authorship-color-close-icon",
      attr: { "aria-hidden": "true" },
    });
    setIcon(closeIcon, "chevron-up");
    closeBtn.addEventListener("click", () => {
      this.expandedRuleIndex = null;
      this.update();
    });
    const gradGrid = panel.createDiv({
      cls: "ai-authorship-color-grid is-gradient",
    });
    for (const gradient of PRESET_GRADIENTS) {
      const gradName = strings.presetGradients[gradient.id];
      const hint = strings.presetGradientHints[gradient.id];
      const tooltip = hint
        ? `${gradName} · ${hint} (${gradient.start} → ${gradient.end})`
        : `${gradName} (${gradient.start} → ${gradient.end})`;
      const isSelected =
        activeStart === gradient.start.toLowerCase() &&
        activeEnd === gradient.end.toLowerCase();
      const swatch = gradGrid.createEl("button", {
        cls: isSelected
          ? "ai-authorship-color-swatch is-gradient is-selected"
          : "ai-authorship-color-swatch is-gradient",
        attr: {
          type: "button",
          title: tooltip,
          "aria-label": tooltip,
          "aria-pressed": String(isSelected),
        },
      });
      swatch.setCssProps({
        "--ai-swatch-color": gradient.start,
        "--ai-swatch-end": gradient.end,
      });
      swatch.addEventListener("click", () => {
        this.plugin.settings.rules[index].color = gradient.start;
        this.plugin.settings.rules[index].colorEnd = gradient.end;
        this.expandedRuleIndex = null;
        void this.plugin.saveSettings();
        this.update();
      });
    }

    // Rows 2–3: 16 solid color presets.
    panel.createDiv({
      cls: "ai-authorship-color-section-label",
      text: strings.colorSolidsHeading,
    });
    const solidGrid = panel.createDiv({ cls: "ai-authorship-color-grid" });

    for (const preset of PRESET_COLORS) {
      const presetName = strings.presetColors[preset.id];
      const hint = strings.presetColorHints[preset.id];
      const tooltip = hint
        ? `${presetName} · ${hint} (${preset.hex})`
        : `${presetName} (${preset.hex})`;
      const isSelected =
        activeEnd === "" && activeStart === preset.hex.toLowerCase();
      const swatch = solidGrid.createEl("button", {
        cls: isSelected
          ? "ai-authorship-color-swatch is-selected"
          : "ai-authorship-color-swatch",
        attr: {
          type: "button",
          title: tooltip,
          "aria-label": tooltip,
          "aria-pressed": String(isSelected),
        },
      });
      swatch.setCssProps({ "--ai-swatch-color": preset.hex });
      swatch.addEventListener("click", () => {
        this.plugin.settings.rules[index].color = preset.hex;
        this.plugin.settings.rules[index].colorEnd = "";
        this.expandedRuleIndex = null;
        void this.plugin.saveSettings();
        this.update();
      });
    }

    const footer = panel.createDiv({ cls: "ai-authorship-color-footer" });
    const autoBtn = footer.createEl("button", {
      cls:
        activeStart === "" && activeEnd === ""
          ? "ai-authorship-color-auto is-selected"
          : "ai-authorship-color-auto",
      text: strings.colorAutoLabel,
      attr: {
        type: "button",
        "aria-pressed": String(activeStart === "" && activeEnd === ""),
      },
    });
    autoBtn.addEventListener("click", () => {
      this.plugin.settings.rules[index].color = "";
      this.plugin.settings.rules[index].colorEnd = "";
      this.expandedRuleIndex = null;
      void this.plugin.saveSettings();
      this.update();
    });

    const customWrap = footer.createDiv({
      cls: "ai-authorship-color-custom",
    });
    customWrap.createSpan({
      cls: "ai-authorship-color-custom-label",
      text: strings.colorCustomLabel,
    });
    const hexInput = customWrap.createEl("input", {
      cls: "ai-authorship-color-hex-input",
      attr: {
        type: "text",
        placeholder: strings.colorPlaceholder,
        spellcheck: "false",
      },
    });
    hexInput.value = rule.color;

    customWrap.createSpan({
      cls: "ai-authorship-color-custom-arrow",
      text: "→",
      attr: { "aria-hidden": "true" },
    });

    const endHexInput = customWrap.createEl("input", {
      cls: "ai-authorship-color-hex-input",
      attr: {
        type: "text",
        placeholder: strings.colorEndPlaceholder,
        spellcheck: "false",
      },
    });
    endHexInput.value = rule.colorEnd ?? "";

    const handleCustomColorChange = (): void => {
      const startValue = hexInput.value;
      const endValue = endHexInput.value;
      this.plugin.settings.rules[index].color = startValue;
      this.plugin.settings.rules[index].colorEnd = endValue;

      const startValid =
        startValue.trim() === "" || sanitizeCustomColor(startValue) !== null;
      const endValid =
        endValue.trim() === "" ||
        (sanitizeCustomColor(endValue) !== null &&
          startValue.trim() !== "" &&
          startValid);
      hexInput.toggleClass("ai-authorship-input-invalid", !startValid);
      endHexInput.toggleClass("ai-authorship-input-invalid", !endValid);
      syncTrigger(startValue, endValue);

      const nextStart = startValue.trim().toLowerCase();
      const nextEnd = endValue.trim().toLowerCase();
      const isAuto = nextStart === "" && nextEnd === "";
      autoBtn.toggleClass("is-selected", isAuto);
      autoBtn.setAttribute("aria-pressed", String(isAuto));

      gradGrid
        .querySelectorAll<HTMLButtonElement>(".ai-authorship-color-swatch")
        .forEach((btn, idx) => {
          const g = PRESET_GRADIENTS[idx];
          const matched =
            nextStart === g.start.toLowerCase() &&
            nextEnd === g.end.toLowerCase();
          btn.toggleClass("is-selected", matched);
          btn.setAttribute("aria-pressed", String(matched));
        });

      solidGrid
        .querySelectorAll<HTMLButtonElement>(".ai-authorship-color-swatch")
        .forEach((btn, idx) => {
          const matched =
            nextEnd === "" && nextStart === PRESET_COLORS[idx].hex.toLowerCase();
          btn.toggleClass("is-selected", matched);
          btn.setAttribute("aria-pressed", String(matched));
        });

      void this.plugin.saveSettings();
    };

    hexInput.addEventListener("input", handleCustomColorChange);
    endHexInput.addEventListener("input", handleCustomColorChange);

    return () => {
      panel.remove();
    };
  }

  private async copyAgentRules(): Promise<void> {
    const { notices } = getUiStrings(getLanguage());
    try {
      await navigator.clipboard.writeText(AGENT_RULES_SNIPPET);
      new Notice(notices.copiedAgentRules);
    } catch {
      new Notice(notices.clipboardUnavailableSettings);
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

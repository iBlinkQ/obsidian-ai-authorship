import type { PresetColorId, PresetGradientId } from "./palette";
import type { TooltipLabels } from "./parser";

export type UiLocale = "en" | "zh-CN";

export interface UiStrings {
  settings: {
    enabledName: string;
    enabledDesc: string;
    showDateInBadgeName: string;
    showDateInBadgeDesc: string;
    showSubtleBackgroundName: string;
    showSubtleBackgroundDesc: string;
    agentQuickstartHeading: string;
    copyAgentRulesName: string;
    copyAgentRulesDesc: string;
    copyAgentRulesButton: string;
    sourceRulesHeading: string;
    sourceRulesEmptyState: string;
    addSourceRuleName: string;
    defaultRuleName: (index: number) => string;
    matchPlaceholder: string;
    colorPlaceholder: string;
    colorEndPlaceholder: string;
    colorGradientsHeading: string;
    colorSolidsHeading: string;
    colorPanelClose: string;
    colorAutoLabel: string;
    colorCustomLabel: string;
    colorPickerAriaLabel: string;
    colorInvalidLabel: string;
    visibleTooltip: string;
    deleteRuleTooltip: string;
    deleteRuleModalTitle: string;
    deleteRuleModalDesc: (name: string) => string;
    deleteRuleConfirm: string;
    deleteRuleCancel: string;
    presetGradients: Record<PresetGradientId, string>;
    presetGradientHints: Partial<Record<PresetGradientId, string>>;
    presetColors: Record<PresetColorId, string>;
    presetColorHints: Partial<Record<PresetColorId, string>>;
  };
  commands: {
    toggleMarkers: string;
    claimBlock: string;
    copyAgentRules: string;
  };
  notices: {
    copiedAgentRules: string;
    clipboardUnavailableSettings: string;
    clipboardUnavailableCommand: string;
    claimedBlock: string;
  };
  badge: {
    claimTitle: string;
    claimAriaLabel: string;
    editMarkerTooltip: (tooltip: string) => string;
  };
  tooltip: TooltipLabels;
}

const EN_STRINGS: UiStrings = {
  settings: {
    enabledName: "Show AI block markers",
    enabledDesc:
      "Render the left authorship bar and top-right badge for paired AI block comments.",
    showDateInBadgeName: "Show date in badge",
    showDateInBadgeDesc:
      "Append the block date next to source and author. The date is always available on hover.",
    showSubtleBackgroundName: "Subtle background tint",
    showSubtleBackgroundDesc:
      "Apply a very light tint behind AI-authored blocks in addition to the left authorship bar.",
    agentQuickstartHeading: "Quick start for AI agents",
    copyAgentRulesName: "Copy agent rules snippet",
    copyAgentRulesDesc:
      "Copy a short rule block for AGENTS.md, CLAUDE.md, or system prompts so your agents automatically wrap generated blocks.",
    copyAgentRulesButton: "Copy rules",
    sourceRulesHeading: "Source and author overrides",
    sourceRulesEmptyState:
      "No custom overrides yet. Add a rule to pick a color or hide markers for a specific source or author.",
    addSourceRuleName: "Add source rule",
    defaultRuleName: (index) => `Rule ${index + 1}`,
    matchPlaceholder: "Source or source · author",
    colorPlaceholder: "#D97757",
    colorEndPlaceholder: "End (opt.)",
    colorGradientsHeading: "Gradients",
    colorSolidsHeading: "Solids",
    colorPanelClose: "Collapse",
    colorAutoLabel: "Auto",
    colorCustomLabel: "Custom",
    colorPickerAriaLabel: "Choose marker color",
    colorInvalidLabel: "Invalid",
    visibleTooltip: "Show markers for this source",
    deleteRuleTooltip: "Delete rule",
    deleteRuleModalTitle: "Delete source rule?",
    deleteRuleModalDesc: (name) =>
      `Remove the style override rule for "${name}"?`,
    deleteRuleConfirm: "Delete",
    deleteRuleCancel: "Cancel",
    presetGradients: {
      claude: "Coral berry",
      flame: "Amber flame",
      mossTeal: "Moss mint",
      gpt: "Emerald blue",
      antigravity: "Blue violet",
      qwen: "Violet rose",
      sunset: "Rose blue",
      plumSlate: "Magenta slate",
    },
    presetGradientHints: {
      claude: "Claude",
      flame: "Cursor / Mistral",
      mossTeal: "Copilot / Roo Code",
      gpt: "GPT / OpenAI",
      antigravity: "Antigravity / Gemini",
      qwen: "Qwen / Cline",
    },
    presetColors: {
      claude: "Terracotta",
      cursor: "Signal orange",
      amber: "Amber",
      moss: "Moss",
      copilot: "Emerald",
      chatgpt: "Mint green",
      perplexity: "Teal",
      cerulean: "Cerulean",
      antigravity: "Google blue",
      deepseek: "Deep blue",
      qwen: "Indigo violet",
      cline: "Orchid",
      rose: "Rose",
      berry: "Berry",
      umber: "Umber",
      slate: "Slate",
    },
    presetColorHints: {
      claude: "Claude",
      cursor: "Cursor",
      amber: "Mistral / Doubao",
      moss: "Roo Code",
      copilot: "GitHub Copilot",
      chatgpt: "ChatGPT / OpenAI",
      perplexity: "Perplexity / Windsurf",
      antigravity: "Antigravity / Gemini",
      deepseek: "DeepSeek",
      qwen: "Qwen",
      cline: "Cline",
      slate: "Kimi / Grok",
    },
  },
  commands: {
    toggleMarkers: "Toggle block markers",
    claimBlock: "Claim current AI block as human",
    copyAgentRules: "Copy agent rules snippet",
  },
  notices: {
    copiedAgentRules: "Copied agent rules snippet to clipboard.",
    clipboardUnavailableSettings:
      "Could not access clipboard. Copy the snippet from the plugin documentation.",
    clipboardUnavailableCommand: "Could not access clipboard.",
    claimedBlock: "Block claimed as human-authored.",
  },
  badge: {
    claimTitle: "Claim as human-authored (remove markers)",
    claimAriaLabel: "Claim as human-authored",
    editMarkerTooltip: (tooltip) => `${tooltip} (click to edit marker)`,
  },
  tooltip: {
    source: "Source",
    author: "Author",
    mode: "Mode",
    date: "Date",
    separator: ": ",
  },
};

const ZH_CN_STRINGS: UiStrings = {
  settings: {
    enabledName: "显示 AI 块标记",
    enabledDesc: "为成对的 AI 块注释渲染左侧归属标尺和右上角角标。",
    showDateInBadgeName: "在角标中显示日期",
    showDateInBadgeDesc: "在来源和作者后追加日期。悬停角标时始终可查看日期。",
    showSubtleBackgroundName: "浅色背景底纹",
    showSubtleBackgroundDesc:
      "在左侧归属标尺之外，为 AI 写入块叠加极浅的背景底色。",
    agentQuickstartHeading: "AI Agent 快速接入",
    copyAgentRulesName: "复制 Agent 规则片段",
    copyAgentRulesDesc:
      "复制一段简短规则到 AGENTS.md、CLAUDE.md 或系统提示词，让 Agent 自动为生成内容加上注释标记。",
    copyAgentRulesButton: "复制规则",
    sourceRulesHeading: "来源与作者样式覆盖",
    sourceRulesEmptyState:
      "暂无自定义规则。添加规则后，可为指定来源或作者自定义颜色，或隐藏其标记。",
    addSourceRuleName: "添加来源规则",
    defaultRuleName: (index) => `规则 ${index + 1}`,
    matchPlaceholder: "来源 或 来源 · 作者",
    colorPlaceholder: "#D97757",
    colorEndPlaceholder: "结束色（可选）",
    colorGradientsHeading: "渐变",
    colorSolidsHeading: "纯色",
    colorPanelClose: "收起",
    colorAutoLabel: "自动",
    colorCustomLabel: "自定义",
    colorPickerAriaLabel: "选择标记颜色",
    colorInvalidLabel: "无效",
    visibleTooltip: "显示此来源的标记",
    deleteRuleTooltip: "删除规则",
    deleteRuleModalTitle: "删除来源规则？",
    deleteRuleModalDesc: (name) => `确定删除「${name}」的样式覆盖规则吗？`,
    deleteRuleConfirm: "删除",
    deleteRuleCancel: "取消",
    presetGradients: {
      claude: "陶玫渐变",
      flame: "橙金渐变",
      mossTeal: "青苔渐变",
      gpt: "翠蓝渐变",
      antigravity: "蓝紫渐变",
      qwen: "紫霞渐变",
      sunset: "暮霞渐变",
      plumSlate: "紫红石墨",
    },
    presetGradientHints: {
      claude: "Claude",
      flame: "Cursor / Mistral",
      mossTeal: "Copilot / Roo Code",
      gpt: "GPT / OpenAI",
      antigravity: "Antigravity / Gemini",
      qwen: "Qwen / Cline",
    },
    presetColors: {
      claude: "陶土橙",
      cursor: "信号橙",
      amber: "琥珀金",
      moss: "苔藓绿",
      copilot: "松翠绿",
      chatgpt: "翡翠绿",
      perplexity: "深青碧",
      cerulean: "湖水蓝",
      antigravity: "谷歌蓝",
      deepseek: "深海蓝",
      qwen: "通义紫",
      cline: "兰暮紫",
      rose: "烟霞粉",
      berry: "绯莓红",
      umber: "暖棕褐",
      slate: "石板灰",
    },
    presetColorHints: {
      claude: "Claude",
      cursor: "Cursor",
      amber: "Mistral / 豆包",
      moss: "Roo Code",
      copilot: "GitHub Copilot",
      chatgpt: "ChatGPT / OpenAI",
      perplexity: "Perplexity / Windsurf",
      antigravity: "Antigravity / Gemini",
      deepseek: "DeepSeek",
      qwen: "Qwen",
      cline: "Cline",
      slate: "Kimi / Grok",
    },
  },
  commands: {
    toggleMarkers: "切换块标记显示",
    claimBlock: "将当前 AI 块转为人工主导",
    copyAgentRules: "复制 Agent 规则片段",
  },
  notices: {
    copiedAgentRules: "已将 Agent 规则片段复制到剪贴板。",
    clipboardUnavailableSettings:
      "无法访问剪贴板，请从插件文档中复制该片段。",
    clipboardUnavailableCommand: "无法访问剪贴板。",
    claimedBlock: "已将该块转为人工主导。",
  },
  badge: {
    claimTitle: "转为人工主导（移除首尾标记）",
    claimAriaLabel: "转为人工主导",
    editMarkerTooltip: (tooltip) => `${tooltip}（点击编辑标记）`,
  },
  tooltip: {
    source: "来源",
    author: "作者",
    mode: "模式",
    date: "日期",
    separator: "：",
  },
};

const UI_STRINGS: Record<UiLocale, UiStrings> = {
  en: EN_STRINGS,
  "zh-CN": ZH_CN_STRINGS,
};

/**
 * Resolves Obsidian's UI language code to the plugin's supported UI locale.
 * Simplified Chinese (`zh`, `zh-CN`, `zh-Hans`) uses `zh-CN`; all other
 * languages (including Traditional Chinese `zh-TW`) fall back to `en`.
 */
export function resolveUiLocale(language: string): UiLocale {
  const normalized = language.trim().toLowerCase();
  if (
    normalized === "zh" ||
    normalized === "zh-cn" ||
    normalized === "zh-hans"
  ) {
    return "zh-CN";
  }
  return "en";
}

/** Returns localized UI strings matching Obsidian's current language code. */
export function getUiStrings(language: string): UiStrings {
  return UI_STRINGS[resolveUiLocale(language)];
}

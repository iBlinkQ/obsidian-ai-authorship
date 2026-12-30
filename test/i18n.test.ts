import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getUiStrings, resolveUiLocale } from "../src/i18n";
import {
  findPresetColorByHex,
  findPresetGradient,
  interpolateColor,
  PRESET_COLORS,
  PRESET_GRADIENTS,
  resolveBlockPresentation,
  sanitizeCustomColor,
} from "../src/palette";
import { formatBlockTooltip } from "../src/parser";
import { DEFAULT_SOURCE_RULES, resolveLoadedSettings } from "../src/types";

describe("UI locale resolution", () => {
  it("maps Simplified Chinese language codes to zh-CN", () => {
    for (const code of ["zh", "ZH", "zh-CN", "zh-cn", "zh-Hans", " zh-CN "]) {
      assert.equal(resolveUiLocale(code), "zh-CN", `expected zh-CN for ${JSON.stringify(code)}`);
    }
  });

  it("falls back to en for Traditional Chinese and all other languages", () => {
    for (const code of ["zh-TW", "zh-HK", "zh-Hant", "en", "en-GB", "ja", "fr", "de", ""]) {
      assert.equal(resolveUiLocale(code), "en", `expected en for ${JSON.stringify(code)}`);
    }
  });
});

describe("localized UI strings", () => {
  it("returns distinct English and Simplified Chinese dictionaries", () => {
    const en = getUiStrings("en");
    const zh = getUiStrings("zh");
    const fallback = getUiStrings("zh-TW");

    assert.equal(fallback, en);
    assert.equal(en.settings.enabledName, "Show AI block markers");
    assert.equal(zh.settings.enabledName, "显示 AI 块标记");
    assert.equal(en.settings.defaultRuleName(0), "Rule 1");
    assert.equal(zh.settings.defaultRuleName(0), "规则 1");
    assert.equal(
      en.badge.editMarkerTooltip("Source: Codex"),
      "Source: Codex (click to edit marker)"
    );
    assert.equal(
      zh.badge.editMarkerTooltip("来源：Codex"),
      "来源：Codex（点击编辑标记）"
    );
  });

  it("formats block tooltips with localized labels and separators", () => {
    const block = {
      source: "Orca Bot",
      author: "Jason",
      mode: "auto",
      date: "2026-12-26",
    };

    assert.equal(
      formatBlockTooltip(block, getUiStrings("en").tooltip),
      "Source: Orca Bot · Author: Jason · Mode: auto · Date: 2026-12-26"
    );
    assert.equal(
      formatBlockTooltip(block, getUiStrings("zh").tooltip),
      "来源：Orca Bot · 作者：Jason · 模式：auto · 日期：2026-12-26"
    );
    assert.equal(
      formatBlockTooltip(block, getUiStrings("ja").tooltip),
      "Source: Orca Bot · Author: Jason · Mode: auto · Date: 2026-12-26"
    );
  });

  it("provides 16 unique, valid preset colors with localized labels", () => {
    assert.equal(PRESET_COLORS.length, 16);
    const ids = new Set<string>();
    const hexes = new Set<string>();
    const enLabels = getUiStrings("en").settings.presetColors;
    const zhLabels = getUiStrings("zh").settings.presetColors;

    for (const preset of PRESET_COLORS) {
      assert.ok(!ids.has(preset.id), `duplicate preset id: ${preset.id}`);
      assert.ok(!hexes.has(preset.hex.toLowerCase()), `duplicate hex: ${preset.hex}`);
      ids.add(preset.id);
      hexes.add(preset.hex.toLowerCase());
      assert.equal(sanitizeCustomColor(preset.hex), preset.hex);
      assert.equal(findPresetColorByHex(preset.hex.toLowerCase())?.id, preset.id);
      assert.ok(enLabels[preset.id].trim().length > 0);
      assert.ok(zhLabels[preset.id].trim().length > 0);
    }

    assert.equal(findPresetColorByHex("#123456"), null);
    assert.equal(getUiStrings("en").settings.copyAgentRulesButton, "Copy rules");
    assert.equal(getUiStrings("zh").settings.copyAgentRulesButton, "复制规则");
  });

  it("seeds default rules for GPT, Claude, and Antigravity once", () => {
    const fresh = resolveLoadedSettings(null);
    assert.equal(fresh.shouldPersist, true);
    assert.equal(fresh.settings.defaultRulesSeeded, true);
    assert.equal(fresh.settings.defaultGradientsUpgraded, true);
    assert.deepEqual(
      fresh.settings.rules.map((r) => r.match),
      ["GPT", "Claude", "Antigravity"]
    );
    for (const rule of DEFAULT_SOURCE_RULES) {
      assert.ok(
        findPresetColorByHex(rule.color) !== null,
        `default rule ${rule.match} color ${rule.color} should exist in PRESET_COLORS`
      );
      assert.ok(
        rule.colorEnd && findPresetGradient(rule.color, rule.colorEnd) !== null,
        `default rule ${rule.match} gradient should exist in PRESET_GRADIENTS`
      );
    }

    // Legacy empty config seeds defaults with gradients.
    const legacyEmpty = resolveLoadedSettings({
      enabled: false,
      rules: [],
    });
    assert.equal(legacyEmpty.shouldPersist, true);
    assert.equal(legacyEmpty.settings.enabled, false);
    assert.equal(legacyEmpty.settings.rules.length, 3);
    assert.equal(legacyEmpty.settings.rules[0].colorEnd, "#2563EB");

    // Untouched legacy solid trio upgrades once to gradients; custom colors stay intact.
    const legacySolidTrio = resolveLoadedSettings({
      defaultRulesSeeded: true,
      rules: [
        { match: "GPT", color: "#10A37F", visible: true },
        { match: "Claude", color: "#20808D", visible: true },
        { match: "Antigravity", color: "#4285F4", visible: true },
      ],
    });
    assert.equal(legacySolidTrio.shouldPersist, true);
    assert.equal(legacySolidTrio.settings.rules[0].colorEnd, "#2563EB");
    assert.equal(legacySolidTrio.settings.rules[1].color, "#20808D");
    assert.equal(legacySolidTrio.settings.rules[1].colorEnd, "");
    assert.equal(legacySolidTrio.settings.rules[2].colorEnd, "#9F58FA");

    const userCleared = resolveLoadedSettings({
      rules: [],
      defaultRulesSeeded: true,
      defaultGradientsUpgraded: true,
    });
    assert.equal(userCleared.shouldPersist, false);
    assert.deepEqual(userCleared.settings.rules, []);

    const existingCustom = resolveLoadedSettings({
      rules: [{ match: "Orca Bot", color: "#20808D", visible: true }],
      defaultGradientsUpgraded: true,
    });
    assert.equal(existingCustom.shouldPersist, false);
    assert.deepEqual(
      existingCustom.settings.rules.map((r) => r.match),
      ["Orca Bot"]
    );
  });

  it("provides 8 unique gradient presets and interpolates colors safely", () => {
    assert.equal(PRESET_GRADIENTS.length, 8);
    assert.equal(PRESET_GRADIENTS[3].id, "gpt");
    assert.equal(PRESET_GRADIENTS[7].id, "plumSlate");
    assert.equal(PRESET_GRADIENTS[7].start, "#C0427A");
    assert.equal(PRESET_GRADIENTS[7].end, "#626A77");
    const enGrads = getUiStrings("en").settings.presetGradients;
    const zhGrads = getUiStrings("zh").settings.presetGradients;

    for (const g of PRESET_GRADIENTS) {
      assert.equal(sanitizeCustomColor(g.start), g.start);
      assert.equal(sanitizeCustomColor(g.end), g.end);
      assert.notEqual(g.start.toLowerCase(), g.end.toLowerCase());
      assert.equal(findPresetGradient(g.start.toLowerCase(), g.end)?.id, g.id);
      assert.ok(enGrads[g.id].trim().length > 0);
      assert.ok(zhGrads[g.id].trim().length > 0);
    }

    assert.equal(interpolateColor("#000000", "#ffffff", 0), "rgb(0, 0, 0)");
    assert.equal(interpolateColor("#000000", "#ffffff", 0.5), "rgb(128, 128, 128)");
    assert.equal(interpolateColor("#000", "#fff", 1), "rgb(255, 255, 255)");
    assert.equal(
      interpolateColor("var(--a)", "var(--b)", 0.25),
      "color-mix(in srgb, var(--a) 75%, var(--b) 25%)"
    );

    const presentation = resolveBlockPresentation(
      { source: "Antigravity" },
      {
        enabled: true,
        showDateInBadge: false,
        showSubtleBackground: true,
        rules: [...DEFAULT_SOURCE_RULES],
      }
    );
    assert.equal(presentation.customColor, "#4285F4");
    assert.equal(presentation.customColorEnd, "#9F58FA");
  });
});

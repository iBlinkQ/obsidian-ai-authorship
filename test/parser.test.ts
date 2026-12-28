import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computePaletteIndex,
  findMatchingRule,
  PALETTE_SIZE,
  resolveBlockPresentation,
  sanitizeCustomColor,
} from "../src/palette";
import {
  findBlockForSection,
  formatBlockLabel,
  formatBlockTooltip,
  getSectionPosition,
  isClosingMarker,
  parseAiBlocks,
  parseOpeningMarker,
} from "../src/parser";
import { DEFAULT_SETTINGS } from "../src/types";

describe("parseOpeningMarker", () => {
  it("parses full dual-dimension attributes with spaces and Chinese", () => {
    const tag = parseOpeningMarker(
      '<!-- ai-block source="Orca Bot" author="Jason" mode="auto" date="2026-12-26" -->'
    );
    assert.deepEqual(tag, {
      source: "Orca Bot",
      author: "Jason",
      mode: "auto",
      date: "2026-12-26",
      attrs: {
        source: "Orca Bot",
        author: "Jason",
        mode: "auto",
        date: "2026-12-26",
      },
    });
  });

  it("parses source-only markers and preserves extra attributes", () => {
    const tag = parseOpeningMarker(
      '  <!--  ai-block  source="AIHOT 资讯"  run-id="r1"  -->  '
    );
    assert.ok(tag);
    assert.equal(tag.source, "AIHOT 资讯");
    assert.equal(tag.author, undefined);
    assert.equal(tag.mode, undefined);
    assert.equal(tag.date, undefined);
    assert.equal(tag.attrs["run-id"], "r1");
  });

  it("unescapes quotes and backslashes inside attribute values", () => {
    const tag = parseOpeningMarker(
      '<!-- ai-block source="Bot \\"Alpha\\"" author="A\\\\B" mode="assist" -->'
    );
    assert.ok(tag);
    assert.equal(tag.source, 'Bot "Alpha"');
    assert.equal(tag.author, "A\\B");
    assert.equal(tag.mode, "assist");
  });

  it("rejects missing or blank source, malformed junk, and inline multi-comments", () => {
    assert.equal(parseOpeningMarker("<!-- ai-block -->"), null);
    assert.equal(parseOpeningMarker('<!-- ai-block source="   " -->'), null);
    assert.equal(parseOpeningMarker('<!-- ai-block author="Jason" -->'), null);
    assert.equal(
      parseOpeningMarker('<!-- ai-block source="Orca" unquoted -->'),
      null
    );
    assert.equal(
      parseOpeningMarker(
        '<!-- ai-block source="Orca" --> inline <!-- /ai-block -->'
      ),
      null
    );
    assert.equal(
      parseOpeningMarker('prefix <!-- ai-block source="Orca" -->'),
      null
    );
  });
});

describe("isClosingMarker", () => {
  it("matches standalone closing markers with flexible spacing", () => {
    assert.equal(isClosingMarker("<!-- /ai-block -->"), true);
    assert.equal(isClosingMarker("  <!--/ai-block-->  "), true);
    assert.equal(isClosingMarker("text <!-- /ai-block -->"), false);
    assert.equal(isClosingMarker("<!-- /ai-block --> trailing"), false);
  });
});

describe("parseAiBlocks", () => {
  it("parses real vault note pattern with frontmatter and adjacent list items", () => {
    const doc = [
      "---",
      "type: project_log",
      "---",
      "",
      "## [[2026-12-26]]",
      "",
      '<!-- ai-block source="Orca Bot" author="Jason" mode="auto" date="2026-12-26" -->',
      "1. `v0.3.2` 已发布到测试环境。",
      "2. 发版回归通过。",
      "<!-- /ai-block -->",
      "",
      "## [[2026-12-24]]",
      "",
      "1. 人工撰写内容。",
    ].join("\n");

    const { blocks, diagnostics } = parseAiBlocks(doc);
    assert.equal(blocks.length, 1);
    assert.deepEqual(diagnostics, { unclosedLines: [], strayCloseLines: [] });

    const b = blocks[0];
    assert.equal(b.openLine, 6);
    assert.equal(b.closeLine, 9);
    assert.equal(b.contentStartLine, 7);
    assert.equal(b.contentEndLine, 8);
    assert.equal(b.firstContentLine, 7);
    assert.equal(b.lastContentLine, 8);
    assert.equal(b.depth, 0);
    assert.equal(b.source, "Orca Bot");
    assert.equal(b.author, "Jason");
    assert.equal(b.mode, "auto");
    assert.equal(b.date, "2026-12-26");
  });

  it("handles immediately adjacent blocks without blank lines", () => {
    const doc = [
      '<!-- ai-block source="Orca Bot" author="Jason" date="2026-12-26" -->',
      "Line A",
      "<!-- /ai-block -->",
      '<!-- ai-block source="AIHOT" date="2026-12-28" -->',
      "Line B",
      "<!-- /ai-block -->",
    ].join("\n");

    const { blocks, diagnostics } = parseAiBlocks(doc);
    assert.equal(blocks.length, 2);
    assert.deepEqual(diagnostics, { unclosedLines: [], strayCloseLines: [] });
    assert.equal(blocks[0].openLine, 0);
    assert.equal(blocks[0].closeLine, 2);
    assert.equal(blocks[1].openLine, 3);
    assert.equal(blocks[1].closeLine, 5);
  });

  it("handles multi-section blocks with internal blank lines", () => {
    const doc = [
      '<!-- ai-block source="AIHOT" mode="auto" date="2026-12-28" -->',
      "2026-12-28 日报摘要",
      "",
      "- **新闻 1**",
      "- **新闻 2**",
      "<!-- /ai-block -->",
    ].join("\n");

    const { blocks } = parseAiBlocks(doc);
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].firstContentLine, 1);
    assert.equal(blocks[0].lastContentLine, 4);
  });

  it("handles empty and whitespace-only blocks safely", () => {
    const doc = [
      '<!-- ai-block source="Codex" -->',
      "<!-- /ai-block -->",
      '<!-- ai-block source="Antigravity" -->',
      "   ",
      "<!-- /ai-block -->",
    ].join("\n");

    const { blocks } = parseAiBlocks(doc);
    assert.equal(blocks.length, 2);
    assert.equal(blocks[0].firstContentLine, -1);
    assert.equal(blocks[0].lastContentLine, -1);
    assert.equal(blocks[1].firstContentLine, -1);
    assert.equal(blocks[1].lastContentLine, -1);
  });

  it("handles nested blocks with LIFO matching and ordered output", () => {
    const doc = [
      '<!-- ai-block source="Outer" -->',
      "outer top",
      '<!-- ai-block source="Inner" author="Tina" -->',
      "inner body",
      "<!-- /ai-block -->",
      "outer bottom",
      "<!-- /ai-block -->",
    ].join("\n");

    const { blocks, diagnostics } = parseAiBlocks(doc);
    assert.deepEqual(diagnostics, { unclosedLines: [], strayCloseLines: [] });
    assert.equal(blocks.length, 2);
    assert.equal(blocks[0].source, "Outer");
    assert.equal(blocks[0].depth, 0);
    assert.equal(blocks[0].openLine, 0);
    assert.equal(blocks[0].closeLine, 6);

    assert.equal(blocks[1].source, "Inner");
    assert.equal(blocks[1].depth, 1);
    assert.equal(blocks[1].openLine, 2);
    assert.equal(blocks[1].closeLine, 4);
  });

  it("isolates unclosed markers so subsequent valid blocks still parse cleanly", () => {
    const doc = [
      '<!-- ai-block source="Unclosed" -->',
      "some human text",
      '<!-- ai-block source="Valid" -->',
      "valid body",
      "<!-- /ai-block -->",
      "<!-- /ai-block -->",
    ].join("\n");

    // Here two opens + two closes is actually nested; test true unclosed (2 opens, 1 close):
    const docUnclosed = [
      '<!-- ai-block source="Unclosed" -->',
      "some text",
      '<!-- ai-block source="Valid" -->',
      "valid body",
      "<!-- /ai-block -->",
    ].join("\n");

    const resNested = parseAiBlocks(doc);
    assert.equal(resNested.blocks.length, 2);

    const res = parseAiBlocks(docUnclosed);
    assert.equal(res.blocks.length, 1);
    assert.equal(res.blocks[0].source, "Valid");
    assert.deepEqual(res.diagnostics.unclosedLines, [0]);
    assert.deepEqual(res.diagnostics.strayCloseLines, []);
  });

  it("records stray closing markers without breaking surrounding blocks", () => {
    const doc = [
      "<!-- /ai-block -->",
      '<!-- ai-block source="Codex" -->',
      "hello",
      "<!-- /ai-block -->",
      "<!-- /ai-block -->",
    ].join("\n");

    const { blocks, diagnostics } = parseAiBlocks(doc);
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].source, "Codex");
    assert.deepEqual(diagnostics.strayCloseLines, [0, 4]);
    assert.deepEqual(diagnostics.unclosedLines, []);
  });

  it("ignores example markers inside backtick and tilde fenced code blocks", () => {
    const doc = [
      "```markdown",
      '<!-- ai-block source="Example" -->',
      "example text",
      "<!-- /ai-block -->",
      "```",
      "",
      "~~~~",
      '<!-- ai-block source="Tilde" -->',
      "tilde text",
      "<!-- /ai-block -->",
      "~~~~",
      "",
      '<!-- ai-block source="Real" -->',
      "```html",
      "<!-- /ai-block -->",
      "```",
      "Real body after code fence",
      "<!-- /ai-block -->",
    ].join("\n");

    const { blocks, diagnostics } = parseAiBlocks(doc);
    assert.deepEqual(diagnostics, { unclosedLines: [], strayCloseLines: [] });
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].source, "Real");
    assert.equal(blocks[0].openLine, 12);
    assert.equal(blocks[0].closeLine, 17);
  });

  it("normalizes CRLF line endings", () => {
    const doc =
      '<!-- ai-block source="AIHOT" -->\r\nLine 1\r\n<!-- /ai-block -->\r\n';
    const { blocks } = parseAiBlocks(doc);
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].openLine, 0);
    assert.equal(blocks[0].closeLine, 2);
  });
});

describe("Reading View section matching", () => {
  it("matches single list section even when Obsidian absorbs closing comment line", () => {
    const doc = [
      '<!-- ai-block source="Orca Bot" author="Jason" -->',
      "1. item 1",
      "2. item 2",
      "<!-- /ai-block -->",
    ].join("\n");
    const { blocks } = parseAiBlocks(doc);

    // Obsidian metadataCache / getSectionInfo reports lines 1..3 for the <ol> section.
    const matched = findBlockForSection(blocks, 1, 3);
    assert.ok(matched);
    assert.equal(matched.source, "Orca Bot");
    assert.equal(getSectionPosition(matched, 1, 3), "single");
  });

  it("assigns start, middle, end positions across multi-section blocks", () => {
    const doc = [
      '<!-- ai-block source="AIHOT" -->',
      "Summary paragraph",
      "",
      "> Quote section",
      "",
      "- Bullet 1",
      "- Bullet 2",
      "<!-- /ai-block -->",
    ].join("\n");
    const { blocks } = parseAiBlocks(doc);
    const block = blocks[0];

    assert.equal(findBlockForSection(blocks, 1, 1), block);
    assert.equal(getSectionPosition(block, 1, 1), "start");

    assert.equal(findBlockForSection(blocks, 3, 3), block);
    assert.equal(getSectionPosition(block, 3, 3), "middle");

    assert.equal(findBlockForSection(blocks, 5, 7), block);
    assert.equal(getSectionPosition(block, 5, 7), "end");
  });

  it("prefers innermost block for nested sections", () => {
    const doc = [
      '<!-- ai-block source="Outer" -->',
      "outer para",
      "",
      '<!-- ai-block source="Inner" -->',
      "inner para",
      "<!-- /ai-block -->",
      "<!-- /ai-block -->",
    ].join("\n");
    const { blocks } = parseAiBlocks(doc);

    const outerMatch = findBlockForSection(blocks, 1, 1);
    const innerMatch = findBlockForSection(blocks, 4, 4);
    assert.equal(outerMatch?.source, "Outer");
    assert.equal(innerMatch?.source, "Inner");
  });
});

describe("formatting and palette rules", () => {
  it("formats badges and tooltips cleanly", () => {
    assert.equal(
      formatBlockLabel({ source: "Orca Bot", author: "Jason", date: "2026-12-26" }),
      "Orca Bot · Jason"
    );
    assert.equal(
      formatBlockLabel(
        { source: "Orca Bot", author: "Jason", date: "2026-12-26" },
        true
      ),
      "Orca Bot · Jason · 2026-12-26"
    );
    assert.equal(formatBlockLabel({ source: "AIHOT" }), "AIHOT");
    assert.equal(
      formatBlockTooltip({
        source: "Orca Bot",
        author: "Jason",
        mode: "auto",
        date: "2026-12-26",
      }),
      "Source: Orca Bot · Author: Jason · Mode: auto · Date: 2026-12-26"
    );
  });

  it("produces stable palette indices within range and separates authors", () => {
    const idx1 = computePaletteIndex("Orca Bot", "Jason");
    const idx2 = computePaletteIndex("orca bot", "jason");
    assert.equal(idx1, idx2);
    assert.ok(idx1 >= 0 && idx1 < PALETTE_SIZE);
  });

  it("matches source · author rules before broader source rules", () => {
    const rules = [
      { match: "Orca Bot", color: "#111111", visible: true },
      { match: "orca bot · jason", color: "#222222", visible: true },
      { match: "AIHOT", color: "", visible: false },
    ];

    const jasonRule = findMatchingRule(
      { source: "Orca Bot", author: "Jason" },
      rules
    );
    assert.equal(jasonRule?.color, "#222222");

    const tinaRule = findMatchingRule(
      { source: "Orca Bot", author: "Tina" },
      rules
    );
    assert.equal(tinaRule?.color, "#111111");

    const aihotPresentation = resolveBlockPresentation(
      { source: "AIHOT" },
      { ...DEFAULT_SETTINGS, rules }
    );
    assert.equal(aihotPresentation.visible, false);
  });

  it("sanitizes custom colors to block CSS injection", () => {
    assert.equal(sanitizeCustomColor("#4a7396"), "#4a7396");
    assert.equal(sanitizeCustomColor("rgb(74, 115, 150)"), "rgb(74, 115, 150)");
    assert.equal(sanitizeCustomColor("var(--cairn-accent)"), "var(--cairn-accent)");
    assert.equal(sanitizeCustomColor("red; background: url(evil)"), null);
    assert.equal(sanitizeCustomColor(""), null);
  });
});

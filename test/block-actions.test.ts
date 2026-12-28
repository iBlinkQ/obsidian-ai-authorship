import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyTextEdits,
  computeClaimEdits,
  findBlockAtLine,
} from "../src/block-actions";
import { parseAiBlocks } from "../src/parser";

function claimDoc(doc: string, blockIndex = 0): string {
  const { blocks } = parseAiBlocks(doc);
  const block = blocks[blockIndex];
  assert.ok(block, "Expected block to exist");

  const lines = doc.split("\n");
  const lineStarts: number[] = [];
  let offset = 0;
  for (const line of lines) {
    lineStarts.push(offset);
    offset += line.length + 1;
  }

  const openFrom = lineStarts[block.openLine];
  const openTo = openFrom + lines[block.openLine].length;
  const closeFrom = lineStarts[block.closeLine];
  const closeTo = closeFrom + lines[block.closeLine].length;

  const edits = computeClaimEdits(doc.length, openFrom, openTo, closeFrom, closeTo);
  return applyTextEdits(doc, edits);
}

describe("computeClaimEdits", () => {
  it("removes only opening and closing markers in the middle of a note", () => {
    const doc = [
      "## 2026-12-28",
      "",
      '<!-- ai-block source="Orca Bot" author="Jason" -->',
      "1. First item",
      "2. Second item",
      "<!-- /ai-block -->",
      "",
      "Human paragraph below.",
    ].join("\n");

    assert.equal(
      claimDoc(doc),
      [
        "## 2026-12-28",
        "",
        "1. First item",
        "2. Second item",
        "",
        "Human paragraph below.",
      ].join("\n")
    );
  });

  it("removes markers cleanly when the closing tag is at EOF", () => {
    const doc = [
      "Heading",
      '<!-- ai-block source="Claude" -->',
      "AI line",
      "<!-- /ai-block -->",
    ].join("\n");

    assert.equal(claimDoc(doc), ["Heading", "AI line"].join("\n"));
  });

  it("removes markers cleanly when block spans the entire file", () => {
    const doc = [
      '<!-- ai-block source="Claude" -->',
      "Only line",
      "<!-- /ai-block -->",
    ].join("\n");

    assert.equal(claimDoc(doc), "Only line");
  });

  it("removes empty blocks cleanly at BOF, middle, and EOF", () => {
    const mid = [
      "Before",
      '<!-- ai-block source="Claude" -->',
      "<!-- /ai-block -->",
      "After",
    ].join("\n");
    assert.equal(claimDoc(mid), ["Before", "After"].join("\n"));

    const eof = [
      "Before",
      '<!-- ai-block source="Claude" -->',
      "<!-- /ai-block -->",
    ].join("\n");
    assert.equal(claimDoc(eof), "Before");

    const only = [
      '<!-- ai-block source="Claude" -->',
      "<!-- /ai-block -->",
    ].join("\n");
    assert.equal(claimDoc(only), "");
  });

  it("removes only the targeted block when adjacent blocks exist", () => {
    const doc = [
      '<!-- ai-block source="A" -->',
      "Line A",
      "<!-- /ai-block -->",
      '<!-- ai-block source="B" -->',
      "Line B",
      "<!-- /ai-block -->",
    ].join("\n");

    assert.equal(
      claimDoc(doc, 0),
      [
        "Line A",
        '<!-- ai-block source="B" -->',
        "Line B",
        "<!-- /ai-block -->",
      ].join("\n")
    );
  });
});

describe("findBlockAtLine", () => {
  const doc = [
    "Human intro",
    '<!-- ai-block source="First" -->',
    "Body 1",
    '<!-- ai-block source="Nested" -->',
    "Inner body",
    "<!-- /ai-block -->",
    "<!-- /ai-block -->",
    "Middle human",
    '<!-- ai-block source="Second" -->',
    "Body 2",
    "<!-- /ai-block -->",
  ].join("\n");

  const { blocks } = parseAiBlocks(doc);

  it("finds the innermost block containing the cursor line", () => {
    assert.equal(findBlockAtLine(blocks, 0), null);
    assert.equal(findBlockAtLine(blocks, 2)?.source, "First");
    assert.equal(findBlockAtLine(blocks, 4)?.source, "Nested");
    assert.equal(findBlockAtLine(blocks, 7), null);
    assert.equal(findBlockAtLine(blocks, 10)?.source, "Second");
  });
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkContent, checkMessage, checkPr, findProblems } from '../text-style.js';

const prose = (line) => findProblems(line, { prose: true }).length;
const code = (line) => findProblems(line, { prose: false }).length;
const count = (text, ext) => checkContent(text, ext).length;
// Built at run time so this file's own comment check does not read it as a comment.
const SLASHES = '/'.repeat(2);

test('flags dashes and emoji everywhere', () => {
  assert.equal(code('const a = "x \u2014 y";'), 1);
  assert.equal(code('pages 1\u20135'), 1);
  assert.equal(code('done \u2705'), 1);
  assert.equal(code('love \u2764\uFE0F'), 1);
});

test('flags spaced hyphens only in prose', () => {
  assert.equal(prose('Fast - and cheap'), 1);
  assert.equal(prose('Fast -- and cheap'), 1);
  assert.equal(code('const d = a - b;'), 0);
});

test('allows list markers, code spans, flags and compound words', () => {
  assert.equal(prose('- a list item'), 0);
  assert.equal(prose('  * nested item'), 0);
  assert.equal(prose('> - quoted item'), 0);
  assert.equal(prose(' * @param {string} name The name.'), 0);
  assert.equal(prose('Run `a - b` here'), 0);
  assert.equal(prose('Use --force-with-lease on a well-known branch'), 0);
  assert.equal(prose('Copyright (c) 2026, \u00A9 and \u2122 are fine'), 0);
});

test('flags a hyphen before a JSDoc param description', () => {
  assert.equal(prose(' * @param {string} name - The name.'), 1);
});

test('checks Markdown prose but not code fences', () => {
  assert.equal(count('Fast - cheap\n', '.md'), 1);
  assert.equal(count('```sh\nls - x\n```\n', '.md'), 0);
});

test('checks comments in C-like languages, not code or URLs', () => {
  assert.equal(count('int d = a - b; // fine\n', '.java'), 0);
  assert.equal(count('// Fast - cheap\nint x;\n', '.java'), 1);
  assert.equal(count('/**\n * Loads it - fast.\n */\n', '.java'), 1);
  assert.equal(count('/// Doc - comment\nfn x() {}\n', '.rs'), 1);
  assert.equal(count('/// - a list item\n//! - another\n', '.rs'), 0);
  assert.equal(count('/// <summary>Adds - numbers.</summary>\n', '.cs'), 1);
  assert.equal(count(`var u = "https://a.com/x"; ${SLASHES} see - docs\n`, '.cs'), 1);
  assert.equal(count('var u = "https://a.com/x - y";\n', '.cs'), 0);
});

test('checks hash, markup and docstring comments', () => {
  assert.equal(count('x = a - b  # value - unit\n', '.py'), 1);
  assert.equal(count('def f():\n    """Return x - y."""\n', '.py'), 1);
  assert.equal(count('# Build - then test\nrun: npm - x\n', '.yml'), 1);
  assert.equal(count('echo "$#" - 1\n', '.sh'), 0);
  assert.equal(count('<!-- Header - top -->\n<p>a - b</p>\n', '.html'), 1);
  assert.equal(count('mod_version=1.0.0 # x - y\n', '.properties'), 1);
});

test('checks commit messages and requires ! for breaking changes', () => {
  assert.equal(checkMessage('feat: add x\n').length, 0);
  assert.equal(checkMessage('feat: add x - fast\n').length, 1);
  assert.equal(checkMessage('feat: drop v1\n\nBREAKING CHANGE: gone\n').length, 1);
  assert.equal(checkMessage('feat!: drop v1\n\nBREAKING CHANGE: gone\n').length, 0);
  assert.equal(checkMessage('fix: y\n# Please enter - a message\n').length, 0);
});

test('limits PR descriptions, not counting trailers', () => {
  const body = (n) => Array.from({ length: n }, (_, i) => `Line ${i + 1}.`).join('\n');
  const trailers =
    '\nGenerated with [Claude Code](https://claude.com/claude-code)\n\nCo-authored-by: A <a@b.c>';
  assert.equal(checkPr(`fix: x\n\n${body(10)}${trailers}\n`).length, 0);
  assert.equal(checkPr(`fix: x\n\n${body(11)}\n`).length, 1);
});

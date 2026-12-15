/**
 * Text style rules shared by `scripts/check-text.mjs` and the ESLint plugin.
 *
 * Banned everywhere: en dash, em dash, emoji.
 * Banned in prose: a spaced hyphen or double hyphen used to join clauses, as in `word - word`
 * or `word -- word`. Prose means Markdown and text files outside code fences, commit messages,
 * and comments or doc comments in source files of the languages listed in {@link COMMENT_SYNTAX}.
 * @module tools/text-style
 */

/** En dash (U+2013) or em dash (U+2014). */
export const DASH = /[\u2013\u2014]/u;

/** Emoji shown as pictures by default, or text symbols forced to emoji style with U+FE0F. */
export const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u;

/** A hyphen or double hyphen with spaces on both sides, between two words. */
export const SPACED_HYPHEN = /\S\s(?:-|--)\s\S/u;

/** File extensions whose whole text is prose. */
export const PROSE_EXTENSIONS = new Set(['.md', '.mdx', '.txt']);

const SLASH = { line: ['//'], block: [['/*', '*/']] };
const HASH = { line: ['#'], block: [] };
const MARKUP = { line: [], block: [['<!--', '-->']] };

/**
 * Comment syntax per file extension. `line` markers must start the line or follow whitespace,
 * so `https://` and `$#` are not comments. `block` pairs may span lines.
 * @type {Record<string, { line: string[], block: [string, string][] }>}
 */
export const COMMENT_SYNTAX = {
  ...Object.fromEntries(
    [
      'js',
      'mjs',
      'cjs',
      'jsx',
      'ts',
      'tsx',
      'mts',
      'cts',
      'java',
      'kt',
      'kts',
      'groovy',
      'gradle',
      'scala',
      'rs',
      'cs',
      'fs',
      'c',
      'h',
      'cc',
      'cpp',
      'hpp',
      'cxx',
      'm',
      'go',
      'swift',
      'dart',
      'zig',
      'glsl',
      'vert',
      'frag',
      'hlsl',
      'wgsl',
      'shader',
      'scss',
      'less',
    ].map((ext) => [`.${ext}`, SLASH]),
  ),
  ...Object.fromEntries(
    ['sh', 'bash', 'zsh', 'rb', 'toml', 'yml', 'yaml', 'gd', 'r', 'properties', 'cmake'].map(
      (ext) => [`.${ext}`, HASH],
    ),
  ),
  ...Object.fromEntries(
    ['html', 'htm', 'xml', 'svg', 'xaml', 'csproj', 'fsproj', 'props', 'targets', 'vue'].map(
      (ext) => [`.${ext}`, MARKUP],
    ),
  ),
  '.css': { line: [], block: [['/*', '*/']] },
  '.py': {
    line: ['#'],
    block: [
      ['"""', '"""'],
      ["'''", "'''"],
    ],
  },
  '.ps1': { line: ['#'], block: [['<#', '#>']] },
  '.lua': { line: ['--'], block: [['--[[', ']]']] },
  '.sql': { line: ['--'], block: [['/*', '*/']] },
};

/**
 * Removes inline code spans and a leading list or comment marker, so `a - b` in code and
 * list items are not treated as prose separators.
 * @param {string} line One line of prose.
 * @returns {string} The line with code spans and leading markers removed.
 */
export function stripProseNoise(line) {
  return line
    .replace(/`[^`]*`/gu, '``')
    .replace(/^\s*(?:>\s*)*\*?\s*(?:[-*+]\s+|\d+[.)]\s+)?/u, '');
}

/**
 * Finds style problems in one line.
 * @param {string} line The line to check.
 * @param {{ prose: boolean, symbols?: boolean }} options `prose` checks spaced hyphens;
 *   `symbols` (default true) checks dashes and emoji.
 * @returns {{ index: number, message: string }[]} Problems with their character offset in `line`.
 */
export function findProblems(line, { prose, symbols = true }) {
  const problems = [];
  if (symbols) {
    const dash = DASH.exec(line);
    if (dash) {
      problems.push({
        index: dash.index,
        message: 'En or em dash. Use a period, comma, colon or parentheses.',
      });
    }
    const emoji = EMOJI.exec(line);
    if (emoji) problems.push({ index: emoji.index, message: 'Emoji. Use plain words.' });
  }
  if (prose) {
    const hyphen = SPACED_HYPHEN.exec(stripProseNoise(line));
    if (hyphen) {
      // Stripping shifts offsets, so locate the match in the original line.
      const near = line.indexOf(hyphen[0].slice(1, -1));
      problems.push({
        index: near >= 0 ? near : 0,
        message: 'Hyphen used as a sentence separator. Use a period, comma, colon or parentheses.',
      });
    }
  }
  return problems;
}

/**
 * Returns true when `index` starts a token: at the line start or after whitespace.
 * @param {string} line Source line.
 * @param {number} index Position of a comment marker.
 * @returns {boolean} Whether the marker can open a comment.
 */
function atTokenStart(line, index) {
  return index === 0 || /\s/u.test(line[index - 1]);
}

/**
 * Splits source text into the comment text of each line.
 * @param {string[]} lines Source lines.
 * @param {{ line: string[], block: [string, string][] }} syntax Comment markers of the language.
 * @returns {{ line: number, start: number, text: string }[][]} Comment pieces per line, with the
 *   column where each piece starts.
 */
export function commentPieces(lines, syntax) {
  let closing = null;
  return lines.map((line) => {
    const pieces = [];
    let pos = 0;
    while (pos <= line.length) {
      if (closing) {
        const end = line.indexOf(closing, pos);
        pieces.push({ start: pos, text: end < 0 ? line.slice(pos) : line.slice(pos, end) });
        if (end < 0) break;
        pos = end + closing.length;
        closing = null;
        continue;
      }
      // Find the earliest comment opener at or after pos.
      let best = null;
      for (const marker of syntax.line) {
        let i = line.indexOf(marker, pos);
        while (i >= 0 && !atTokenStart(line, i)) i = line.indexOf(marker, i + 1);
        if (i >= 0 && (!best || i < best.index)) best = { index: i, marker, kind: 'line' };
      }
      for (const [open, close] of syntax.block) {
        let i = line.indexOf(open, pos);
        while (i >= 0 && open.startsWith('/') && !atTokenStart(line, i)) {
          i = line.indexOf(open, i + 1);
        }
        if (i >= 0 && (!best || i < best.index))
          best = { index: i, marker: open, close, kind: 'block' };
      }
      if (!best) break;
      if (best.kind === 'line') {
        // Skip repeated markers such as `///`, `//!` and `##`.
        let start = best.index + best.marker.length;
        while (start < line.length && /[/!#]/u.test(line[start])) start++;
        pieces.push({ start, text: line.slice(start) });
        break;
      }
      pos = best.index + best.marker.length;
      closing = best.close;
    }
    return pieces;
  });
}

/**
 * Checks the full text of a file.
 * @param {string} text File contents.
 * @param {string} extension Lowercase extension with the dot, such as `.rs`.
 * @returns {{ line: number, column: number, message: string }[]} Problems, 1-based positions.
 */
export function checkContent(text, extension) {
  const lines = text.split(/\r?\n/u);
  const problems = [];
  const add = (lineIndex, column, message) =>
    problems.push({ line: lineIndex + 1, column: column + 1, message });

  if (PROSE_EXTENSIONS.has(extension)) {
    let inFence = false;
    lines.forEach((line, i) => {
      if (/^\s*(?:```|~~~)/u.test(line)) inFence = !inFence;
      for (const p of findProblems(line, { prose: !inFence })) add(i, p.index, p.message);
    });
    return problems;
  }

  lines.forEach((line, i) => {
    for (const p of findProblems(line, { prose: false })) add(i, p.index, p.message);
  });
  const syntax = COMMENT_SYNTAX[extension];
  if (syntax) {
    commentPieces(lines, syntax).forEach((pieces, i) => {
      for (const piece of pieces) {
        for (const p of findProblems(piece.text, { prose: true, symbols: false })) {
          add(i, piece.start + p.index, p.message);
        }
      }
    });
  }
  return problems.sort((a, b) => a.line - b.line || a.column - b.column);
}

const BREAKING_FOOTER = /^BREAKING[ -]CHANGE:/mu;
const BANG_HEADER = /^\w+(?:\([^)]*\))?!:/u;

/**
 * Checks a commit message or PR title and body: prose rules on every line, and `!` in the
 * header whenever a `BREAKING CHANGE:` footer is present.
 * @param {string} raw Message text, possibly with Git comment lines.
 * @returns {{ line: number, column: number, message: string }[]} Problems, 1-based positions.
 */
export function checkMessage(raw) {
  // Drop Git's comment lines and everything below the scissors line of `commit --verbose`.
  const message = raw
    .split(/^# -+ >8 -+$/mu)[0]
    .split(/\r?\n/u)
    .map((line) => (line.startsWith('#') ? '' : line))
    .join('\n');
  const problems = checkContent(message, '.txt');
  const header = message.trimStart().split('\n')[0] ?? '';
  if (BREAKING_FOOTER.test(message) && !BANG_HEADER.test(header)) {
    problems.push({
      line: 1,
      column: 1,
      message: 'BREAKING CHANGE footer needs a `!` in the header, as in `feat(api)!: ...`.',
    });
  }
  return problems;
}

/** Most lines a PR description may have, not counting trailers. It becomes the commit body. */
export const PR_BODY_MAX_LINES = 10;
const TRAILER = /^(?:Co-authored-by:|Signed-off-by:|Generated with |-{3,}$)/iu;

/**
 * Checks a PR title and description as one message: the commit message rules, plus a length
 * limit on the description, since GitHub copies it into the squash commit on main.
 * @param {string} raw Title on the first line, then a blank line, then the description.
 * @returns {{ line: number, column: number, message: string }[]} Problems, 1-based positions.
 */
export function checkPr(raw) {
  const problems = checkMessage(raw);
  const body = raw.split(/\r?\n/u).slice(1);
  const lines = body.filter((line) => line.trim() && !TRAILER.test(line.trim())).length;
  if (lines > PR_BODY_MAX_LINES) {
    problems.push({
      line: 2,
      column: 1,
      message: `PR description has ${lines} lines; keep it to ${PR_BODY_MAX_LINES} (Closes, Why, Verify) and put details in a PR comment.`,
    });
  }
  return problems;
}

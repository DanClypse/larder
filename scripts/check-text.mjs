#!/usr/bin/env node
/**
 * Checks files or a commit message for banned dashes and emoji (rules in `tools/text-style.js`).
 *
 * Usage:
 *   node scripts/check-text.mjs <file...>        check the given files (used by lint-staged)
 *   node scripts/check-text.mjs --all            check every file tracked by Git
 *   node scripts/check-text.mjs --message <file> check a commit message
 *   node scripts/check-text.mjs --pr <file>      check a PR title and description (with length)
 * Exits with 1 when a problem is found.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { checkContent, checkMessage, checkPr } from '../tools/text-style.js';

// Generated files that the project does not write by hand.
const SKIPPED_NAMES = new Set([
  'CHANGELOG.md',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'Cargo.lock',
  'packages.lock.json',
  'poetry.lock',
  'uv.lock',
]);

/** @typedef {{ file: string, line: number, column: number, message: string }} Problem */

/**
 * Checks one file on disk. Binary and generated files are skipped.
 * @param {string} file Path to the file.
 * @returns {Problem[]} Problems found.
 */
function checkFile(file) {
  if (SKIPPED_NAMES.has(path.basename(file))) return [];
  let buffer;
  try {
    buffer = readFileSync(file);
  } catch {
    return []; // Deleted or unreadable files have nothing to check.
  }
  if (buffer.subarray(0, 8000).includes(0)) return []; // Binary file.
  const extension = path.extname(file).toLowerCase();
  return checkContent(buffer.toString('utf8'), extension).map((p) => ({ file, ...p }));
}

const args = process.argv.slice(2);
let problems;
if (args[0] === '--message' || args[0] === '--pr') {
  const check = args[0] === '--pr' ? checkPr : checkMessage;
  problems = check(readFileSync(args[1], 'utf8')).map((p) => ({ file: args[1], ...p }));
} else if (args[0] === '--all') {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
  problems = files.flatMap(checkFile);
} else {
  problems = args.flatMap(checkFile);
}

for (const p of problems) {
  const name = path.relative(process.cwd(), p.file) || p.file;
  console.error(`${name}:${p.line}:${p.column} ${p.message}`);
}
process.exit(problems.length ? 1 : 0);

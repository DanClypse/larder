#!/usr/bin/env node
/**
 * Claude Code hook that makes the agent read key instructions in full before acting on them.
 *
 * `.claude/required-reading.json` lists rules: before an action matches `before`, every file in
 * `read` must have been read whole in this session, and not changed since. Modes:
 * - `record` (PostToolUse on Read): remembers each file read without offset or limit.
 * - `check` (PreToolUse on Write, Edit and Bash): exit 2 with the files still to read.
 * - `reset` (SessionStart on startup, clear and compact): forgets all reads, since the context
 *   no longer holds them.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { splitCommands, tokenize } from './guard-git.mjs';

const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);

/**
 * Converts a glob with `**`, `*` and `?` into a regular expression for relative paths.
 * @param {string} glob Pattern such as `docs/*.md` or `**\/*.java`.
 * @returns {RegExp} Anchored expression.
 */
export function globToRegExp(glob) {
  let source = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      // `**/` matches zero or more folders; a trailing `**` matches anything.
      source += glob[i + 2] === '/' ? '(?:.*/)?' : '.*';
      i += glob[i + 2] === '/' ? 2 : 1;
    } else if (c === '*') source += '[^/]*';
    else if (c === '?') source += '[^/]';
    else source += c.replace(/[.+^${}()|[\]\\]/gu, '\\$&');
  }
  return new RegExp(`^${source}$`, 'u');
}

/**
 * Tests whether a tool call matches one `before` entry.
 * Entries are `Write:<glob>` (any file-changing tool on a matching path) or
 * `Bash:<command prefix>` (any simple command in the Bash line that starts with the prefix).
 * @param {string} entry Entry from the config.
 * @param {{ tool: string, file?: string, command?: string }} call Normalized tool call.
 * @returns {boolean} Whether the call matches.
 */
export function matches(entry, call) {
  const colon = entry.indexOf(':');
  const kind = entry.slice(0, colon);
  const pattern = entry.slice(colon + 1);
  if (kind === 'Write')
    return WRITE_TOOLS.has(call.tool) && !!call.file && globToRegExp(pattern).test(call.file);
  if (kind === 'Bash' && call.tool === 'Bash' && call.command) {
    const prefix = pattern.split(/\s+/u);
    return splitCommands(tokenize(call.command)).some((words) =>
      prefix.every((word, i) => words[i] === word),
    );
  }
  return false;
}

/**
 * Lists the files that must still be read before a tool call.
 * @param {{ rules: { before: string[], read: string[] }[] }} config Parsed config.
 * @param {{ tool: string, file?: string, command?: string }} call Normalized tool call.
 * @param {Record<string, number>} reads Files read in full this session, with their mtime then.
 * @param {string} projectDir Project root.
 * @returns {string[]} Relative paths still to read, without duplicates.
 */
export function missingReads(config, call, reads, projectDir) {
  const missing = new Set();
  for (const rule of config.rules ?? []) {
    if (!rule.before.some((entry) => matches(entry, call))) continue;
    for (const file of rule.read) {
      const absolute = path.join(projectDir, file);
      if (!existsSync(absolute)) continue; // Files that do not exist yet need no reading.
      const readAt = reads[file];
      if (readAt === undefined || statSync(absolute).mtimeMs > readAt) missing.add(file);
    }
  }
  return [...missing];
}

/**
 * Returns the state file that remembers reads for one session.
 * @param {string} sessionId Session id from the hook input.
 * @returns {string} Absolute path.
 */
function stateFile(sessionId) {
  const dir = path.join(tmpdir(), 'claude-required-reading');
  mkdirSync(dir, { recursive: true });
  return path.join(dir, `${String(sessionId).replace(/[^\w-]/gu, '_')}.json`);
}

/**
 * Converts a path from a tool call into a project-relative path with forward slashes.
 * @param {string} projectDir Project root.
 * @param {string} cwd Working directory of the call.
 * @param {string} file Path as given to the tool.
 * @returns {string} Relative path, or the absolute path when outside the project.
 */
function relativeTo(projectDir, cwd, file) {
  const rel = path.relative(projectDir, path.resolve(cwd, file));
  return rel.startsWith('..') ? path.resolve(cwd, file) : rel.split(path.sep).join('/');
}

// Run as a hook only when executed directly, not when imported by tests.
if (process.argv[1]?.endsWith('required-reading.mjs')) {
  const mode = process.argv[2];
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    process.exit(0);
  }
  const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const cwd = input.cwd || projectDir;
  const state = stateFile(input.session_id ?? 'unknown');
  const reads = existsSync(state) ? JSON.parse(readFileSync(state, 'utf8')) : {};
  const tool = input.tool_input ?? {};

  if (mode === 'reset') {
    rmSync(state, { force: true });
  } else if (mode === 'record' && input.tool_name === 'Read') {
    const file = tool.file_path ?? tool.path;
    // Only a read of the whole file counts.
    const whole = !tool.limit && (!tool.offset || tool.offset <= 1) && !tool.pages;
    if (file && whole) {
      reads[relativeTo(projectDir, cwd, file)] = Date.now();
      writeFileSync(state, JSON.stringify(reads));
    }
  } else if (mode === 'check') {
    const configPath = path.join(projectDir, '.claude', 'required-reading.json');
    if (existsSync(configPath)) {
      const config = JSON.parse(readFileSync(configPath, 'utf8'));
      const file = tool.file_path ? relativeTo(projectDir, cwd, tool.file_path) : undefined;
      const call = { tool: input.tool_name, file, command: tool.command };
      const missing = missingReads(config, call, reads, projectDir);
      if (missing.length) {
        process.stderr.write(
          `Blocked by .claude/hooks/required-reading.mjs. Before this action, read each of these ` +
            `files in full with the Read tool (no offset or limit), apply what they say, then retry:\n` +
            missing.map((m) => `- ${m}`).join('\n') +
            '\n',
        );
        process.exit(2);
      }
    }
  }
  process.exit(0);
}

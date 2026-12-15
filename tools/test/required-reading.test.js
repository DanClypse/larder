import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { globToRegExp, matches, missingReads } from '../../.claude/hooks/required-reading.mjs';

const hook = fileURLToPath(new URL('../../.claude/hooks/required-reading.mjs', import.meta.url));

test('globs match project paths', () => {
  assert.ok(globToRegExp('docs/SPEC.md').test('docs/SPEC.md'));
  assert.ok(globToRegExp('**/*.java').test('src/main/java/A.java'));
  assert.ok(globToRegExp('**/*.java').test('A.java'));
  assert.ok(globToRegExp('docs/flows/**').test('docs/flows/login.md'));
  assert.ok(!globToRegExp('docs/*.md').test('docs/flows/login.md'));
});

test('entries match file writes and command prefixes', () => {
  assert.ok(matches('Write:docs/SPEC.md', { tool: 'Edit', file: 'docs/SPEC.md' }));
  assert.ok(!matches('Write:docs/SPEC.md', { tool: 'Read', file: 'docs/SPEC.md' }));
  assert.ok(
    matches('Bash:gh issue create', { tool: 'Bash', command: 'cd x && gh issue create -t a' }),
  );
  assert.ok(!matches('Bash:gh issue create', { tool: 'Bash', command: 'gh issue list' }));
  assert.ok(!matches('Bash:git commit', { tool: 'Bash', command: 'echo "git commit"' }));
});

test('the hook blocks until every required file was read in full, and again after a change', () => {
  const project = mkdtempSync(path.join(tmpdir(), 'reading-'));
  mkdirSync(path.join(project, '.claude'));
  writeFileSync(path.join(project, 'GUIDE.md'), 'Rules.\n');
  const config = { rules: [{ before: ['Write:docs/SPEC.md'], read: ['GUIDE.md', 'MISSING.md'] }] };
  writeFileSync(path.join(project, '.claude/required-reading.json'), JSON.stringify(config));
  const session = `test-${process.pid}-${Date.now()}`;
  const run = (mode, payload) => {
    try {
      execFileSync('node', [hook, mode], {
        input: JSON.stringify({ session_id: session, cwd: project, ...payload }),
        env: { ...process.env, CLAUDE_PROJECT_DIR: project },
        stdio: ['pipe', 'ignore', 'pipe'],
      });
      return 0;
    } catch (error) {
      return error.status;
    }
  };
  const write = {
    tool_name: 'Write',
    tool_input: { file_path: path.join(project, 'docs/SPEC.md') },
  };
  const readGuide = (extra = {}) =>
    run('record', {
      tool_name: 'Read',
      tool_input: { file_path: path.join(project, 'GUIDE.md'), ...extra },
    });

  run('reset', {});
  assert.equal(run('check', write), 2, 'blocked before reading');
  readGuide({ offset: 10, limit: 5 });
  assert.equal(run('check', write), 2, 'a partial read does not count');
  readGuide();
  assert.equal(run('check', write), 0, 'allowed after a full read; missing files are skipped');

  // A later change to the guide requires reading it again.
  const later = new Date(Date.now() + 5000);
  writeFileSync(path.join(project, 'GUIDE.md'), 'Rules, changed.\n');
  utimesSync(path.join(project, 'GUIDE.md'), later, later);
  assert.equal(run('check', write), 2, 'blocked after the file changed');
});

test('reads recorded in one session do not count in another', () => {
  const project = mkdtempSync(path.join(tmpdir(), 'reading-'));
  writeFileSync(path.join(project, 'GUIDE.md'), 'x\n');
  const config = { rules: [{ before: ['Bash:git commit'], read: ['GUIDE.md'] }] };
  assert.deepEqual(
    missingReads(config, { tool: 'Bash', command: 'git commit -m x' }, {}, project),
    ['GUIDE.md'],
  );
  const reads = { 'GUIDE.md': Date.now() + 1000 };
  assert.deepEqual(
    missingReads(config, { tool: 'Bash', command: 'git commit -m x' }, reads, project),
    [],
  );
});

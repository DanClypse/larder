import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { check } from '../../.claude/hooks/guard-git.mjs';

// Throwaway repository with one commit on main, and a bare remote that already has main.
const repo = mkdtempSync(path.join(tmpdir(), 'guard-'));
const remote = mkdtempSync(path.join(tmpdir(), 'guard-remote-'));
const git = (...args) => execFileSync('git', args, { cwd: repo, stdio: 'ignore' });
git('init', '-q', '-b', 'main');
git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'init');
execFileSync('git', ['init', '-q', '--bare', remote]);
git('remote', 'add', 'origin', remote);
git('push', '-q', 'origin', 'main');

const blocked = (cmd) => assert.ok(check(cmd, repo), `expected block: ${cmd}`);
const allowed = (cmd) => assert.equal(check(cmd, repo), null, `expected allow: ${cmd}`);

test('blocks commits and pushes on main', () => {
  blocked('git commit -m "feat: x"');
  blocked('git add . && git commit -am "fix: y"');
  blocked('git push');
  blocked('git push origin HEAD');
  blocked('git push origin main');
  blocked('git push -u origin feat/x:main');
  blocked('git push origin refs/heads/main');
  // The remote has main, so creating master there is not a first push.
  blocked(`git -C '${repo}' push origin master`);
});

test('allows work on a feature branch created in the same command', () => {
  allowed('git switch -c feat/12-login && git commit -m "feat(auth): add login"');
  allowed('git checkout -b fix/3-crash; git push -u origin fix/3-crash');
  allowed('git switch -c docs/x && git push');
});

test('ignores branch names inside commit messages', () => {
  allowed('git switch -c fix/9-menu && git commit -m "fix: main menu; push to main later"');
});

test('blocks force pushes, skipped hooks and tag rewrites', () => {
  blocked('git push --force origin feat/x');
  blocked('git push -f origin feat/x');
  blocked('git push origin +feat/x');
  blocked('git switch -c feat/x && git commit --no-verify -m "feat: x"');
  blocked('git push --no-verify origin feat/x');
  blocked('git push origin --delete v1.2.0');
  blocked('git push origin :refs/tags/v1.2.0');
  blocked('git tag -f v1.2.0');
  blocked('git push --all');
});

test('allows safe commands', () => {
  allowed('git push --force-with-lease origin feat/x');
  allowed('git status && git log --oneline --graph');
  allowed('git fetch origin && git rebase origin/main');
  allowed('git switch main && git pull');
  allowed('npm test');
  allowed('echo "git push origin main"');
});

test('allows the first push that creates main on an empty remote', () => {
  const empty = mkdtempSync(path.join(tmpdir(), 'guard-empty-'));
  execFileSync('git', ['init', '-q', '--bare', empty]);
  assert.equal(check(`git push -u '${empty}' main`, repo), null);
  blocked('git push -u origin main');
});

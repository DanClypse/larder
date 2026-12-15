// The kit contract: what every project made from the kit must keep, whatever its stack.
// Adapting the kit may change anything else. If one of these fails, the adaptation broke a
// guardrail; restore it instead of editing this test. Changing the contract itself is a
// `fix(kit)` or `feat(kit)!` PR that updates CLAUDE.md, CONTRIBUTING.md and this file together.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const exists = (file) => existsSync(new URL(file, root));
const pkg = JSON.parse(read('package.json'));

test('instructions for agents and humans exist and point at each other', () => {
  assert.ok(exists('CLAUDE.md'), 'CLAUDE.md is missing');
  assert.ok(exists('CONTRIBUTING.md'), 'CONTRIBUTING.md is missing');
  assert.match(read('CLAUDE.md'), /CONTRIBUTING\.md/u, 'CLAUDE.md must reference CONTRIBUTING.md');
});

test('npm run check runs the kit checks before the project checks', () => {
  const s = pkg.scripts ?? {};
  assert.match(s.check ?? '', /check:kit/u, 'scripts.check must run check:kit');
  assert.match(s.check ?? '', /check:project/u, 'scripts.check must run check:project');
  for (const part of ['lint', 'format:check', 'check:text', 'test:kit']) {
    assert.ok((s['check:kit'] ?? '').includes(part), `scripts.check:kit must run ${part}`);
  }
  assert.match(s['test:kit'] ?? '', /tools\/test/u, 'scripts.test:kit must run tools/test');
  assert.ok(s['check:project'], 'scripts.check:project must exist (the stack checks)');
});

test('every staged file goes through the text check', () => {
  const all = pkg['lint-staged']?.['*'];
  const steps = Array.isArray(all) ? all : [all];
  assert.ok(
    steps.some((step) => String(step).includes('scripts/check-text.mjs')),
    'lint-staged "*" must run node scripts/check-text.mjs',
  );
});

test('Git hooks guard main, commit messages and staged files', () => {
  const preCommit = read('.husky/pre-commit');
  assert.match(preCommit, /lint-staged/u);
  assert.match(preCommit, /main/u);
  const commitMsg = read('.husky/commit-msg');
  assert.match(commitMsg, /commitlint/u);
  assert.match(commitMsg, /check-text\.mjs --message/u);
  assert.match(read('.husky/pre-push'), /refs\/heads\/main/u);
});

test('CI job names match the checks the GitHub ruleset requires', () => {
  const ci = read('.github/workflows/ci.yml');
  assert.match(ci, /^ {2}check:\s*$/mu, 'ci.yml needs a job named check');
  assert.match(ci, /^ {2}pr-meta:\s*$/mu, 'ci.yml needs a job named pr-meta');
  assert.match(ci, /npm run check\b/u, 'the check job must run npm run check');
  assert.match(ci, /commitlint/u, 'pr-meta must run commitlint on the PR title');
  assert.match(ci, /^ {2}kit-windows:\s*$/mu, 'ci.yml needs the kit-windows job');
  assert.match(ci, /check-text\.mjs --pr/u, 'pr-meta must check the PR description with --pr');
  assert.match(read('scripts/setup-github.sh'), /required-checks\.txt/u);

  // Every required check is a job in ci.yml, and the kit's three are always required.
  const required = read('.github/required-checks.txt')
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  for (const name of ['check', 'pr-meta', 'kit-windows']) {
    assert.ok(required.includes(name), `.github/required-checks.txt must list ${name}`);
  }
  for (const name of required) {
    const job = name.replace(/ \(.*\)$/u, '');
    assert.match(
      ci,
      new RegExp(`^ {2}${job}:\\s*$`, 'mu'),
      `required check ${name} has no job in ci.yml`,
    );
  }
});

test('the Claude Code guard hook is registered', () => {
  const settings = JSON.parse(read('.claude/settings.json'));
  const commands = (settings.hooks?.PreToolUse ?? []).flatMap((entry) =>
    (entry.hooks ?? []).map((hook) => hook.command ?? ''),
  );
  assert.ok(
    commands.some((command) => command.includes('guard-git.mjs')),
    '.claude/settings.json must run .claude/hooks/guard-git.mjs before Bash commands',
  );
  assert.ok(exists('.claude/hooks/guard-git.mjs'));
});

test('the version has one source of truth', () => {
  const config = JSON.parse(read('release-please-config.json'));
  const manifest = JSON.parse(read('.release-please-manifest.json'));
  const types = Object.values(config.packages ?? {}).map((p) => p['release-type']);
  assert.ok(
    types.length && types.every(Boolean),
    'every release-please package needs a release-type',
  );
  if (types.includes('node')) {
    assert.equal(pkg.version, manifest['.'], 'package.json version must match the manifest');
  } else {
    assert.equal(
      pkg.version,
      undefined,
      'package.json must not have a version when release-please writes it elsewhere',
    );
  }
});

test('secrets and machine-specific instructions stay out of Git', () => {
  const ignore = read('.gitignore');
  assert.match(ignore, /^CLAUDE\.local\.md$/mu);
  assert.match(ignore, /^\.env$/mu);
});

test('rules in .claude/rules load only for their files', () => {
  const dir = new URL('.claude/rules/', root);
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
    assert.match(read(`.claude/rules/${name}`), /^---\npaths:/u, `${name} needs paths frontmatter`);
  }
});

test('the required-reading hook is registered and its rules point at real kit files', () => {
  const settings = JSON.parse(read('.claude/settings.json'));
  const commandsFor = (event) =>
    (settings.hooks?.[event] ?? []).flatMap((entry) =>
      (entry.hooks ?? []).map((h) => h.command ?? ''),
    );
  assert.ok(
    commandsFor('PreToolUse').some(
      (c) => c.includes('required-reading.mjs') && c.includes('check'),
    ),
  );
  assert.ok(
    commandsFor('PostToolUse').some(
      (c) => c.includes('required-reading.mjs') && c.includes('record'),
    ),
  );
  assert.ok(
    commandsFor('SessionStart').some(
      (c) => c.includes('required-reading.mjs') && c.includes('reset'),
    ),
  );

  const config = JSON.parse(read('.claude/required-reading.json'));
  const readsBefore = (entry) =>
    config.rules.filter((r) => r.before.includes(entry)).flatMap((r) => r.read);
  for (const file of ['spec.md', 'design.md', 'github.md', 'SKILL.md']) {
    assert.ok(
      readsBefore('Write:docs/SPEC.md').includes(`.claude/skills/roadmap/${file}`),
      `writing docs/SPEC.md must require .claude/skills/roadmap/${file}`,
    );
  }
  assert.ok(readsBefore('Bash:git commit').includes('CONTRIBUTING.md'));
  for (const file of config.rules.flatMap((r) => r.read)) {
    if (file.startsWith('.claude/')) assert.ok(exists(file), `${file} is listed but missing`);
  }
});

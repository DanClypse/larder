#!/usr/bin/env node
/**
 * Claude Code PreToolUse hook for Bash. Blocks Git commands that break the workflow:
 * committing on main (after the first commit), pushing to an existing main, force pushing
 * without a lease, skipping hooks, and deleting or overwriting tags.
 *
 * Reads the hook event JSON on stdin. Exit 2 blocks the command and sends stderr to Claude.
 * Exit 0 lets the normal permission flow decide.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PROTECTED = new Set(['main', 'master']);

/**
 * Splits a shell command into words and control operators, honoring quotes.
 * @param {string} input Shell command.
 * @returns {string[]} Words, with `&&`, `||`, `;`, `|` and newlines as separate entries.
 */
export function tokenize(input) {
  const tokens = [];
  let word = '';
  let quote = '';
  let hasWord = false;
  const flush = () => {
    if (hasWord) tokens.push(word);
    word = '';
    hasWord = false;
  };
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quote) {
      if (c === quote) quote = '';
      else if (c === '\\' && quote === '"' && i + 1 < input.length) word += input[++i];
      else word += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      hasWord = true;
    } else if (c === '\\' && i + 1 < input.length) {
      word += input[++i];
      hasWord = true;
    } else if (c === ' ' || c === '\t') {
      flush();
    } else if (c === '\n' || c === ';') {
      flush();
      tokens.push(';');
    } else if ((c === '&' || c === '|') && input[i + 1] === c) {
      flush();
      tokens.push(c + c);
      i++;
    } else if (c === '|' || c === '&') {
      flush();
      tokens.push(c);
    } else {
      word += c;
      hasWord = true;
    }
  }
  flush();
  return tokens;
}

/**
 * Groups tokens into simple commands, separated by control operators.
 * @param {string[]} tokens Output of {@link tokenize}.
 * @returns {string[][]} One array of words per command.
 */
export function splitCommands(tokens) {
  const commands = [[]];
  for (const t of tokens) {
    if ([';', '&&', '||', '|', '&'].includes(t)) commands.push([]);
    else commands.at(-1).push(t);
  }
  return commands.filter((c) => c.length);
}

/**
 * Reads the current branch, or null outside a repository or before the first commit.
 * @param {string} cwd Directory to run Git in.
 * @returns {string | null} Branch name.
 */
function currentBranch(cwd) {
  try {
    execFileSync('git', ['rev-parse', '--verify', '--quiet', 'HEAD'], { cwd, stdio: 'ignore' });
    return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
      cwd,
      encoding: 'utf8',
    }).trim();
  } catch {
    return null;
  }
}

/**
 * Checks whether a remote has any branch. Unknown counts as having one, so the push is blocked.
 * A protected branch may be pushed only to an empty remote: the first push of a new repository.
 * @param {string} cwd Directory to run Git in.
 * @param {string} remote Remote name or URL.
 * @returns {boolean} False only when the remote answered and has no branches.
 */
function remoteHasBranches(cwd, remote) {
  try {
    execFileSync('git', ['ls-remote', '--exit-code', '--heads', remote], {
      cwd,
      stdio: 'ignore',
      timeout: 15000,
    });
    return true;
  } catch (error) {
    return error.status !== 2; // Exit code 2: the remote has no branches.
  }
}

/**
 * Parses `git [global options] <subcommand> [args]`.
 * @param {string[]} words One simple command.
 * @returns {{ sub: string, args: string[], dir: string | null } | null} Null when not a Git call.
 */
function parseGit(words) {
  let i = 0;
  // Skip environment assignments such as `GIT_TRACE=1`.
  while (i < words.length && /^[A-Za-z_][A-Za-z0-9_]*=/u.test(words[i])) i++;
  if (words[i] !== 'git') return null;
  i++;
  let dir = null;
  // Global options; `-C` and `-c` take a value.
  while (i < words.length && words[i].startsWith('-')) {
    if (words[i] === '-C') dir = words[++i];
    else if (words[i] === '-c') i++;
    i++;
  }
  return { sub: words[i] ?? '', args: words.slice(i + 1), dir };
}

/**
 * Returns the branch a push refspec writes to.
 * @param {string} refspec Refspec such as `main`, `HEAD:main` or `+feat:refs/heads/main`.
 * @returns {string} Destination ref without `refs/heads/` or a leading `+`.
 */
function destination(refspec) {
  const dst = refspec.replace(/^\+/u, '').split(':').at(-1);
  return dst.replace(/^refs\/heads\//u, '');
}

/**
 * Decides whether a full Bash command breaks a Git rule.
 * @param {string} command Bash command from the tool call.
 * @param {string} cwd Working directory of the session.
 * @returns {string | null} Reason to block, or null to allow.
 */
export function check(command, cwd) {
  let branch;
  const branchIn = (dir) => {
    if (branch === undefined) branch = currentBranch(dir);
    return branch;
  };

  for (const words of splitCommands(tokenize(command))) {
    const git = parseGit(words);
    if (!git) continue;
    const { sub, args } = git;
    const dir = git.dir ?? cwd;

    // Track branch switches earlier in the same command, as in `git switch -c x && git commit`.
    if (sub === 'switch' || sub === 'checkout') {
      const create = args.findIndex((a) => ['-c', '-C', '-b', '-B', '--create'].includes(a));
      const target = create >= 0 ? args[create + 1] : args.find((a) => !a.startsWith('-'));
      if (target && target !== '--') branch = target;
      continue;
    }

    if (sub === 'commit') {
      if (args.includes('--no-verify') || args.some((a) => /^-[a-zA-Z]*n[a-zA-Z]*$/u.test(a))) {
        return 'Do not skip Git hooks (--no-verify). Fix what the hook reports instead.';
      }
      const b = branchIn(dir);
      if (b && PROTECTED.has(b)) {
        return `Committing on ${b} is not allowed. Create a branch first: git switch -c <type>/<issue>-<short-name>`;
      }
    }

    if (sub === 'push') {
      if (args.includes('--no-verify')) return 'Do not skip Git hooks (--no-verify).';
      if (args.some((a) => a === '--force' || /^-[a-zA-Z]*f[a-zA-Z]*$/u.test(a))) {
        return 'Plain force push is blocked. Use --force-with-lease, and only on your own branch.';
      }
      if (args.includes('--all') || args.includes('--mirror')) {
        return 'Push one branch at a time; --all and --mirror are blocked.';
      }
      const deleting = args.includes('--delete') || args.includes('-d');
      // Collect positional arguments, skipping options that take a value.
      const positional = [];
      for (let i = 0; i < args.length; i++) {
        if (['-o', '--push-option', '--repo', '--receive-pack', '--exec'].includes(args[i])) i++;
        else if (!args[i].startsWith('-')) positional.push(args[i]);
      }
      const remote = positional[0] ?? 'origin';
      const refspecs = positional.slice(1); // The first positional is the remote.
      for (const spec of refspecs) {
        if (spec.startsWith('+')) {
          return 'Refspecs starting with + force push. Use --force-with-lease.';
        }
        let dst = destination(spec);
        if (dst === 'HEAD') dst = branchIn(dir) ?? 'HEAD';
        // Creating main on an empty remote (the first push of a new repository) is allowed.
        if (PROTECTED.has(dst) && remoteHasBranches(dir, remote)) {
          return `Pushing to ${dst} is not allowed. Push your branch and open a pull request.`;
        }
        const isTag = dst.startsWith('refs/tags/') || /^v\d/u.test(dst);
        if (isTag && (deleting || spec.startsWith(':'))) {
          return 'Deleting a pushed tag is blocked. Published versions never move; ask the user.';
        }
      }
      if (refspecs.length === 0) {
        const b = branchIn(dir);
        if (b && PROTECTED.has(b) && remoteHasBranches(dir, remote)) {
          return `Pushing ${b} is not allowed. Push a feature branch instead.`;
        }
      }
    }

    if (sub === 'tag' && args.some((a) => a === '-f' || a === '--force')) {
      return 'Moving a tag is blocked. Published versions never move; release a new version.';
    }
  }
  return null;
}

// Run as a hook only when executed directly, not when imported by tests.
if (process.argv[1]?.endsWith('guard-git.mjs')) {
  let input;
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    process.exit(0); // Unreadable input: no decision, normal permissions apply.
  }
  const reason = check(input?.tool_input?.command ?? '', input?.cwd ?? process.cwd());
  if (reason) {
    process.stderr.write(`Blocked by .claude/hooks/guard-git.mjs: ${reason}\n`);
    process.exit(2);
  }
  process.exit(0);
}

---
name: git-workflow
description: Git and GitHub procedures for any task that changes code. Use when planning branches for a request, filing an issue for a bug, branching, committing, opening or updating a pull request, syncing with main, cleaning up after a merge, or when a Git command fails or history looks wrong.
---

# Git workflow

Rules live in `CLAUDE.md` and `CONTRIBUTING.md`. This file is the how. If something went wrong, read [recovery.md](recovery.md) before running any fix.

## 1. Plan units before coding

Split the request into units. One unit is one concern a reviewer can judge alone.

- Separate units: a bug fix, each user-visible feature slice, a refactor, a dependency bump, a docs change, tooling changes.
- One unit: a feature plus its tests and the docs that describe it.
- Independent units branch from `main`, never from each other.
- A unit that needs another unit's code is stacked: branch from that unit's branch and write `Depends on #N` in the PR body.

Tell the user the plan in at most 5 lines, for example:

```
1. fix/57-empty-email (issue #57, independent)
2. feat/login-rate-limit (independent)
3. docs/login-flow (after 2, stacked)
```

## 2. Bug in existing code: issue first

```bash
gh issue create --label bug --title "login crashes on empty email" --body-file /tmp/issue.md
```

Issue body, kept short:

```
Where: src/auth/login.js, loginUser (commit abc1234)
Steps: call loginUser({ email: '' })
Expected: ValidationError
Actual: TypeError: cannot read properties of undefined
```

Use the returned number in the branch name and the PR. Found it while working on another unit? Finish or park the current unit first (`git stash -u`), then branch for the fix from fresh `main`.

## 3. Start a unit

```bash
git switch main && git pull --ff-only
git switch -c fix/57-empty-email
```

## 4. Commit

- Small commits, each one passing tests. Stage on purpose (`git add <paths>` or `git add -p`), never blindly `git add -A`.
- Message per `CLAUDE.md`. Add a short body only when the why is not obvious:

```bash
git commit -m "fix(auth): reject empty email before lookup" -m "Closes #57"
```

- A failing Git hook means the code or message is wrong. Fix it and commit again. Never skip hooks.

## 5. Open the pull request

```bash
npm run check                    # or the project's equivalent full check
git push -u origin HEAD
gh pr create --base main --title "fix(auth): reject empty email before lookup" --body-file /tmp/pr.md
```

PR title: a valid commit header (it becomes the squash commit on `main`). PR body, at most 10 lines not counting trailers (the `pr-meta` CI job enforces it), because it becomes the commit body. `Why:` says why in two or three lines; how it works belongs in the code's doc comments:

```
Closes #57

Why: loginUser read user.email before checking it existed.

Verify: npm run check; new case in test/auth/login.test.js fails without the fix.
```

Evidence that does not fit (test logs, screenshots, manual test steps, benchmark output) goes in a PR comment: `gh pr comment <n> --body-file /tmp/evidence.md`. Design discussion goes in comments or the issue, never the description.

Use `--draft` when you want early feedback on direction. Report the PR URL to the user.

## 6. Keep the branch current

- Before review starts (no comments yet): `git fetch origin && git rebase origin/main`, then `git push --force-with-lease`.
- During review: `git fetch origin && git merge origin/main`, then `git push`. No force pushes, so reviewers keep their place.
- Conflicts: resolve to what the code should be with both changes, run the full check, then continue. Lock files: take `main`'s copy and reinstall (`git checkout --theirs package-lock.json && npm install` during a merge; during a rebase the sides swap, so use `--ours`).

## 7. Review feedback

New commits on the same branch, such as `fix(auth): trim whitespace before validation`. Never open a second PR for the same unit.

## 8. After the user merges

```bash
git switch main && git pull --ff-only
git branch -D fix/57-empty-email
```

A squash-merged branch is finished. Never commit to it again; start the next unit from `main`.

Stacked units: move each onto `main` with `git rebase --onto main <old-base-branch> <stacked-branch>`, run the full check, `git push --force-with-lease`, set the PR base to `main` (`gh pr edit <n> --base main`) and comment on the PR that it was rebased. This is the one force push allowed after review started. Keep stacks at most 3 deep; at that point, tell the user which PRs to merge and in which order.

## 9. Planning work

Milestones, features, tasks, dependencies and the GitHub Project: the `roadmap` skill.

## 10. Before every push, check

- `git log --oneline origin/main..HEAD` shows only this unit's commits.
- `git diff --stat origin/main...HEAD` shows only this unit's files.
- The full check passes (`npm run check` in projects made from the starter).

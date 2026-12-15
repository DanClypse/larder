# Recovering from Git mistakes

For humans and agents. First run `git status` and `git log --oneline --graph --all -20` and read them. Never run a destructive command (`reset --hard`, force push, `branch -D`) until you know which case you are in. Almost nothing is lost: `git reflog` lists every commit HEAD pointed at in the last 30 days or more.

Never run `git reset --hard` in a repository with no commits yet: with nothing to reset to, it deletes every staged file from disk.

## Committed on main by accident (not pushed)

```bash
git branch feat/my-work          # label the commits
git reset --hard origin/main     # move main back (stash uncommitted changes first)
git switch feat/my-work
```

Already pushed to a shared `main`: do not reset. Use `git revert <sha>` on a branch and open a PR.

## Urgent fix while in the middle of other work

```bash
git stash -u                     # -u includes new, untracked files
git switch main && git pull --ff-only && git switch -c fix/<n>-<name>
# fix, commit, push, open PR
git switch <previous-branch> && git stash pop
```

## A file in .gitignore still shows changes

It was committed before it was ignored. `git rm --cached <file>` (`-r` for folders), then commit.

## A secret was pushed

1. Rotate or revoke it at the provider immediately. This is the only step that protects you.
2. Remove it from the code and commit.
3. Optional: purge history with `git filter-repo`, force push, and have everyone re-clone. Clones and forks keep the old copy, which is why step 1 comes first.

## Merge conflict in a PR

```bash
git fetch origin && git merge origin/main
git status                       # lists "both modified" files
# edit each file to the correct combined result, remove <<<<<<< ======= >>>>>>> markers
git add <files> && git commit && npm run check && git push
```

`ours` and `theirs` swap meaning between merge and rebase. During a merge into your branch, `theirs` is `main`. During a rebase onto `main`, `ours` is `main`. When unsure, open the file and decide by content.

## Main is red after two clean merges

Two PRs passed separately but conflict in meaning (one renamed a function, the other added a call to the old name). Git cannot see this. Fix forward with a small PR. Prevention: the ruleset requires branches to be up to date with `main` before merging.

## Reverted a merge, and merging the fixed branch again brings nothing back

Git treats the original commits as already merged. Revert the revert commit (`git revert <revert-sha>`), then merge the branch.

## The new PR shows old commits again after a squash merge

The branch was reused after its squash merge. Squashing created a new commit, so Git sees the old ones as unmerged. Start a new branch from `main`. To keep new work already on the old branch:

```bash
git rebase --onto main <last-commit-before-the-merge> <branch>
git push --force-with-lease
```

`git branch -d` refusing with "not fully merged" after a squash merge is expected; use `-D` once the PR shows Merged.

## The PR contains files or commits you never touched

The branch started from another branch instead of `main`. Check with `git log --oneline origin/main..HEAD`, then:

```bash
git rebase --onto main <wrong-base-branch> <your-branch>
git push --force-with-lease
```

## "Your branch and origin/x have diverged" or push rejected

Someone else pushed, or history was rewritten. Keep your local commits: `git pull --rebase`. Discard them: `git reset --hard origin/<branch>`. Never answer with a plain force push.

## Commits disappeared (bad rebase, reset or detached HEAD)

```bash
git rebase --abort               # if the rebase is still in progress
git reflog                       # find the sha from before the mistake
git switch -c rescue <sha>       # or: git reset --hard HEAD@{n}
```

## A one-line change shows every line as changed

Line endings. `.gitattributes` already normalizes them; after changing it run `git add --renormalize .` and commit. Renamed `readme.md` to `README.md` and Git ignores it: `git mv readme.md tmp.md && git mv tmp.md README.md`.

## "Closes #N" did not close the issue

The PR must target the default branch, the keyword must be in the PR description or a commit message (not a comment), and each issue needs its own keyword: `Closes #4, closes #5`.

## Something broke and nobody knows which commit did it

```bash
git bisect start
git bisect bad                   # current commit is broken
git bisect good v1.2.0           # last known good version
git bisect run npm run check:project   # or test by hand and answer good/bad each step
git bisect reset
```

## Wrong version tag or wrong bump

Not published yet: `git tag -d v1.5.0`, `git push origin --delete v1.5.0`, tag the right commit (a human does this; the agent hook blocks tag deletion). Published: never move it. Release the next patch.

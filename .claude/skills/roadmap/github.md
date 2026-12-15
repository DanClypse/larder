# Building the roadmap in GitHub

Requires GitHub CLI 2.94 or later (`gh --version`) for issue types, sub-issues and dependencies, and a sign-in with Project access (the user runs `gh auth refresh -s project`). If either is missing, stop and tell the user.

## Structure

| Level   | GitHub object                   | Holds                                                   |
| ------- | ------------------------------- | ------------------------------------------------------- |
| Release | Milestone                       | Release goal, exit criteria, target date                |
| Feature | Issue, type Feature (or label)  | User outcome, REQ and AC ids, size; parent of its tasks |
| Task    | Sub-issue, type Task (or label) | One PR: scope, AC ids, test plan, blocked-by links      |
| Spike   | Issue, label `spike`            | Question, timebox, where the answer goes in the design  |
| Bug     | Issue, type Bug (or label)      | Where, steps, expected, actual                          |

Issue types exist only for repositories owned by an organization. On a personal account, use the labels `feature`, `task` and `bug` instead (`scripts/setup-github.sh` creates them). Check with `gh issue create --help` and the repository owner type.

## Commands

```bash
# Milestones (one command, so the user approves gh api once)
for m in "Walking skeleton|2027-02-15|Builds, deploys and runs one end-to-end path" \
         "Core features|2027-04-01|REQ-CORE all pass"; do
  IFS='|' read -r t d x <<<"$m"
  gh api repos/{owner}/{repo}/milestones -f title="$t" -f due_on="${d}T00:00:00Z" -f description="$x"
done

# Feature, then its tasks as sub-issues with dependencies
gh issue create --title "Shopping lists" --label feature --milestone "Core features" --body-file /tmp/f.md
gh issue create --title "Create and rename lists" --label task --parent 12 --milestone "Core features" --body-file /tmp/t.md
gh issue create --title "Share a list with the household" --label task --parent 12 --blocked-by 13 --body-file /tmp/t2.md
# Organization repositories: --type Feature / --type Task instead of the labels.
```

Feature body:

```
Outcome: <what the user can do>
Requirements: REQ-LIST-01, REQ-LIST-02 (AC-04 to AC-09)
Size: M
```

Task body:

```
Scope: <what this PR changes, one or two lines>
Acceptance: AC-04, AC-05
Tests: <unit, integration, end-to-end cases to add>
Out of scope: <what the next task does>
```

## Project

One GitHub Project per repository, linked to it:

```bash
gh project create --owner <owner> --title "<Product> roadmap"
gh project link <number> --owner <owner> --repo <owner>/<repo>
gh project field-create <number> --owner <owner> --name Priority --data-type SINGLE_SELECT --single-select-options "P0,P1,P2"
gh project field-create <number> --owner <owner> --name Size --data-type SINGLE_SELECT --single-select-options "XS,S,M,L,XL"
gh project field-create <number> --owner <owner> --name Horizon --data-type SINGLE_SELECT --single-select-options "Now,Next,Later"
gh project field-create <number> --owner <owner> --name "Target date" --data-type DATE
gh project item-add <number> --owner <owner> --url <issue-url>
```

Set field values with `gh project item-edit` (ids from `gh project field-list` and `gh project item-list --format json`). Add every feature and task.

The CLI cannot create views. Ask the user to add these in the browser, once:

- **Board**: layout Board, columns by Status.
- **Roadmap**: layout Roadmap, dates from Target date, grouped by Milestone, filtered to features.
- **Backlog**: layout Table, grouped by Horizon, sorted by Priority.

## Sizes

XS under an hour, S up to half a day, M one to two days, L up to a week (split it into tasks), XL must be split before it enters Now.

## Keeping it true

- A task's PR says `Closes #<task>`; GitHub closes it on merge, and the parent shows the progress.
- GitHub does not close a parent. When the last task of a feature closes, check the feature's acceptance criteria against `main` and close it (`gh issue close <n> --comment "<AC ids> pass on main."`), or add the missing task.
- When every issue of a milestone is closed and its exit criteria hold, close the milestone and refine the next one into tasks.
- New bugs: a Bug issue, linked to the feature it breaks with `gh issue edit <feature> --add-sub-issue <bug>` when it belongs to one.
- Never edit the plan silently: changes of scope, order or dates are reported to the user in the same message as the next plan.

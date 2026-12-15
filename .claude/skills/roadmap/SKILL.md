---
name: roadmap
description: From an idea to an approved spec, design and GitHub roadmap. Use before defining requirements, writing docs/SPEC.md or docs/DESIGN.md, planning work, creating milestones, issues, sub-issues or a GitHub Project, re-planning after a scope change, or deciding what to build next.
---

# Roadmap: spec, design, plan

Read this file and all three guides in full before writing any of them: [spec.md](spec.md), [design.md](design.md), [github.md](github.md). The `required-reading` hook blocks spec, design and issue work until you have.

## Order

1. **Spec PR** (`docs: add product spec`): what to build and how to know it works. [spec.md](spec.md)
2. **Design PR** (`docs: add design`): how it is built, decisions and risks. [design.md](design.md)
3. **Roadmap** in GitHub, after the design merges: features, tasks, dependencies, milestones and a Project. [github.md](github.md)

The user's merge of each PR is the approval. Nothing is built before the design merges, except spikes the design asks for.

## Before you start: confirm the constraints

In the message where you state your plan, list in at most 7 short lines the constraints from the project's files that shape this work (writing style, workflow rules, stack rules, domain rules, budgets). If you cannot name them, you have not read enough yet.

## Planning principles

- **Walking skeleton first.** The first milestone is the thinnest end-to-end slice that runs in production-like conditions: every layer present, almost no features. It proves the build, CI, release and architecture before features pile up.
- **Riskiest first.** Unknowns become spikes (timeboxed, throwaway code, findings recorded in the design). Features that depend on an unproven assumption wait for its spike.
- **Vertical slices.** A task delivers working behavior across the layers it needs, with tests and docs, in one PR of reviewable size (aim for under about 400 changed lines, not counting lock files and generated files). Never split by layer (all models, then all UI).
- **Outcomes over outputs.** Each feature states the user outcome and the acceptance criteria (`AC-nn`) that prove it.
- **Rolling wave.** Only the current milestone (Now) is broken into tasks. The next one (Next) has features with sizes. Later stays as features only. Refine Next into tasks when Now is nearly done.
- **Dependencies are explicit.** Every task that needs another names it as blocked by; nothing relies on issue order alone.
- **Releases are milestones.** A milestone is a release goal with exit criteria and a target date, such as "Walking skeleton" or "Public beta". Its version number comes from release-please, never from its title.

## Changing the plan

- A requirement change starts with a spec PR; then design if affected; then issues.
- A task that grows beyond one reviewable PR is split into sub-issues before work continues.
- At the end of each milestone: close it, refine the next one into tasks, and tell the user in at most 5 lines what moved and why.

## Where the roadmap lives

Only in GitHub: issues, sub-issues, milestones and the Project. The repository holds the spec and design (the what and the how, in present tense), never a second copy of the plan. `README.md` links to the Project.

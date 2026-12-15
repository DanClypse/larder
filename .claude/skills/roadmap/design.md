# Writing docs/DESIGN.md

The design says how the product is built and why. Present tense, describing the system as it is or will be when the plan is done. It changes in the same PR as any code that makes it wrong.

## Before writing

1. Read `docs/SPEC.md` in full.
2. Ground truth: confirm every platform, framework or library mechanism the design relies on in its source code or official documentation, for the exact versions used. Record class, function or endpoint names. Never design on a remembered API.
3. Check current versions of the toolchain and main dependencies.

## Structure

```md
# <Product> design

## Overview

One paragraph and one Mermaid diagram of the main parts and how they talk.

## Modules

| Module | Responsibility | Depends on |
| ------ | -------------- | ---------- |

## Data

Data model, persistence, migrations, what is a stable contract (file formats, schemas, ids, APIs).

## Runtime

Threading or concurrency, networking and protocols, error handling, configuration.

## Decisions

### D-01: <decision>

Choice: <what>. Because: <reasons, citing REQ ids>. Not used: <alternative> (<one line why>).

## Risks

| Id      | Scenario                                          | Required behavior  | Test              |
| ------- | ------------------------------------------------- | ------------------ | ----------------- |
| RISK-01 | <data loss, duplication, security, abuse, desync> | <what must happen> | <test name or AC> |

## Budgets

Numbers per REQ: time per frame or request, memory, package or download size, allocations.

## Spikes

Open questions that block the design, each becoming a spike issue with a timebox.
```

## Rules

- Each decision cites the requirements it serves. A decision with no requirement behind it is a preference; drop it or ask.
- Alternatives get one line each. Longer discussion belongs in the PR's comments.
- Every risk maps to a test. A risk without a test is a known bug.
- Processes that cross modules also get a flow file in `docs/flows/` per the `diagrams` skill; the design links to it.
- When a spike finishes, its findings replace the open question in the relevant section, in present tense.

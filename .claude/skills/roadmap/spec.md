# Writing docs/SPEC.md

The spec says what the product does and how to tell that it works. It is written in present tense, as if the product exists, and changes only through PRs.

## Before writing

1. Re-read the user's request and every project file it points to.
2. Prior art: search for existing products, libraries or mods that already do this. Verify claims at the source (release pages, version listings, code), not in summaries. If one already does the same thing, stop and ask the user.
3. List every ambiguous phrase in the request. Ask the user only about those that change the scope; choose a reading for the rest and record it.

## Structure

```md
# <Product> specification

<Two to four sentences: who it is for, the problem, the outcome.>

## Requirements

### REQ-<AREA>-01: <short name>

> <The user's words, with dashes and emoji replaced.>

<The requirement in one or two sentences.>

- AC-01: Given <state>, when <action>, then <observable result>.
- AC-02: ...

## Non-functional requirements

Performance, availability, security, privacy, accessibility, platforms, offline use. Each as a
measurable REQ with AC, such as "AC-31: Given 10,000 items, when the list opens, then the first
page renders within 200 ms on the reference device."

## Clarifications

| Phrase | Readings | Chosen |
| ------ | -------- | ------ |

## Non-goals

What this product does not do, so nobody builds it.

## Prior art

| Product | Does | Differs |
| ------- | ---- | ------- |

## Glossary

Domain terms, one line each.
```

## Rules

- Ids never change once merged; removed requirements keep their id with "Removed" as the only text, so tests and issues that cite them stay traceable.
- Every requirement has at least one acceptance criterion a test can check. "Fast", "easy" and "robust" are not criteria; numbers and observable results are.
- No design here: no class names, libraries or tables. If a requirement only makes sense with a design choice, the choice belongs in the design and the requirement states the outcome.
- Mockups for anything the user will judge by looking at it: text wireframes inline, images in `docs/mockups/`.

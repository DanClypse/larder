# Language rule template

Copy to `.claude/rules/<language>.md`, replace every `<...>`, and delete lines that do not apply. Keep it short: this file loads whenever matching files are open. `.claude/rules/javascript.md` is a filled example.

```md
---
paths:
  - "<glob for the language's files, such as **/*.rs>"
---

# <Language> conventions

Tooling: <formatter> formats, <linter> finds problems; both run in `npm run check:project` and on staged files. Never hand-format against the formatter.

## Doc comments on every public item

Editors show them on hover and use them for navigation. Write them for a reader who has never seen the code:

- First line: what it does, in one sentence. Then rules callers must know.
- <Parameter syntax, such as `@param name Description.` or `# Arguments`>, with no hyphen before the description.
- <Return and error syntax>.
- An example when usage is not obvious.
- Links to related code with <link syntax>. A function that is a step in a documented flow links to `docs/flows/<name>.md` with <syntax that the doc tool accepts>.

<Short example doc comment>

## Inline comments

One short line before a non-obvious block, saying what the next lines do or why. A reader skimming only the comments can follow the function. No comments that repeat the code.

## Tests

<Where tests live, naming, runner>. A bug fix adds a test that fails without the fix.

## <Language-specific rules>

<Error handling, unsafe code, async, platform rules: only what the team must not forget.>
```

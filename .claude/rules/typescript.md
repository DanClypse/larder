---
paths:
  - '**/*.ts'
  - '**/*.tsx'
  - '**/*.mts'
  - '**/*.cts'
---

# TypeScript conventions

Tooling: Prettier formats; ESLint with type-aware `typescript-eslint` rules finds problems; `tsc --build` type checks in strict mode (`tsconfig.base.json`). ESLint and Prettier run in `npm run check:kit`, `tsc` in `npm run check:project`, and Prettier and ESLint run on staged files. Never hand-format against the formatter. `.claude/rules/javascript.md` also matches these files; where the two differ for TypeScript, this file wins.

## TSDoc on every export

Editors show it on hover and use it for navigation. Write it for a reader who has never seen the code:

- First line: what it does, in one sentence. Then rules callers must know.
- `@param name Description.` with no type in braces (the signature carries the type) and no hyphen before the description.
- `@returns Description.` and `@throws {@link ErrorClass} When ...` when it can throw.
- `@example` when usage is not obvious from the signature.
- `{@link name}` to point at related code. A function that is a step in a documented flow adds `@see docs/flows/<name>.md`.
- Exported types and interfaces document each property that is not obvious from its name.

```ts
/**
 * Moves stock between two locations of the same household.
 * The quantity is converted to the item's base unit first.
 * @param itemId Item to move.
 * @param to Target location.
 * @param quantity Amount to move, in any unit compatible with the item.
 * @returns The updated item.
 * @throws {@link InsufficientStockError} When the source holds less than `quantity`.
 */
```

## Inline comments

One short line before a non-obvious block, saying what the next lines do or why. A reader skimming only the comments can follow the function. No comments that repeat the code.

## Types

- `strict` is on. No `any`; use `unknown` and narrow it. No non-null assertions (`!`) where a check is possible.
- Data that crosses a boundary (HTTP, storage, sync, import files, Open Food Facts) is validated at runtime into a typed value before use.
- Prefer union types and `as const` objects over `enum`.

## Tests

Tests are named `*.test.ts` and run by the runner `docs/DESIGN.md` names. Each test name cites the `AC-nn` or `RISK-nn` it covers. A bug fix adds a test that fails without the fix.

## Async and errors

- Every promise is awaited or returned; no floating promises.
- Expected failures (not found, conflict, validation) are typed results or typed errors, never bare strings.

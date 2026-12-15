---
paths:
  - '**/*.{js,mjs,cjs,jsx,ts,tsx}'
---

# JavaScript conventions

Tooling: ESLint (flat config in `eslint.config.js`) for code quality, Prettier for formatting, joined by `eslint-config-prettier`. Never add `eslint-plugin-prettier`. Never add formatting rules to ESLint.

## JSDoc on every export

VS Code reads JSDoc for hover, autocomplete, go to definition and type checking (`jsconfig.json` has `checkJs`). Write it for a reader who has never seen the code:

- First line: what it does, in one sentence. Then edge cases or rules that callers must know.
- `@param {type} name Description.` (no hyphen before the description). Optional: `[name]`, defaults in prose.
- `@returns {type} Description.` and `@throws {Error} When ...` when it can throw.
- `@example` when usage is not obvious from the signature.
- `@typedef` for object shapes used in more than one place. `{@link name}` to point at related code.
- `@see docs/flows/<name>.md` when the function is a step in a documented flow.

```js
/**
 * Loads a user by id, using the cache when the entry is fresh.
 * @param {string} id User id.
 * @param {{ maxAgeMs?: number }} [options] Cache age limit, 60000 by default.
 * @returns {Promise<User | null>} The user, or null when no user has this id.
 * @throws {DatabaseError} When the database cannot be reached.
 */
```

## Inline comments

One short line before a non-obvious block, saying what the next lines do or why they exist. A reader skimming only the comments should be able to follow the function. Skip comments that repeat the code.

## Tests

Project tests live in `test/` and end in `.test.js`; the kit's own tests live in `tools/test/`. Use `node:test` and `node:assert/strict`. A bug fix adds a test that fails without the fix.

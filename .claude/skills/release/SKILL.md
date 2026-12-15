---
name: release
description: Versioning and releases. Use when the user asks to release, publish, bump a version, write release notes or decide whether a change is a patch, minor or major.
---

# Releases

Versions follow Semantic Versioning (`MAJOR.MINOR.PATCH`) and are computed from commit types by release-please (`.github/workflows/release-please.yml`).

| Commit on main                                 | Bump at 1.0.0 and above | Bump below 1.0.0 |
| ---------------------------------------------- | ----------------------- | ---------------- |
| `fix:`, `perf:`                                | PATCH                   | PATCH            |
| `feat:`                                        | MINOR                   | PATCH            |
| any type with `!`                              | MAJOR                   | MINOR            |
| `docs:`, `chore:`, `refactor:`, `test:`, `ci:` | none                    | none             |

## Normal release

1. release-please keeps a PR named `chore(main): release X.Y.Z` open and updates it after every merge. It holds the version bump and the generated `CHANGELOG.md`.
2. To release, the user merges that PR. release-please then tags `vX.Y.Z` and publishes a GitHub Release.
3. Your part: make commit types accurate. Never edit the version file (named in `release-please-config.json`) or `CHANGELOG.md` by hand, never create or move tags.

## Choosing the type when it is not obvious

- Callers must change their code or config after upgrading: breaking, use `!`.
- A bug fix that changes behavior people relied on: ask the user. Options are a patch with a release note, or deprecate in a minor (keep the old behavior, warn) and remove in the next major.
- Removing or renaming anything exported, a CLI flag, an environment variable or an API field: breaking.
- Going to `1.0.0` is a user decision: it promises stability. Release-please does it when a commit has the footer `Release-As: 1.0.0`.

## Where the version lives

One file per project holds the version, and release-please updates it: `package.json` (`release-type: node`), `Cargo.toml` (`rust`), `pyproject.toml` (`python`), or any file through `release-type: simple` plus `extra-files` (for example `gradle.properties` with block annotations, or a `.csproj` or `Directory.Build.props` through the `xml` updater). `.release-please-manifest.json` is release-please's own record and always matches. A second copy anywhere else goes stale; `tools/test/kit-contract.test.js` checks `package.json`. Set this up through the `project-setup` skill and verify the config against the release-please docs.

Build metadata that is not the release version (target platform, game version) goes in artifact names, never in the version: `1.4.0+mc26.1` or `app-1.4.0-win-x64.zip`.

## Repositories without release-please

```bash
git describe --tags --abbrev=0                    # last version
git log --oneline $(git describe --tags --abbrev=0)..origin/main
```

Pick the bump from the table, tell the user the proposed version and why in one line, and let the user create the tag and GitHub Release (`gh release create vX.Y.Z --generate-notes`).

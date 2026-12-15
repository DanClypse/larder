# Stack guide

Starting points for the stack layer. Tool names and options change: check each one against its current documentation when you set it up, and use the versions current at that time.

Every stack fills the same slots:

| Slot              | Where it goes                                             |
| ----------------- | --------------------------------------------------------- |
| Format check, fix | `check:project` (check), `lint-staged` (fix staged files) |
| Lint              | `check:project`, warnings as errors                       |
| Doc comments      | `.claude/rules/<language>.md`, enforced by the linter     |
| Tests             | `check:project`                                           |
| Version file      | `release-please-config.json`                              |
| CI toolchain      | A setup step in the `check` job of `ci.yml`               |
| Build output      | `.gitignore`                                              |

## Rust

- Format: `cargo fmt --check`, fix with `cargo fmt`. Lint: `cargo clippy --all-targets -- -D warnings`.
- Docs: `///` and `//!` rustdoc; `#![warn(missing_docs)]` in each crate root, turned into errors by clippy's `-D warnings`.
- Tests: `cargo test`. Version: `release-type: rust` (`Cargo.toml`); for a workspace, check the release-please docs for the Cargo workspace plugin.
- CI: a Rust toolchain setup action; add `runs-on: windows-latest` (or a matrix) when the app targets Windows.
- Ignore: `target/`.

## C# and .NET

- Format: `dotnet format --verify-no-changes`, fix with `dotnet format`. Lint: .NET analyzers with `<AnalysisLevel>latest</AnalysisLevel>` and `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>`, shared in `Directory.Build.props`.
- Docs: `///` XML doc comments with `<GenerateDocumentationFile>true</GenerateDocumentationFile>`, so missing docs on public members warn (CS1591) and then fail.
- Tests: `dotnet test`. Version: `<Version>` in `Directory.Build.props`, through `release-type: simple` and an `xml` extra file.
- CI: `actions/setup-dotnet`. Ignore: `bin/`, `obj/`. `.gitattributes`: `*.sln text eol=crlf`.

## Java or Kotlin with Gradle

- Format: Spotless (`spotlessCheck`, fix with `spotlessApply`) with a formatter whose indent matches `.editorconfig`. Lint: `-Xlint:all -Werror` for javac, or the Kotlin compiler's `allWarningsAsErrors`.
- Docs: Javadoc or KDoc. Javadoc links to non-code files use the string form: `@see "docs/flows/name.md"`.
- Tests: JUnit through `./gradlew check`. Version: `gradle.properties` through `release-type: simple` and a `generic` extra file with `# x-release-please-start-version` and `# x-release-please-end` lines around the version line (properties files have no inline comments).
- CI: `actions/setup-java` and the Gradle setup action. Ignore: `build/`, `.gradle/`, `run/`. `.gitattributes`: `*.bat text eol=crlf`, `*.jar binary`.

## JavaScript or TypeScript (web apps, HTML5 games)

- The starter already fits. For TypeScript, add `typescript-eslint` and `tsc --noEmit` to `check:project`.
- Docs: JSDoc (TSDoc for TypeScript). Tests: `node:test` or Vitest for logic; Playwright for the browser.
- Version: `release-type: node` (`package.json`), as shipped.
- Games: mark asset types binary in `.gitattributes`; large or many assets belong in Git LFS, decided before the first asset is committed.
- Ignore: `dist/`.

## Python

- Format: `ruff format --check`, fix with `ruff format`. Lint: `ruff check`, with the `D` (docstring) rules enabled.
- Docs: docstrings in one convention (Google or NumPy), set in the ruff config.
- Tests: `pytest`. Version: `release-type: python` (`pyproject.toml`).
- CI: `actions/setup-python` or uv's setup action. Ignore: `.venv/`, `__pycache__/`.

## Anything else

Fill the same slots with the language's standard tools: the official formatter, the strictest common linter with warnings as errors, the doc comment format the main editors read, the standard test runner, and the file that holds the version. If the language's comments are not in `COMMENT_SYNTAX` (`tools/text-style.js`), add them first.

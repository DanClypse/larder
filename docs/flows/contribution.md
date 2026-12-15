# Contribution flow

How one change moves from an idea or a bug to a released version. Rules: `CONTRIBUTING.md`.

```mermaid
flowchart TD
  start([Request or bug]) --> isBug{Bug in main?}
  isBug -->|yes| issue[gh issue create]
  isBug -->|no| plan[Split into units]
  issue --> plan
  plan --> branch[Branch from fresh main]
  branch --> commit[Commit with hooks]
  commit --> pr[Open pull request]
  pr --> ci{CI and review pass?}
  ci -->|no| commit
  ci -->|yes| merge[Squash merge by a human]
  merge --> releasePr[release-please updates release PR]
  releasePr --> release(["Human merges release PR, which tags and publishes"])
```

| Node      | Where it lives                                                                             |
| --------- | ------------------------------------------------------------------------------------------ |
| commit    | `.husky/pre-commit`, `.husky/commit-msg`, `commitlint.config.js`, `scripts/check-text.mjs` |
| pr        | `.github/pull_request_template.md`                                                         |
| ci        | `.github/workflows/ci.yml`                                                                 |
| merge     | Repository ruleset created by `scripts/setup-github.sh`                                    |
| releasePr | `.github/workflows/release-please.yml`, `release-please-config.json`                       |

---
paths:
  - '**/*.ts'
  - '**/*.tsx'
  - '**/*.html'
  - '**/package.json'
  - '**/Dockerfile'
---

# Privacy: no telemetry

A household's data stays on the server it runs on and on its members' devices.

- No telemetry, analytics, crash reporting, tracking pixels or update checks, enabled or disabled by default. Not in the app, the service worker, the Docker image or the build.
- The only outbound request the app makes is the Open Food Facts product lookup, and only when a household turns it on. It sends the barcode and nothing else: no user, household or device identifiers.
- No third party fonts, scripts, styles or images loaded at runtime. Everything the client needs is served by the Larder server.
- Dependencies that send data anywhere by default are not used, or are configured off in code with a test that proves it.
- Logs hold no item names, recipes, emails or tokens; they use ids.
- Export files contain the household's own data only, never secrets such as password hashes or session tokens.

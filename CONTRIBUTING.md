# Contributing

- `npm test` and `npm run validate` must pass; run `npm run e2e` for anything touching themes, the fixture, integration or verification.
- **New built-in theme:** `node skills/themewright/bin/themewright.mjs scaffold "Name" --builtin`, fill every field, add a fixture stylesheet in `fixture/themes/<id>.css`, add it to `npm run fixture`, and include before/after screenshots from `npm run e2e` in the PR. Themes must be a distinct design system, not a palette swap.
- **Changing a theme:** bump the theme's `version` (patch = wording, minor = new guidance, major = changes that restyle existing projects) and note it in CHANGELOG.
- **Sheet view:** edit `skills/sheet-view/component/src`, never `dist/`. Then run `npm test`, `npm run typecheck` and `npm run build` in `component/`, and `npm run e2e:sheet` here. CI fails when the bundle does not match the source.
- **Scope rules:** add a case to `evals/scope-cases.json` for every parsing bug before fixing it.
- Keep the CLI dependency-free. No telemetry, no network calls, no global installs.
- Never commit `.themewright/` from a real project: preferences and run records are private by default.

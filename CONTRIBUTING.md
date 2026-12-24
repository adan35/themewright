# Contributing

- `npm test` and `npm run validate` must pass; run `npm run e2e` for anything touching themes, the fixture, integration or verification.
- **New built-in theme:** `node skills/themewright/bin/themewright.mjs scaffold "Name" --builtin`, fill every field, add a fixture stylesheet in `fixture/themes/<id>.css`, add it to `npm run fixture`, and include before/after screenshots from `npm run e2e` in the PR. Themes must be a distinct design system, not a palette swap.
- **Changing a theme:** bump the theme's `version` (patch = wording, minor = new guidance, major = changes that restyle existing projects) and note it in CHANGELOG.
- **Motion:** text never rides a moving layer. `npm test` fails when a fixture stylesheet moves anything that may hold text or leaves the app's own press on its buttons. For a change to hover, press or focus styles also run `npm run e2e:frames` (headed browser): a label's sharpness must stay at 85% of rest or better in every frame at 100%, 125% and 150% scaling.
- **Readable text:** a selected control can be marked with `aria-selected`, `aria-pressed`, `aria-checked` or `aria-current`; a theme sets its words once, in `--th-seg-active-text` next to `--th-seg-active-bg`. After a change to colours or states run `npm run e2e:readable -- --themes <id>`; it must find nothing.
- **Sheet view:** edit `skills/sheet-view/component/src`, never `dist/`. Then run `npm test`, `npm run typecheck` and `npm run build` in `component/`, and `npm run e2e:sheet` here. CI fails when the bundle does not match the source.
- **Stylesheets are written once:** edit `fixture/`, then `npm run sync` copies them into the skills (`themes/<id>/theme.css`, `studio/kit/foundation.css`). `npm test` fails when a copy is old.
- **A theme's opening motion:** set all four `--th-enter-*` tokens and add a row to `references/motion-signatures.md`.
- **Motion and keyboard kits:** no dependencies, every interaction by pointer *and* keyboard, silent under reduced motion. Add a check to `e2e/details.mjs` or `e2e/keys.mjs`.
- **Design review rules:** one case that must be found and one that must not, in `test/design-review.test.mjs`. A rule that cries wolf gets removed.
- **Scope rules:** add a case to `evals/scope-cases.json` for every parsing bug before fixing it.
- Keep the CLI dependency-free. No telemetry, no network calls, no global installs.
- Never commit `.themewright/` from a real project: preferences and run records are private by default.

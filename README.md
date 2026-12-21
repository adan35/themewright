# ThemeWright

**Crafted themes. Exceptional experiences.**

ThemeWright is an agent skill plus a small zero-dependency CLI for Claude Code. It turns one request, such as `ThemeWright: apply Glass and Aurora only`, into a complete, consistent theme implementation across an existing app. It ships seven distinct design systems: **Glass, Soft UI, Aurora, Liquid Metal, Neubrutalism, Chonkpop and Excel**. Each comes with measured components, light and dark appearances, reduced-motion and forced-colors behaviour, and real browser verification. You can add your own themes without touching the core.

![Neubrutalism](docs/screenshots/neubrutalism-light-1440.png)

| Glass | Soft UI | Aurora | Liquid Metal | Chonkpop | Excel |
|---|---|---|---|---|---|
| ![](docs/screenshots/glass-light-1440.png) | ![](docs/screenshots/soft-ui-light-1440.png) | ![](docs/screenshots/aurora-light-1440.png) | ![](docs/screenshots/liquid-metal-light-1440.png) | ![](docs/screenshots/chonkpop-light-1440.png) | ![](docs/screenshots/excel-light-1440.png) |
| ![](docs/screenshots/glass-dark-1440.png) | ![](docs/screenshots/soft-ui-dark-1440.png) | ![](docs/screenshots/aurora-dark-1440.png) | ![](docs/screenshots/liquid-metal-dark-1440.png) | ![](docs/screenshots/chonkpop-dark-1440.png) | ![](docs/screenshots/excel-dark-1440.png) |

![Excel theme: an invoice table with a selected row](docs/screenshots/excel-table-light.png)

All screenshots come from the bundled fixture app, rendered by `npm run e2e`.

## How it works

| Part | What it does |
|---|---|
| `skills/themewright/SKILL.md` | The agent workflow. It interprets the request, inspects the app, records a design contract, implements, verifies, fixes and reports. |
| `skills/themewright/bin/themewright.mjs` | The deterministic half. It resolves scope, validates themes, scaffolds new themes, stores preferences and checkpoints, and wires everything idempotently. |
| `skills/themewright/themes/<id>/` | Versioned theme specs (`theme.json` plus `spec.md`), loaded on demand. |
| `skills/themewright/bin/verify.mjs` | Playwright harness. It runs every theme × light/dark × 360–1920 px and checks overflow, contrast (worst case over translucent and gradient layers), target size, keyboard focus, reduced motion and axe-core. |
| `skills/themewright/bin/frames.mjs` | The check `verify.mjs` cannot make: it hovers and presses every labelled control in a **headed** Chromium at 100%, 125% and 150% scaling and fails when a label's edge sharpness drops below 85% of rest (each frame is read against the same state with nothing moving), or when a transform, a filter or an opacity appears on the control or a parent on hover or press. Headless does not reproduce the blur. It also scans stylesheets statically for rules that move something that may hold text. |
| `.claude-plugin/` and `commands/` | Plugin wrapper that adds a `/themewright` command. |

Scope never comes from keyword guessing. `TW plan` parses the request clause by clause, handling aliases, negation, comparisons and subsets. Then a resolver applies these rules:

| Request | Result |
|---|---|
| No restriction ("apply ThemeWright") | All registered themes |
| "One theme", no name | Neubrutalism, or the project's explicit `selection.defaultSingle` |
| A named theme or subset | Exactly that |
| "except / without / not X" | X excluded |
| "like X", "instead of X", "not like X" | X is a reference only and is never built |
| audit / plan / review | Read-only |
| "add a theme called X" | Scaffold, validate and implement through the registry |

An agent may write the intent JSON itself. It goes through the same validation.

## Install

Requires Node ≥ 20. Nothing is installed globally unless you ask for it.

**As a Claude Code plugin** (adds `/themewright`):
```bash
git clone <this repo> themewright
claude plugin marketplace add ./themewright
claude plugin install themewright@themewright
```

**As a project skill.** This copies one folder and changes nothing else:
```bash
node themewright/skills/themewright/bin/themewright.mjs install --project /path/to/app
# -> /path/to/app/.claude/skills/themewright   (refuses to overwrite a folder it did not create)
```
Use `--personal` instead of `--project` to install into `~/.claude/skills`. For Claude Desktop or claude.ai, zip `skills/themewright/` and upload it as a skill. That route has not been tested here.

## Use

In Claude Code:
```
ThemeWright: apply all themes
ThemeWright: create one premium theme
ThemeWright: apply Glass and Aurora only
ThemeWright: improve Neubrutalism without changing layout
ThemeWright: audit all themes
ThemeWright: polish forms and tables across existing themes
ThemeWright: add a theme called Editorial
ThemeWright: remember smaller corner radii for this project
ThemeWright: resume the previous implementation
```
With the plugin you can also type `/themewright apply Glass and Aurora only`.

The CLI on its own (`TW` = `node skills/themewright/bin/themewright.mjs`):
```bash
TW plan "apply everything except Glass"      # prints the resolved plan, read-only
TW themes | TW show aurora | TW validate
TW scaffold "Editorial"                      # -> .themewright/themes/editorial (invalid until authored)
TW prefs set geometry.radius "smaller" | TW prefs list | TW prefs forget geometry.radius
TW run start "<request>" | TW resume
TW integrate --html index.html --themes glass,aurora --manifest public/themes.json --initial none
TW integrations                              # which optional design skills are on disk
node skills/themewright/bin/verify.mjs --url http://localhost:5173 --themes glass,aurora
node skills/themewright/bin/frames.mjs --url http://localhost:5173 --themes chonkpop --css src/styles/chonkpop.css   # headed: label sharpness on hover and press
```

## Adding or improving a theme

1. Run `TW scaffold "Name"`. This creates `theme.json` and `spec.md`, deliberately invalid until every field is filled in.
2. Fill in every field: intent, tokens, surfaces, typography, geometry, components, states, appearance, motion, accessibility and fallbacks, performance, anti-patterns, acceptance checks and evals.
3. Run `TW validate <dir>`. It checks for missing fields, invalid ids, alias collisions, broken references, unsupported contract versions and leftover TODOs.
4. The theme is now discoverable (`TW themes`, `TW plan "apply Name"`) with no orchestrator changes.

[`examples/editorial/`](examples/editorial/) is a theme created exactly this way and verified in the fixture app:

![Editorial](docs/screenshots/editorial-light-1440.png)

To improve a theme, edit its spec and bump its `version`. Patch versions clarify, minor versions add guidance, and major versions would restyle existing projects.

## Preferences

Preferences are layered: toolkit defaults → personal (`~/.config/themewright/`) → project (`<app>/.themewright/`). An explicit instruction in a request beats all three. Each record stores its source, scope, timestamp, whether it is explicit or inferred, and what it supersedes. Inferred records stay tentative. The creator's documented preferences (Neubrutalism first; expensive, modern, clean; measured controls; works at every size) ship as an opt-in preset: `TW prefs import creator --personal`.

## Platform support

| Adapter | Status |
|---|---|
| Plain HTML/CSS, attribute on `<html>` with CSS variables | **Tested** (fixture app, CI e2e) |
| React + Tailwind + shadcn/ui | Field-tested by hand in a production POS; not covered by this repo's automated suite |
| Next.js/SSR, Vue, Svelte, Angular | Guidance only (`references/adapters.md`) |
| React Native, Flutter, SwiftUI, Compose | Experimental guidance |

## Optional design skills

`TW integrations` looks for Frontend Design, Taste (`design-taste-frontend`), UI UX Pro Max, shadcn/ui and Impeccable. ThemeWright works without any of them and does not redistribute their content. See `references/integrations.md` for how conflicts are resolved. For example, Aurora keeps its gradients even when a generic rule says "no gradients".

## Keyboard-first (separate skill)

The plugin also ships `keyboard-first` (`/keyboard-first`): an opt-in skill that makes an app usable without a mouse. It covers one key registry with user-changeable shortcuts, a key for every action, arrow keys between controls, type-anywhere search, Ctrl+Enter / Esc, PgUp/PgDn paging and visible key chips. It changes behaviour, so it only runs when you ask for it; ThemeWright itself never adds key handlers.

## Sheet view (separate skill)

![The sheet view with a filter open](docs/screenshots/sheet-view-light.png)

The plugin also ships `sheet-view` (`/sheet-view`): the spreadsheet screen of the MyDocs app as one ready-made `<sheet-view>` element. It brings the grid, formula bar, toolbar, sheet tabs, column filters, colors, keyboard use, autosave and `.xlsx`/`.csv` files to any web app: plain HTML, React, Vue, Svelte, Angular, Electron, Tauri or Capacitor.

```html
<script type="module" src="sheet-view.js"></script>
<sheet-view theme="auto" style="height: 70vh"></sheet-view>
```

Copy `skills/sheet-view/dist/` into your app, or ask for it: `/sheet-view on the orders page`. To try it, serve `skills/sheet-view/` with any static server and open `/examples/index.html`.

## Development

```bash
npm test            # unit tests + scope evaluations (node:test, no deps)
npm run validate    # theme registry
npm i && npx playwright install chromium && npm run e2e   # fixture app: functional + visual/a11y
npm run e2e:frames   # fixture app, headed browser: label sharpness on hover and press at 100/125/150% (opens a window)
npm run e2e:sheet   # sheet view: functional + a11y
```

## Troubleshooting

- **`verify.mjs needs Playwright`**: run `npm i -D playwright && npx playwright install chromium` in the app, or run it from this repo.
- **`frames.mjs` did not run**: it needs a headed browser and a display, because headless does not reproduce the blur. On a machine without one, report the label-sharpness check as not run.
- **The plan looks wrong**: run `TW plan "<request>" --json`, then write the intent yourself and run `TW resolve --intent file.json`.
- **A theme does not show at first paint**: check that the `themewright:boot` block sits in `<head>` before your CSS. Run `TW integrate` again; it is idempotent.
- **A validation error on a project theme**: run `TW validate .themewright/themes/<id>`. It lists every problem.

## Uninstall

```bash
claude plugin uninstall themewright@themewright && claude plugin marketplace remove themewright
node skills/themewright/bin/themewright.mjs uninstall --project /path/to/app   # removes only the copied skill
```
Project data in `<app>/.themewright/` is kept; delete it yourself if you want it gone. Theme code that ThemeWright wrote into your app is ordinary source code. Remove it with git or by hand. The marked blocks (`themewright:*`) show where it was wired in.

## License

MIT. See [LICENSE](LICENSE) and [THIRD_PARTY.md](THIRD_PARTY.md).

# ThemeWright

**Crafted themes. Exceptional experiences.**

A Claude Code plugin that designs, restyles, animates and reviews real interfaces. Six skills, four agents, eight complete themes and a kit of 19 interactions. Nothing here is only a prompt: the themes, the components and the checks are working files, and they run in a real browser before every release.

```
/plugin marketplace add adan35/themewright
/plugin install themewright@themewright
```

![The Halo theme: solid content under one floating layer of glass](docs/screenshots/halo-light-1440.png)

## Say what you want

| Type | You get |
|---|---|
| `/studio a booking screen for a pottery studio` | A new screen with an idea taken from its subject, every state, light and dark |
| `/themewright apply Halo` | Your existing app in a complete theme, checked at six widths |
| `/motion make the dialogs feel smooth` | Real springs, undo, loading and gesture feedback that respects reduced motion |
| `/design-review the checkout` | The few findings that matter, ranked, with the fix |
| `/keyboard-first add shortcuts` | Every action by key, changeable, with a cheat sheet |
| `/sheet-view on the orders page` | A working Excel-like sheet that opens and saves `.xlsx` |

They work together: `studio` builds on the tokens the themes use, the motion kit takes its colours from the theme, and `design-review` has the last word.

## Eight themes

Each is a design system of its own, not a palette swap: materials, type, geometry, states, and its own way of opening a dialog. All of them come as a working stylesheet with light, dark, compact density, reduced motion and high contrast.

| Halo | Glass | Soft UI | Aurora |
|---|---|---|---|
| ![](docs/screenshots/halo-light-1440.png) | ![](docs/screenshots/glass-light-1440.png) | ![](docs/screenshots/soft-ui-light-1440.png) | ![](docs/screenshots/aurora-light-1440.png) |
| ![](docs/screenshots/halo-dark-1440.png) | ![](docs/screenshots/glass-dark-1440.png) | ![](docs/screenshots/soft-ui-dark-1440.png) | ![](docs/screenshots/aurora-dark-1440.png) |

| Liquid Metal | Neubrutalism | Chonkpop | Excel |
|---|---|---|---|
| ![](docs/screenshots/liquid-metal-light-1440.png) | ![](docs/screenshots/neubrutalism-light-1440.png) | ![](docs/screenshots/chonkpop-light-1440.png) | ![](docs/screenshots/excel-light-1440.png) |
| ![](docs/screenshots/liquid-metal-dark-1440.png) | ![](docs/screenshots/neubrutalism-dark-1440.png) | ![](docs/screenshots/chonkpop-dark-1440.png) | ![](docs/screenshots/excel-dark-1440.png) |

**Halo** follows Apple's own advice for its glass: only the layer that floats is glass, the content under it stays solid, corners share a centre, and things settle on real springs. Without blur support, on slow devices or when someone asks for less transparency it turns solid.

All screenshots come from the bundled fixture app, rendered by `npm run e2e`.

## Studio: made for its subject

![A pottery studio's kiln schedule; the colour of heat is the only strong colour](docs/screenshots/kiln-light.png)

Generated pages look alike because they start from a style. `studio` starts from the subject and takes one idea that carries information. In this example it is the colour of heat, on a firing curve you can drag. It brings:

- **A palette from one brand colour.** `palette.mjs "#3f6f66"` prints light and dark tokens. Every text pair is 4.5:1 or better for any colour you give it, and it tells you when your brand colour had to move.
- **Screen guides** for dashboards, lists, forms, onboarding, sign-in, checkout, search, landing pages, pricing and empty states.
- **The small things**: a checklist of details people feel but do not name.

## Motion: the last five percent, ready to paste

![The interaction gallery](docs/screenshots/details-light.png)

Nineteen interactions in plain CSS and JavaScript, no dependencies, for any framework. A button that keeps its width while it saves. Hold to delete. Toasts that stack, pause while you read, and undo. A sheet you can throw. A command palette. A one-time code that takes a paste. Lists whose rows travel. Dark mode that opens from the button.

Each one works by mouse, touch and keyboard, speaks to screen readers and calms down under reduced motion. To try them, serve the repository with any static server and open `/skills/motion/examples/index.html`.

## Design review: a checker and a pair of eyes

```bash
node skills/design-review/bin/lint.mjs src
```
```
src/Card.tsx:14  error  nameless-button
    a button with only an icon and no name: add aria-label
src/hero.css:8  tell  purple-gradient
    the purple-to-blue gradient is the best-known sign of a generated page: pick a colour from the subject
```
Twenty-five rules for CSS, HTML, JSX, TSX, Vue, Svelte and Astro. No install, no build, and an exit code for your CI. Then the skill looks at the rendered screen, because a clean run is where a review starts.

## Agents

Claude calls these by itself when they fit, or ask for one by name.

| Agent | Give it | It returns |
|---|---|---|
| `design-director` | a brief, sketch or screenshot | two directions that differ in idea, one recommendation, tokens |
| `design-critic` | a finished screen | a verdict and at most seven ranked findings |
| `motion-engineer` | something that feels stiff or janky | working motion, and a list of what moves and why |
| `accessibility-auditor` | a screen before it ships | who is stopped, where, and the smallest fix |

## Keyboard-first

One registry for every shortcut (`kit/keys.js`, no dependencies): chips on the buttons, clashes refused, changeable keys, a searchable cheat sheet, and every hint revealed while Ctrl or ⌘ is held. Typing always wins over a shortcut. It changes behaviour, so it only runs when you ask for it.

## Sheet view

![The sheet view with a filter open](docs/screenshots/sheet-view-light.png)

The spreadsheet screen of the MyDocs app as one `<sheet-view>` element for plain HTML, React, Vue, Svelte, Angular, Electron, Tauri or Capacitor: formulas, filters, sheet tabs, colours, undo, autosave, `.xlsx` and `.csv`.

```html
<script type="module" src="sheet-view.js"></script>
<sheet-view theme="auto" style="height: 70vh"></sheet-view>
```
Copy `skills/sheet-view/dist/` into your app, or ask for it. To try it, serve `skills/sheet-view/` and open `/examples/index.html`.

## How the theme engine works

| Part | What it does |
|---|---|
| `skills/themewright/SKILL.md` | The agent workflow. It interprets the request, inspects the app, records a design contract, implements, verifies, fixes and reports. |
| `skills/themewright/bin/themewright.mjs` | The deterministic half. It resolves scope, validates themes, scaffolds new themes, stores preferences and checkpoints, and wires everything idempotently. |
| `skills/themewright/themes/<id>/` | Versioned theme specs (`theme.json` plus `spec.md`), loaded on demand. |
| `skills/themewright/bin/verify.mjs` | Playwright harness. It runs every theme × light/dark × 360–1920 px and checks overflow, contrast (from the styles, and from the pixels at rest, hovered and pressed), target size, keyboard focus, reduced motion and axe-core. |
| `skills/themewright/bin/frames.mjs` | The check `verify.mjs` cannot make: it hovers and presses every labelled control in a **headed** Chromium at 100%, 125% and 150% scaling and fails when a label's edge sharpness drops below 85% of rest (each frame is read against the same state with nothing moving), or when a transform, a filter or an opacity appears on the control or a parent on hover or press. Headless does not reproduce the blur. It also scans stylesheets statically for rules that move something that may hold text. |
| `skills/themewright/themes/<id>/` | The theme itself: `spec.md`, `theme.json` and the working `theme.css`. |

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

## Other ways to install

The scripts need Node 20 or newer. Nothing is installed globally unless you ask for it.

**From a clone:** `claude plugin marketplace add ./themewright`, then `claude plugin install themewright@themewright`.

**Only the theme skill, into one project.** This copies one folder and changes nothing else:
```bash
node themewright/skills/themewright/bin/themewright.mjs install --project /path/to/app
# -> /path/to/app/.claude/skills/themewright   (refuses to overwrite a folder it did not create)
```
Use `--personal` instead of `--project` to install into `~/.claude/skills`. For Claude Desktop or claude.ai, zip `skills/themewright/` and upload it as a skill. That route has not been tested here.

## Theme requests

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

## Development

```bash
npm test            # unit tests + scope evaluations (node:test, no deps)
npm run validate    # theme registry
npm i && npx playwright install chromium && npm run e2e   # fixture app: functional + visual/a11y
npm run e2e:frames   # fixture app, headed browser: label sharpness on hover and press at 100/125/150% (opens a window)
npm run e2e:details  # motion kit and the studio example: every interaction by pointer and keyboard, axe
npm run e2e:keys     # shortcut kit
npm run e2e:readable # every text in every theme and demo, light and dark, in every state (--themes, --only to narrow it)
npm run e2e:sheet    # sheet view: functional + a11y
npm run sync         # copy the fixture's stylesheets into the skills after editing them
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

# Changelog

ThemeWright follows [Semantic Versioning](https://semver.org). Each theme also carries its own semver in `theme.json`; the theme **contract** has an integer version (`contract: 1`) checked by the validator.

Format: [Keep a Changelog](https://keepachangelog.com). Add entries under **Unreleased** in every PR.

## [Unreleased]
### Added
- New skill `sheet-view` (v0.1.0, `/sheet-view`): the Excel-like sheet view of MyDocs as one `<sheet-view>` element for any web app. Grid with frozen headers, formula bar and formulas, toolbar, sheet tabs with colors and a menu, column filters, sort, move and resize, cell colors, copy/paste, undo, autosave, `.xlsx`/`.csv`, light and dark. Ships the built bundle, its full source and tests, a demo page, and guides for frameworks, the API and the design.
- `npm run e2e:sheet`: 27 browser checks of the sheet view on a page that tries to break it, with axe in light and dark.
- Built-in theme **Excel** (contract 1, v1.0.0): the worksheet as an app theme. Gridlines in both directions, gray headings, a green title band, flat squared controls, and a green outline with a fill handle for the selection. Light and dark; an embedded `<sheet-view>` turns green with it. Fixture stylesheet `fixture/themes/excel.css`.
- CI steps for the sheet view: component tests, a check that the bundle matches its source, and the browser checks.
### Fixed
- Fixture: compact table rows are 26px with every font. They grew to 27px on Linux in Neubrutalism and Chonkpop, which failed the e2e check in CI.
- Requests: a theme name used as a file format ("the Excel export page", "export to Excel") no longer selects that theme.
### Changed
- `THIRD_PARTY.md`: the sheet view bundle contains third-party code (React, zustand, fflate, Lucide, Tailwind CSS); its licence texts ship next to it.

## [0.5.0] - 2026-12-16
### Added
- Chonkpop 1.1.0 marketing kit **lively layer**, studied from sentry.io's interaction scripts: `marketing/lively.js` (no dependencies) plus CSS in `tokens.css` §9b. Mouse: smoothed cursor-follow and 3D tilt; hover: zap (shrink-pop + jelly wobble), peek (duck then peek back), sliding nav pill, icon lift, chevron flip; scroll: spring-chain scroll inertia with wiggle, header fold, hero sink and sticker tilt; drag-to-glide strips; copy button. All opt-in by data attribute, mouse-only, off under reduced motion.
- `npm run e2e:marketing`: browser checks for every lively effect and reduced motion.

## [0.4.0] - 2026-12-15
### Added
- Built-in theme **Chonkpop** (contract 1, v1.0.0): playful pop-brutalism studied from sentry.io's computed CSS — paper canvas, 3px black frames, solid 4/6/8px offset shadows, pill controls, pink primary, blurple selection and focus, chunky uppercase display titles, spring motion with overshoot. Light (Paper) and dark (Deep Purple, blurple shadows). Fixture stylesheet `fixture/themes/chonkpop.css`.
- Chonkpop marketing kit in `themes/chonkpop/marketing/`: tokens with press buttons, logo marquee and CSS scroll-driven reveals, a starter landing page, and motion / component / type and icon notes.

## [0.3.0] - 2026-12-15
### Added
- `references/data-screens.md`: list and table screens — the space above the list as a measured budget, folding summary line, one line per item, one box size per number kind, currency once in the heading, total row, phone cards, selection bar, detail panel beside the list, one pill style, design lessons. Loaded only when the app has list screens; styles what exists and never adds features.
- `app-patterns.md` §13: the Compact preset as a token table (26px controls and rows, 24px heading band, 13px text, 64 / 84 / 52 number boxes, 164px sidebar, 34px top bar).
- `verify.mjs`: `--storage k=v`, `--tag`, a `first row y / row h` column for pages with a table, and `--max-row-h` / `--max-first-row-y` gates.
- Fixture: a `data-density="compact"` axis set before paint, a Compact toggle, density tokens on the table; e2e runs a second compact pass that requires 26px rows in every theme.
- New skill `keyboard-first` (v0.1.0, `/keyboard-first`): opt-in behaviour skill — one key registry with user-changeable shortcuts, reserved-key table, standard page actions, focus rules, list keys, arrow navigation between controls, type-anywhere search, key chips and a crawl to verify. Themes never add key handlers.
- Fixture: folding summary line above the invoice list in compact density.
- Rule: cards in a row end on one line (app patterns §5, polish checklist, quality contract); the fixture's chart and form cards now share their bottom edge.
### Changed
- Polish checklist: data-screen checks and browser traps (transform-centred dialogs, `<datalist>`, focus-driven `:has()` on old Chromium, `duration-*` without a property).
- Quality contract: number-box reference widths, space-above-a-list row, data-screen behaviour.
- Neubrutalism 1.2.0: Compact section (one frame per list, solid yellow keyboard row, ink wash on pills, 2px button shadow).
- SKILL.md routes to `data-screens.md` at primitives and to a compact verify pass at fix.

## [0.2.0] - 2026-12-15
### Added
- `references/app-patterns.md`: field-tested premium app patterns — four appearance axes (light/dark, theme, density, brand scheme) set before first paint; depth and density as tokens; `data-slot` hooks; one field look; loading buttons; page header, filter row, stat tile, status badge, empty/error states, save bar; sticky-heading data tables with keyboard rows, row flash, per-person columns and a compact density; form surfaces (page / panel / window); resizable shell; restrained motion; low-power tier; browser-surface polish; expensive dark mode.
- `references/polish-checklist.md`: defects found in real polish passes (focus rings under theme shadows, Tailwind `@apply` traps, surface and contrast misses, layout fit, motion) plus the polish process.
### Changed
- SKILL.md pipeline reads the new references at primitives, implement and fix.
- Quality contract: density tokens, number-box widths, sentence-case labels, sticky tables, loading/dirty states, first-paint and browser-surface rules.
- React adapter: density variables, theme variants, parallel theme files, motion config.
- All five built-in themes 1.1.0: field lessons added to each spec.

## [0.1.0] - 2026-11-03
### Added
- Core skill (`skills/themewright/SKILL.md`) with a 12-step resumable pipeline.
- CLI: plan/resolve (clause-aware scope), themes, show, validate, scaffold, prefs, run/resume, integrate, integrations, install/uninstall.
- Five built-in themes (contract 1, v1.0.0): Glass, Soft UI, Aurora, Liquid Metal, Neubrutalism.
- `verify.mjs` visual/accessibility harness (Playwright, optional axe-core).
- Fixture app, unit tests, scope evaluations, end-to-end run, CI.
- Claude Code plugin wrapper with `/themewright`.
- Editorial example theme created through the extension workflow.

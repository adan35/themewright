# Changelog

ThemeWright follows [Semantic Versioning](https://semver.org). Each theme also carries its own semver in `theme.json`; the theme **contract** has an integer version (`contract: 1`) checked by the validator.

Format: [Keep a Changelog](https://keepachangelog.com). Add entries under **Unreleased** in every PR.

## [Unreleased]
### Changed
- **Chonkpop 2.0.0: a new dark appearance, Graphite.** It replaces Deep Purple (white frames, blurple shadows). Warm grey panels, 1px edges darker than the surface, buttons as keys on a 2px lip that rise 1px under the pointer, sunken fields, square switches, and violet only for the action, the selection, focus and links. No poster type, pink or yellow. **It restyles existing projects that use Chonkpop in dark;** light is unchanged.
### Added
- Chonkpop app components (`themes/chonkpop/app/`): settings panel, feed, split button, filter token, app frame with an icon rail, stack trace, timeline and more in `components.css`; `preview.html` shows each in every state, `components.md` when to use which.
- Roboto Mono, for IDs and code in Graphite.
- Tests: contrast of Graphite's token pairs, the key press in dark, and the preview page in `e2e:readable`.

## [0.7.0] - 2026-12-23
### Added
- Skill `studio` (`/studio`): design a new screen, app or site from its subject. Guides for direction, ten kinds of screens and the small details; `bin/palette.mjs` makes accessible light and dark tokens from one brand colour; `kit/foundation.css`; a finished example (`examples/kiln/`).
- Skill `motion` (`/motion`): 19 accessible interactions without dependencies (busy button, hold to delete, stacking undo toasts, throwable sheet, command palette, gliding tabs, one-time code, unsaved-changes bar, moving lists, appearance reveal and more), real springs for CSS (`bin/spring.mjs`), rules, and a gallery in every theme.
- Skill `design-review` (`/design-review`): `bin/lint.mjs`, 25 rules for craft mistakes and generated-looking habits in CSS, HTML, JSX, TSX, Vue, Svelte and Astro, and a ranked review by eye.
- Agents `design-director`, `design-critic`, `motion-engineer`, `accessibility-auditor`.
- Theme **Halo** 1.0.0 (Apple-style): solid content under one floating layer of glass, concentric corners, springs. Solid without blur support, with reduced transparency, on slow devices and in high contrast.
- Every theme opens its overlays its own way (`--th-enter-*`, `references/motion-signatures.md`) and ships as a working stylesheet, `themes/<id>/theme.css`. Minor version bump for all seven older themes.
- `keyboard-first` 0.2.0: `kit/keys.js` and `kit/keys.css`, the registry ready made: contexts, clashes, changeable keys, chips, a cheat sheet, and hints while Ctrl or ⌘ is held.
- `sheet-view` 0.2.0: a copied range keeps a moving edge until Esc or a change; the figures in the stats bar copy themselves.
- `npm run sync`, `npm run e2e:details`, `npm run e2e:keys`; the first is checked by `npm test`, the others run in CI.
- `npm run e2e:readable`: every text of every demo, in all themes, light and dark, phone and desktop, at rest, selected, hovered, pressed, focused and in open overlays, judged by pixels. Runs in CI, and `verify.mjs` does the same for your app (`lib/readable.mjs`).
### Fixed
- Text that was hard to read in 119 places: the selected choice of a radio-style segment (Neubrutalism dark 1.2:1, Chonkpop), search placeholders, shortcut chips, red words on coloured or hovered buttons and menu items, matched letters in the command palette, Excel's hovered primary button, Glass's logo mark, code comments in the Chonkpop landing page. New token `--th-seg-active-text`.
- Motion gallery: headings no longer show between the buttons of the top bar.
### Changed
- README rewritten around what each command gives you.
- Fixture: full-height parts use `dvh`, so phone browser bars do not cover them.

## [0.6.0] - 2026-12-22
### Added
- New skill `sheet-view` (v0.1.0, `/sheet-view`): the Excel-like sheet view of MyDocs as one `<sheet-view>` element for any web app. Grid with frozen headers, formula bar and formulas, toolbar, sheet tabs with colors and a menu, column filters, sort, move and resize, cell colors, copy/paste, undo, autosave, `.xlsx`/`.csv`, light and dark. Ships the built bundle, its full source and tests, a demo page, and guides for frameworks, the API and the design.
- `npm run e2e:sheet`: 27 browser checks of the sheet view on a page that tries to break it, with axe in light and dark.
- Built-in theme **Excel** (contract 1, v1.0.0): the worksheet as an app theme. Gridlines in both directions, gray headings, a green title band, flat squared controls, and a green outline with a fill handle for the selection. Light and dark; an embedded `<sheet-view>` turns green with it. Fixture stylesheet `fixture/themes/excel.css`.
- CI steps for the sheet view: component tests, a check that the bundle matches its source, and the browser checks.
- `bin/frames.mjs`: the live check for "text never rides a moving layer". It hovers and presses every control that has a label in a **headed** Chromium at 100%, 125% and 150% scaling and fails when a label's edge sharpness drops below 85% of rest in any frame (every frame is read against the same state with nothing moving, so a label that changes colour is judged on its sharpness alone), or when a transform, a filter or an opacity appears on the control or on a parent on hover or press. Headless does not reproduce the blur, so it is not in CI. Hover and press are pinned while frames are taken: Chromium 159 drops them at every screenshot, which made the check pass anything. `npm run e2e:frames` runs it on the fixture, and `--css` / `--css-dir` adds the static scan. Clicks are swallowed.
- `lib/motion.mjs` and `test/chonkpop.test.mjs`: the static half of the check, run by `npm test`. No theme stylesheet may move anything that holds text (a transform, a transform transition, `transition: all`, a keyframe animation or a token that holds a transform function) outside the switch knob, a tick, an icon, an image or a floating layer as it opens, and every theme must cancel the app's own press on its buttons. Ported from the test that guards the fix in a production point-of-sale app.
- Chonkpop and Neubrutalism `theme.json`: a `combined` state. Every combination of selected, hover and pressed keeps 4.5:1.
### Fixed
- **Chonkpop 1.3.0: the key press of sentry.io, with sharp labels.** The recipe slid buttons with a transform, which can put the label on a compositor layer where Chrome gives up sub-pixel text rendering (reported in a production point-of-sale app). Buttons now move by `top` / `left`: hover sinks the face 2px, press the full 4px (it used to stop at 2px), and the shadow stays where it is. The pointer no longer loses the button at its top-left edge as the face moves away.
- **Chonkpop, checked against the source of Sentry's component library:** disabled, open and on buttons are already down (was: a dashed frame); fields are sunken; a switch that is on is blurple with a tick on its knob, off has a cross (was: pink); charts start with blurple; ghost buttons have no frame.
- **Chonkpop, checked against its own rules:** pink is back to one action per screen (it was also on the lead figure, the switch and the current page). Sidebar and top bar are paper. Menus, tooltips and toasts no longer take the pill radius. Dialog titles use the display face. Checkboxes and radios are drawn to the spec. Badges are filled by status.
- Fixture: Bowlby One and Rubik are self-hosted. They were named but never loaded, so the README screenshots showed Impact or Arial.
- Fixture: the chart is drawn at its real size. It was stretched, which squashed its axis labels in every theme.
- Chonkpop marketing kit: a second click on Copy no longer leaves the button reading "Copied" for good; the drag strip lines up with the page; the header button keeps its place on phones; shadows on dark sections are white (`.on-dark`), as the notes say; disabled and open `.cta` buttons stay down; the code block can be scrolled by keyboard.
- **Chonkpop: a toggle that is on keeps its label while held down.** A ghost button's press wash would land under the white label of an on toggle (1.7:1). Such a toggle skips the wash and darkens its blurple while held.
- **Neubrutalism 1.3.0: the press no longer travels into the shadow** (the same mechanism as Chonkpop). The shadow goes and the button stays put; ghost buttons get a press wash.
- Fixture: the app's own motion reached the labels of five themes. Glass and Aurora inherited its 1px press on buttons (`--th-press: none` now, like the other themes), and its `brightness` filter on a hovered primary button reached Glass, Aurora, Soft UI, Excel and Liquid Metal. In Soft UI, Excel and Liquid Metal the hovered label measurably softened (72–83% of its sharpness at rest). Every theme now turns that filter off: Excel's primary button lightens its fill instead, Liquid Metal keeps the shift of its chrome.
- Fixture: compact table rows are 26px with every font. They grew to 27px on Linux in Neubrutalism and Chonkpop, which failed the e2e check in CI.
- Requests: a theme name used as a file format ("the Excel export page", "export to Excel") no longer selects that theme.
### Changed
- Rule for every theme (`quality-contract.md` Motion and Contrast, `polish-checklist.md` Motion, `app-patterns.md` §4–5): text never rides a moving layer. No transform, transform transition, filter or animated opacity on anything that holds text meant to be read, on hover, press or focus; press feedback is colour and shadow, or a few pixels of `top` / `left` where the press is the theme's identity; a linked stat tile shows hover in its shadow or border, never in a lift. The contract's contrast rule now covers every combination of selected, hover and pressed.
- `references/verification.md`: three steps the harness could not make before: a static motion scan, the headed label-sharpness check, and listing the app's own hover lifts and press shrinks on text controls to cancel them under the theme (the part the first Chonkpop fix missed).
- Chonkpop `theme.json`: the acceptance line now reads "Hover sinks a button 2px and press 4px while its shadow stays where it is, and transform stays none".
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

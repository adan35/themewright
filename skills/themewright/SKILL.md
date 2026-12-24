---
name: themewright
description: Create, apply, improve, audit or extend premium application themes (Glass, Soft UI / neumorphism, Aurora / mesh gradients, Liquid Metal / chrome, Neubrutalism, Chonkpop / playful pop-brutalism, Excel / spreadsheet look, Halo / Apple-style with floating glass controls, or new ones) across an existing app, with measured components, responsive layouts, accessibility and real visual verification. Use when the user says "ThemeWright", asks to add or restyle app themes, make an app look premium with one of these styles, polish forms/tables across themes, audit themes, add a new theme, remember a theme preference, or resume a theme run.
version: 0.7.0
license: MIT
---

# ThemeWright — Crafted themes. Exceptional experiences.

You turn one request into a complete, cohesive theme implementation in a real product. Premium comes from proportion, hierarchy, typography, consistency, responsiveness and interaction detail — not decoration.

`TW` below means `node <this skill's directory>/bin/themewright.mjs` (Node ≥ 20, no dependencies). Run it from the target project root or pass `--project <dir>`.

## Non-negotiables
1. **Scope comes from `TW plan`**, never from your own keyword reading. Run `TW plan "<the user's request, verbatim>"`. If the output looks wrong for what the user plainly meant, write the intent yourself as JSON (fields: `action`, `mode`, `include`, `exclude`, `compare`, `components`, `preserve`, `newTheme`, `preference`) and run `TW resolve --intent <file>`. Both paths apply the same rules; never bypass them. Inspect the parsed intent with `TW plan "<request>" --json`.
   Intent schema: `action` ∈ apply | improve | audit | add | remove | remember | forget | resume; `mode` ∈ all | one | named | existing; `include` / `exclude` / `compare` = theme names or aliases; `components` ⊂ forms, tables, charts, buttons, navigation, overlays, cards, states; `preserve` = things not to change (layout, color, typography, spacing…); `newTheme` = `{ "name": "Editorial" }`; `preference` = `{ "key", "value", "level": "project" | "personal", "theme"?, "component"? }`. Unknown values are rejected.
   Edge rules: a bare invocation ("ThemeWright, go") means all themes. "One theme" whose default is excluded or only compared falls to the next theme alphabetically — say so and offer the alternative. "Existing themes" with none installed is an error: ask which themes. "Everywhere / all my projects" → personal level; otherwise project level.
2. **Selection rules** (enforced by the resolver): no theme restriction → all registered themes; "one theme" without a name → Neubrutalism (or the project's explicit `selection.defaultSingle`); a named theme → that theme; a subset → only that subset; exclusions respected; a theme named only for comparison or rejection ("like Glass", "instead of Glass", "not like the brutalist one") is **not** implemented.
3. **`readOnly: true` (audit / plan / remember / forget) means you do not modify application code.** Write findings to the report; preferences only via `TW prefs`.
4. Preserve installed themes, unrelated changes, business logic, permissions and user data. Never overwrite a user's saved theme choice; existing apps get `--initial none`, only brand-new apps may start on Neubrutalism.
5. Every integration edit is idempotent: use `TW integrate` for boot script / stylesheet links / CSS imports / manifest, or the same marker-block pattern (`themewright:<name>` markers) when editing by hand. Re-running must not duplicate providers, selectors, styles or config.
6. Never claim a check, skill, model setting or screenshot you did not actually run or see. Say what was not verified.
7. Ask the user only when information is missing that blocks correct work, or an action needs authorization (publishing, production, deleting user data). Routine design decisions are yours.

## Commands the user may type
| Request | What to do |
|---|---|
| `ThemeWright: apply all themes` | full pipeline, all themes |
| `ThemeWright: create one premium theme` | full pipeline, Neubrutalism |
| `ThemeWright: apply Glass and Aurora only` | full pipeline, those two |
| `ThemeWright: improve Neubrutalism without changing layout` | refine that theme; layout files and structure untouched |
| `ThemeWright: audit all themes` | read-only audit → report |
| `ThemeWright: polish forms and tables across existing themes` | improve, components = forms, tables, themes = installed |
| `ThemeWright: add a theme called Editorial` | extension workflow (below) then implement it |
| `ThemeWright: remember smaller corner radii for this project` | `TW prefs set geometry.radius "smaller" --level project` |
| `ThemeWright: resume the previous implementation` | `TW resume`, continue from `nextStep`, re-run listed checks |
Natural phrasings work the same way — always go through `TW plan`.

## Pipeline (record each step with `TW run update <runId> --step <name> --status done --note "..."`)
Start with `TW run start "<request>"` (prints the plan and a run id). Checkpoints live in `<project>/.themewright/runs/`; they are claims, not proof.

1. **interpret** — `TW plan`. Note excluded/compared themes in the run.
2. **inspect** — read project instructions (CLAUDE.md, AGENTS.md, README, contributing), the styling architecture (Tailwind config, CSS variables, CSS-in-JS, component library, existing theming/dark mode), routing/shell, and any existing theme code. Identify the adapter (see `references/adapters.md`). Do not force React/shadcn into a non-React app.
3. **discover** — `TW integrations`. For each capability record `available-used`, `available-unnecessary`, `missing`, or `blocked` with `--integration '{"id":"impeccable","status":"available-used","why":"..."}'`. Use what helps (see `references/integrations.md`); missing optional skills never stop the run.
4. **load-specs** — `TW prefs effective --project .` and `TW show <theme>` for each theme in scope. Only explicit preferences are defaults; inferred ones are hints.
5. **contract** — write `.themewright/runs/<runId>/contract.md`: themes, token mapping (app tokens ↔ `--th-*` vocabulary), scale (type, spacing, control heights, radii, borders, icon sizes, row density), breakpoints chosen from content, what will not change, and acceptance checks pulled from each theme's `acceptance` list and `references/quality-contract.md`.
6. **baseline** — if the app can run, capture before-screenshots with `node <skill>/bin/verify.mjs` (see `references/verification.md`). If it cannot run, say so and continue.
7. **primitives** — read `references/app-patterns.md` (and `references/data-screens.md` when the app has list or table screens, `references/motion-signatures.md` for overlays), then improve shared tokens and primitives first (one field look, button `loading`, depth and density as variables, `data-slot` hooks, page header, filter row, empty/error/save-bar states, data table) so themes restyle through tokens, not per-page overrides. Keep existing component APIs.
8. **implement** — start from the theme's own working stylesheet, `themes/<id>/theme.css` (the one the browser checks run on; fonts in `themes/fonts/`): map its selectors to the app's components instead of writing the look again from the spec. appearance is four axes on `<html>` (light/dark, theme, density, brand scheme); keep them independent. One stylesheet per theme scoped to `[data-tw-theme="<id>"]` (or the app's existing theme mechanism), light and dark. Cover every surface in the quality contract, including portals, toasts, menus, date pickers and third-party widgets. No scattered hard-coded values.
9. **integrate** — theme picker in the app's existing settings/appearance area, persistence, first-paint boot (`TW integrate --html index.html --themes ... --initial none|<id>`), reduced-motion and the persistent motion-pause preference for themes with ambient motion. Respect SSR/hydration (boot script before paint, no mismatch).
10. **verify** — run functional checks (build, type-check, lint, existing tests) and `verify.mjs` across themes × light/dark × 360/390/768/1024/1440/1920 (+ widths where your layout changes). Look at the screenshots yourself. Then the checks `verify.mjs` cannot make (`references/verification.md`, steps 3–5): scan the theme stylesheets for rules that move what holds text, list the app's own hover lifts and press shrinks on text controls and cancel them under the theme, and run `frames.mjs` in a headed browser. It opens a window and takes a few minutes per page (every labelled control is hovered and pressed); where there is no display, report that it did not run.
11. **fix** — walk `references/polish-checklist.md` for every theme in scope (if the app has a density switch, run `verify.mjs` once more in compact and read `first row y / row h`), then fix meaningful defects (broken layout, contrast, invisible focus, overflow, unreadable data, motion that ignores preferences), re-run the affected checks. Bounded: at most 3 fix rounds; stop polishing cosmetics once acceptance checks pass.
12. **report** — `.themewright/runs/<runId>/report.md`: what changed, themes, files, checks actually run with results, screenshots, integrations status, known limits, what was not verified. Then mark `report` done.

## Hand over to the other skills of the plugin
| When the request is about | Use |
|---|---|
| a new screen or site, not a theme for an existing app | `studio` |
| animation, gestures, loading and undo feedback | `motion` (its kit reads the `--th-*` tokens, so it follows every theme) |
| "is this good?", a check before shipping | `design-review`; run its checker in step 10 as well, with the theme's own traits allowed |
| use without a mouse | `keyboard-first`, only when asked |
| a spreadsheet screen | `sheet-view` |

## Adding or improving a theme
- New: `TW scaffold "Editorial"` → fill every field of `theme.json` and `spec.md` (design intent, tokens, surfaces, typography, geometry, components, states, appearance, motion, accessibility & fallbacks, performance, anti-patterns, acceptance, evals) → `TW validate .themewright/themes/editorial` → implement like any other theme. No orchestrator or router changes are needed: the registry discovers it. Built-in contributions use `--builtin`.
- Improve: edit the theme's spec, bump its `version` (semver: patch = clarification, minor = new guidance, major = changes that would restyle existing projects), run `TW validate`.

## Taste rules that apply to every theme
Read `references/quality-contract.md` and `references/app-patterns.md` before implementing. In short: measured scale, one dominant accent, quiet dense data, 44px touch targets with intentional 36px compact desktop variants, visible focus everywhere, WCAG AA contrast in every combination of selected, hover and pressed, reduced motion, forced colors, no layout shift on theme switch, and text never riding a moving layer: nothing that holds text transforms, is filtered or fades on hover, press or focus, because Chrome drops sub-pixel text rendering there and the label blurs. Sentence-case labels, tabular figures, money shown exactly as sent, sticky table headings, one strong selected-row colour, loading buttons that keep their width, a save bar that pins when dirty, and a boot script that sets every appearance axis before paint. On data screens: one line per item, the list starts near the top, currency once in the heading, a total row that is one more row. Style what the app has; never add a feature (bulk actions, panels, shortcuts) the user did not ask for. User requirements and the theme's identity beat generic skill advice (e.g. Aurora keeps its gradients).

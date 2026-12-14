# Changelog

ThemeWright follows [Semantic Versioning](https://semver.org). Each theme also carries its own semver in `theme.json`; the theme **contract** has an integer version (`contract: 1`) checked by the validator.

Format: [Keep a Changelog](https://keepachangelog.com). Add entries under **Unreleased** in every PR.

## [Unreleased]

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

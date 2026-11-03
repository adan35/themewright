# Changelog

ThemeWright follows [Semantic Versioning](https://semver.org). Each theme also carries its own semver in `theme.json`; the theme **contract** has an integer version (`contract: 1`) checked by the validator.

Format: [Keep a Changelog](https://keepachangelog.com). Add entries under **Unreleased** in every PR.

## [Unreleased]

## [0.1.0] - 2026-11-03
### Added
- Core skill (`skills/themewright/SKILL.md`) with a 12-step resumable pipeline.
- CLI: plan/resolve (clause-aware scope), themes, show, validate, scaffold, prefs, run/resume, integrate, integrations, install/uninstall.
- Five built-in themes (contract 1, v1.0.0): Glass, Soft UI, Aurora, Liquid Metal, Neubrutalism.
- `verify.mjs` visual/accessibility harness (Playwright, optional axe-core).
- Fixture app, unit tests, scope evaluations, end-to-end run, CI.
- Claude Code plugin wrapper with `/themewright`.
- Editorial example theme created through the extension workflow.

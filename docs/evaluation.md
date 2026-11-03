# Evaluation record (v0.1.0, 2026-11-03)

What actually ran, in this repository's own environment (Linux, Node 22, Chromium via Playwright, axe-core 4.10.3).

| Check | Result |
|---|---|
| `npm test`: unit tests + 45 scope evaluation cases (`evals/scope-cases.json`) | 68/68 pass |
| `npm run validate`: built-in theme registry | 5/5 valid |
| `npm run e2e`: functional checks in a real browser on the fixture | 15/15 pass |
| `verify.mjs` on the fixture: plain + 5 themes × light/dark × 6 widths, reduced motion, forced colors, axe | 84 page checks, 0 problems ([report](verification-report.md)) |
| Extension workflow: Editorial scaffold → validate (fails with TODOs) → author → validate (passes) → integrate → verify | 14 page checks, 0 problems |
| Plugin packaging: `claude plugin validate .` | passed, no warnings |
| Plugin install in a throwaway HOME: `marketplace add` + `plugin install` + `plugin details` | installed; 1 skill + `/themewright` command; ~246 always-on tokens |
| `themewright install/uninstall --project` | copies 28 files; refuses foreign folders; uninstall keeps project data |
| `npm pack --dry-run` | 37 files, 63 kB |

## Agent-behaviour evaluations
- **Held-out scope eval** (an independent agent got SKILL.md + CLI and 15 unseen requests, with no expected answers). Before the fixes, the CLI was right on 11 of 15. It misread "everything but X", "liked X, build Y", "feel like X but don't add X" and a `remember:` prefix. All four were fixed in the parser and added as regression cases. The agent also flagged undocumented intent-schema values; these are now documented in SKILL.md, and the resolver rejects unknown modes.
- **Independent design review** (a separate agent reviewed the screenshots against each theme's intent and acceptance list). It found 8 defects. These were fixed: forced-colors lost the toggle, segment and legend meaning; Neubrutalism's dark depth vanished; Glass's translucency was not visible; the Liquid Metal sculpture peeked out behind cards; chrome was overused; phone KPIs stacked into a full screen. One defect is still open: the four soft themes still share the same layout skeleton, because they differ through tokens, materials and geometry rather than structure.
- **Real headless Claude Code run**: `claude -p "ThemeWright: audit all themes"` ran in a git-tracked copy of the fixture with the skill installed. The working tree was unchanged afterwards (audit stayed read-only), and the agent produced an audit report. That report found Aurora's motion was not disabled on low-power devices, and this was fixed.

## Not verified
- The React + Tailwind + shadcn adapter in this repo's automated suite. That path was only field-tested by hand in a separate production app.
- Vue, Svelte, Angular, SSR frameworks and native platforms (guidance only).
- Claude Desktop / claude.ai skill upload.
- Real low-end hardware (the low-power path was emulated through `navigator.deviceMemory`).
- Screen-reader output (axe and keyboard checks only).

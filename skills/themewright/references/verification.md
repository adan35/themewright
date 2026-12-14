# Verification protocol

Evidence, not proof. Run what applies; report what ran and what didn't.

1. **Functional:** the project's own build, type-check, lint and tests. A theme change that breaks any of them is not done.
2. **Visual/a11y harness** (needs Playwright; axe-core optional but recommended):
   ```bash
   node <skill>/bin/verify.mjs --url http://localhost:5173 --themes none,glass,aurora \
     --routes /,/settings,/reports --out .themewright/runs/<runId>/evidence [--dark class:dark] [--storage-key myapp.theme]
   ```
   Per theme × light/dark × 360/390/768/1024/1440/1920 (+ a reduced-motion pass and a forced-colors screenshot): screenshot, horizontal overflow, theme applied, text contrast against the worst case of translucent/gradient/fixed decorative layers, targets < 24px (and < 44px on touch widths as a warning), keyboard focus visibility (15 tabs at 1440), infinite animations under reduced motion, axe WCAG 2.x A/AA.
   **Density / lists:** `--storage myapp.density=compact` (repeatable) sets extra localStorage before load, `--tag compact` names the screenshots, and every page with a table reports `first row y / row h` (where the first data row starts, and its height). Gate them with `--max-row-h 26 --max-first-row-y 200` (applied from `--list-min-width`, default 1024). Run this as a second pass with `--widths 1024,1366` when the app has a density switch.
   `--dark media` emulates `prefers-color-scheme`; `--dark class:dark` adds a class after load for apps with their own toggle.
3. **Look at the screenshots.** Automated checks miss weak identity, inconsistent shadows, dead space and clipped decoration. Compare each theme against its `acceptance` list.
4. **Interaction spot checks** in the real app: open a dialog/menu/drawer by keyboard and close with Esc (focus returns), submit an invalid form, select table rows, switch themes and reload (persists, no flash), pause ambient motion and reload (persists).
5. **Bounded fixing:** at most 3 rounds; re-run only the affected checks; record remaining issues in the report.

Known harness limits: pseudo-element decoration is only counted when it is `position: fixed` with px geometry or full-bleed; text over images (`url()`) is skipped and counted; contrast of anti-aliased text over blur is approximated by composited colours.

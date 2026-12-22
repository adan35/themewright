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
   `verify.mjs` looks at the page at rest: it never hovers or presses, so it cannot see a label that goes soft while the pointer is on it. Steps 3 to 5 cover that.
3. **Static motion scan** (no browser): `node <skill>/bin/frames.mjs --css src/styles/chonkpop.css` (or `--css-dir src/styles`). Fails on every rule that moves something that may hold text: a transform, a transform transition, `transition: all`, a keyframe animation, or a token that holds a transform function (`--press: translate(2px, 2px)`). Allowed to move: the switch knob, a tick or other `::before` / `::after` decoration, icons, images, and a floating layer as it opens.
4. **Label sharpness in a headed browser** (needs Playwright and a display):
   ```bash
   node <skill>/bin/frames.mjs --url http://localhost:5173 --themes chonkpop,neubrutalism \
     --storage-key myapp.theme --out .themewright/runs/<runId>/frames [--dark class:dark] [--toggle]
   ```
   Hovers and presses every control that has a label, in a headed Chromium at 100%, 125% and 150% scaling, and fails when a label's edge sharpness drops below 85% of rest in any frame, or when a transform, a filter or an opacity appears on the control or on a parent on hover or press. Rest, for a hovered label, is that label in the hovered colours with nothing moving: the tool enters the state again with the motion removed and reads every frame of it against that, so a label that changes colour on hover is judged on its sharpness alone. It must be headed: headless does not reproduce the blur. Hover and press are pinned through the DevTools protocol while frames are taken, because newer Chromium (seen on 159) lets go of them at every screenshot; the run stops if a state is lost all the same. Clicks are swallowed, so nothing is submitted, opened or deleted; the only other thing it does to the page is to end colour transitions as soon as a state begins, so that no frame is caught halfway through a colour change. `--toggle` also flips `aria-pressed` toggles to read a toggle that is on while it is held down. Look at the saved frames of every failure. Where there is no display (CI), report that this step did not run; never report it as passed.
5. **The app's own motion.** The two harnesses see the page as built; the app's own utilities are what the first Chonkpop fix missed. List them for the app, then cancel each one under the theme or keep it on purpose and say why:
   - hover lifts on things that hold text: `hover:-translate-y-*` on buttons, cards, stat tiles and panels, and lifts that wait on a parent row's hover (`group-hover:-translate-y-*`, where the card that moves need not be under the pointer);
   - press shrinks: `active:scale-*`, a `scale(.97)` press, a press token that translates the control;
   - a brightness filter on a hovered button, and transform or filter transitions on text controls.

   Match them by class name or attribute so that components added later are covered too, and set `transform: none` on the state itself. A theme stylesheet alone is not enough when the app's rule has the last word. Then run step 4.
6. **Look at the screenshots.** Automated checks miss weak identity, inconsistent shadows, dead space and clipped decoration. Compare each theme against its `acceptance` list.
7. **Interaction spot checks** in the real app: open a dialog/menu/drawer by keyboard and close with Esc (focus returns), submit an invalid form, select table rows, switch themes and reload (persists, no flash), pause ambient motion and reload (persists). Hover and hold down a toggle that is on, in light and dark: its label keeps 4.5:1 in every combination of selected, hover and pressed.
8. **Bounded fixing:** at most 3 rounds; re-run only the affected checks; record remaining issues in the report.

Known harness limits: pseudo-element decoration is only counted when it is `position: fixed` with px geometry or full-bleed; text over images (`url()`) is skipped and counted; contrast of anti-aliased text over blur is approximated by composited colours. `frames.mjs` reads each label's own crop: a frame or shadow that sits within 2px of the text counts as part of it; a label behind which something animates, or a state Chromium hands back unpainted, is reported as not judged rather than guessed; a control that leaves the viewport, or a label that moves out of its crop, fails as such. The loss is not the same for every label (the old Chonkpop's read 65–82% of rest at 100%; the old Glass and Aurora's, on the same press and filter, not at all), which is why a transform, a filter or an opacity fails a control on its own and the sharpness reading is the evidence of what it cost.

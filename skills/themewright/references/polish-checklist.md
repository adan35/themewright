# Polish pass checklist and field lessons

Use at the **verify** and **fix** steps, after acceptance checks pass. Each line is a defect actually found and fixed in a production multi-theme app. Check every theme × light/dark at phone and desktop widths, and in compact density if the app has it.

## Focus and rings
- [ ] Theme box-shadows list the ring variables first (`box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), <theme shadow>`), or focus uses `outline`. Glass, Soft and Metal all lost focus rings on fields and primary buttons before this.
- [ ] A custom property holding `var(--tw-ring-shadow)` resolves on `<html>` — spell ring vars per rule.
- [ ] A focused field shows **one** frame (its border turns accent), not an ink box inside a blue ring.
- [ ] Table row focus is an outline with negative offset.

## Tailwind / CSS traps
- [ ] `body { @apply bg-background }` copies any `.bg-background` theme rule onto `body`: match `[class~='bg-background']` in theme selectors.
- [ ] Theme selectors stay out of rules Tailwind `@apply`s into `body`.
- [ ] Theme specificity (`:root.theme` / `:root.theme.dark`) is intentional against the brand-scheme selectors.
- [ ] Preflight resets `text-transform` on buttons: sortable headings inherit the heading's case/tracking/weight explicitly.
- [ ] Inline-flex baseline under `flex-row-reverse` lifts right-aligned sort headings ~2px: centre them.

## Surfaces
- [ ] Sticky dialog/sheet footers use the dialog's surface, not page ground (a ground-coloured band across a dialog looks broken on gradient themes).
- [ ] Raised chips on the canvas (active tab) use a surface, not a black chip.
- [ ] Only one level of embossing/shadow: a card inside a card or dialog is flat or framed.
- [ ] Selected state shown once: if chrome/yellow/fill marks the active nav item, drop the extra side stripe.
- [ ] Ambient art is feathered at its edges so slivers between panels melt into the canvas; it is dimmed behind phone text (a full-contrast version behind text was rejected).
- [ ] Translucent controls still read as controls: fields and selects take the stronger input border on glass.

## Contrast states people forget
- [ ] Off switch knob is visible on a recessed/dark track (use muted-foreground, not surface).
- [ ] Dark dividers lifted enough to see.
- [ ] Initials on bright flat avatars are ink, not white (white was 2.5–3.7:1).
- [ ] Tabs, badges and helper text under Glass and Aurora measured on the worst-case backdrop.
- [ ] Dark brand primaries: light fill + dark label.
- [ ] Disabled is clearly off but still legible (e.g. dashed edge, no shadow) — never only opacity on a busy material.

## Layout fit
- [ ] Cards side by side end on the same line (stretch, body grows, actions on the floor); no ragged bottoms or a short card beside a tall one.
- [ ] Chips truncate inside tiles; badges don't wrap; toggle-group labels don't split.
- [ ] Stacked rows in narrow carts share the row width so boxes stay on one line under their labels.
- [ ] Page-header actions fill the row on phones; icon buttons stay square.
- [ ] Empty/error messages fit the visible table box on phones.
- [ ] Phone dialogs stack buttons with ≥10px gap (hard offset shadows must never collide).
- [ ] A fixed max page width is dropped where compact density or a full-width desktop theme wants the whole window.
- [ ] Every theme checked at 1024×768 and 1366×768 (real shop PCs), not just 1440.
- [ ] Text-size settings (e.g. 12/14/16) scale through one variable and the layout holds at all of them.

## Data screens (when the app has lists; see `data-screens.md`)
- [ ] First data row starts near the top in compact density (measured `firstRowY`, target in `contract.md`); no card-in-card frame around a table or filter row.
- [ ] Row, heading and total-row heights match the density tokens (measured `rowH`); the total row is one more row, not a taller band.
- [ ] Number boxes: one width per kind, digits right-aligned, heading right-aligned over the digits; no figure cut off.
- [ ] Currency named once in the heading where rows show digits only; mixed-currency lists keep codes.
- [ ] Pills and ghost buttons on the selected row take an ink wash, not their own dark fill.
- [ ] Search/date adornment icons are centred in short (26px) boxes.
- [ ] Native select chevron matches the custom select (size, inset, colour).
- [ ] Phone lists that became cards have a Sort control and 44px targets.

## Browser traps (state the condition in the report)
Fix the CSS ones. Swapping a control (`<datalist>`, `type="number"`) changes behaviour: do it only when the request covers forms, otherwise report it.
- [ ] An element that animates in with `transform` keyframes is centred with the CSS `translate` property (`translate: -50% -50%`), not transform utilities: the keyframes overwrite `transform` and the dialog slides in from a corner. (`translate` needs Chrome 104+.)
- [ ] No `duration-*` / `transition-duration` without an explicit `transition-property`: every property transitions, so a late size change grows from a corner.
- [ ] No native `<datalist>` inside dialogs: Chrome draws its list detached at the screen edge. Use a popover anchored under the box with arrows/Enter/Esc.
- [ ] If the app must run on old Chromium (≤ 109, e.g. Windows 8 PCs): no focus- or hover-driven `:has()` on large containers (`.grid:has(:focus)`); it froze a 1,000-row screen. Use a class or `:focus-within`.
- [ ] No `type="number"` (wheel changes values); no hard-coded `h-8`/`h-9` on fields that should follow density.

## Motion
- [ ] Press doesn't jitter neighbours (Soft: sink only, no scale).
- [ ] A spinning/rotating icon doesn't twirl on mount (sort arrow).
- [ ] Rows that flashed never replay the entrance animation.
- [ ] Ambient motion stops on hidden tab, reduced motion, user pause and low-power devices.
- [ ] Nothing animates shadows on large areas (old PCs drop frames).

## Process that worked
1. Build the theme against tokens and `data-slot` hooks only.
2. Run a dedicated critique/polish pass per theme with an optional skill (Impeccable `polish`, UI UX Pro Max checklist) and fix in small commits named by what the user sees ("Neubrutalism: one yellow chip for the active sale tab").
3. Write the before/after of a real task (e.g. a 5-item cash sale: keystrokes, time, screens) when keyboard UX is in scope; heuristic-audit with Nielsen's 10 and record what was left and why.
4. Screenshots for every theme × appearance in the report.

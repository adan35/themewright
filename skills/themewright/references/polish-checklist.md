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
- [ ] Chips truncate inside tiles; badges don't wrap; toggle-group labels don't split.
- [ ] Stacked rows in narrow carts share the row width so boxes stay on one line under their labels.
- [ ] Page-header actions fill the row on phones; icon buttons stay square.
- [ ] Empty/error messages fit the visible table box on phones.
- [ ] Phone dialogs stack buttons with ≥10px gap (hard offset shadows must never collide).
- [ ] A fixed max page width is dropped where compact density or a full-width desktop theme wants the whole window.
- [ ] Every theme checked at 1024×768 and 1366×768 (real shop PCs), not just 1440.
- [ ] Text-size settings (e.g. 12/14/16) scale through one variable and the layout holds at all of them.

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

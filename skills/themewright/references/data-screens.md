# Data screens: lists, tables and line grids (field-tested)

Load this at the **contract**, **primitives** and **fix** steps **only when the app has list or table screens** (back offices, POS, admin, reports). Skip it for marketing sites and simple forms. It continues `app-patterns.md` §6.

Two rules of scope:
- **Style what exists, never add features.** "If the app has a total row / selection bar / side panel, shape it like this." A theme run does not invent a bulk action or a new screen.
- **The numbers are a reference preset**, measured on a 1366×768 shop PC. Keep the ratios; move a value only with a reason written in `contract.md`.

## 1. The space above the list is a budget
A dense row is wasted if the first row starts halfway down the screen. Before the fix, real screens with 26px rows started their table at 139px (best) to 748px (worst); the rows were never the problem.

Measure it: `verify.mjs` reports `firstRowY` and `rowH` for the first table on each page (see `verification.md`). Write the target in `contract.md` (reference: first row within **~200px** on a 768px-tall desktop screen, in compact density).

How to win the space back, cheapest first (compact density, desktop / fine pointer only; phones keep touch sizes):
1. **One gap.** Sections above the list sit 8px apart, not 16–32px.
2. **One frame.** A card that only wraps a table or a filter row drops its own padding, border, radius, fill and shadow (`data-frame` on the card; the table keeps its frame). Never a frame inside a frame.
3. **One line of tabs.** Link tabs and pill tabs are one control-height line (26px), 13px text.
4. **One line of filters.** Stacked filter rows share one wrapping flex line (`data-slot="filter-rows"`, `gap: 6px 8px`).
5. **Fold the summary** (below).
6. Page title small, description and long help moved behind a help key or tooltip.

### Folding summary (big cards → one line)
Opt-in: only where the app already has summary cards above a list and the user's request covers layout.
Stat cards and charts above a list fold into **one control-height line that still shows every number**:

```
┌──────────────────────────────────────────────────────────────────────────┐
│ In stock 6,412   Low 38   Out 12   Expiring 9        Show stock health ⌄ │  ← 26px
└──────────────────────────────────────────────────────────────────────────┘
```

- Each item is `muted label` + `semibold tabular value`; a value that needs a look takes the warning or danger text colour. No icons, no pills.
- A button at the end says **"Show <what>" / "Hide <what>"** with `aria-expanded`, a chevron that turns, and the key chip if the app has shortcuts.
- Open/closed is remembered **per screen and per device**. Default is folded.
- While folded the full cards are **not rendered** (no hidden charts fetching or animating).
- It folds only in compact density on desktop. Comfortable density, phones and any legacy/classic theme always show the cards. With no numbers to show (loading error, no data) show the cards.
- The line is `role="group"` with a label; items never wrap (`nowrap`, overflow hidden) so the line never grows.

## 2. One line per item
- A row is one line. Secondary facts become quiet inline text or a pill on the same line, not a second line. Cells `nowrap`; the main column truncates with a title/tooltip.
- An editable line grid (cart, order, invoice lines) is also one line per item under pinned headings on wide containers (container query on the grid, `app-patterns.md` §6), with field labels visually hidden once headings show.
- **One box size per number kind** all the way down: quantity, money and percent boxes use `--w-qty`, `--w-money`, `--w-pct`, control height, digits right-aligned and tabular. Headings sit right-aligned over the digits with the same right padding as the box, so a column reads as one ruled column. A box too narrow for its figure (a price cut off at 45px) is a defect.
- After the last box in a line, Enter returns to the search box so the next item can be typed at once (if the app has that flow).

## 3. Currency once, digits in rows
- In dense rows show **digits only**; name the currency **once in the column heading**: `Total (PKR)`.
- Keep the code in rows when the list holds more than one currency, when there are no rows yet, on phones/cards, and in comfortable density.
- The **total row** and standalone figures (tiles, dialogs, receipts) keep the currency.
- This is display only: never re-round or re-format the amount the server sent.

## 4. Total row
- A `tfoot` row is **one more row**: same height and padding as body rows, bold figures, a firm top rule.
- It follows the columns: hidden, moved or resized columns move their total with them.
- Label it in the main column ("Total"). Total only what adds up (amounts, counts of bills); never units of different items or distinct customers.
- The total covers **all pages of the filtered list, not the visible page**. If the app can only sum the visible page, label it "This page".
- On phones, where the table is cards, show the same totals as a small box under the list.

## 5. Phones: cards, not squeezed tables
Opt-in per table, and only when the request covers phone layout; otherwise report it as a finding.
- Below the width where columns stop fitting, a list shows **one card per row**: main text + status pill on the first line, two or three labelled facts below, actions as one trailing button or a tap on the card.
- Heading sort is gone on cards, so a **"Sort by" select** takes its place. An open column-filter row switches back to the table (filters need columns).
- Opt in per table (wide report tables with many numeric columns scroll sideways instead).
- 44px targets and 16px inputs on phones regardless of density.

## 6. Working on many rows
If the app has row ticking:
- Tick with the box, Space, Shift+↑↓ or Ctrl+A (`app-patterns.md` §6). Ticked rows and the keyboard row use the **same single selection colour**.
- A **selection bar** replaces the filter line while rows are ticked: "N selected" + the few bulk actions + Clear. It takes the selection colour, not the primary colour.
- A bulk action opens a **preview** ("38 products will change: Category → Syrups") with a required reason when the app audits changes, then applies once.

## 7. Detail beside the list
If the app edits a record in a dialog:
- In compact density on wide screens, the edit form can open as a **panel beside the list** (reference 520px, right edge, full height) so the list stays readable and the next row is one key away.
- The panel is flat against the edge: no shadow on the docked sides, a lighter unblurred scrim or none. Title bar and footer stick; fields scroll.
- Previous / Next record controls in the title bar (with their keys), asking before dropping unsaved typing.
- Below ~1180px it falls back to the app's normal form surface.

## 8. Badges and row furniture
- **One house pill** for every row badge: fully rounded, `px-2 py-0.5`, 12px, icon + word, tone wash fill. Never a bordered uppercase chip beside it. Each meaning gets its own tone that does not collide with existing ones (e.g. low = amber, expiry = orange, out = red, a new one = violet).
- On the selected (accent/yellow) row, pills and ghost buttons drop their own fill for an **ink wash** (`ink / 8%` fill, `ink / 35%` edge); otherwise a dark-theme pill becomes a dark blob under ink text.
- Row icon buttons fit the row: 24px in a 26px row (the WCAG 2.2 minimum target), tooltip = accessible name.
- Thin column rules (`th + th, td + td { border-left: 1px solid }`) in compact density; none in comfortable.
- Adornment icons in short boxes (search, date) are centred with flex or `top: 50%; translate: 0 -50%`, never a fixed `top` that was tuned for a 40px box.

## 9. Design lessons before adding to a data screen
Use these when the request touches what a screen shows, and in audits:
1. **A filter on the existing list beats a new page.** A new view of products is a filter on Products.
2. **A record-level flag belongs in the record's form too**, not only in a row menu.
3. **No field that repeats existing data.** Check what the record already holds.
4. **Same action, same key, same place** on every screen (history, new, search, export, print).
5. **A new mark shows everywhere the record shows**: lists, detail, reports, exports.
6. **Understood in three seconds:** one line per item, plain words, the running total always visible, no help text on the working surface.

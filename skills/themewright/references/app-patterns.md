# Premium app patterns (field-tested)

Load this at the **primitives** and **implement** steps. These are the patterns that made a production React + Tailwind + shadcn point-of-sale app (web, desktop and phone, offline-capable, six themes) look clean, calm and expensive in daily use. Themes change materials; these patterns are the measured product underneath every theme. Adapt names to the app's stack; keep the behaviour.

## 1. Appearance is four independent axes
| Axis | Values | Where it lives |
|---|---|---|
| Light / dark | light · dark · system | the app's dark class (next-themes etc.) |
| Material (the theme) | none · glass · soft · aurora · metal · brutal · … | one class or `data-tw-theme` on `<html>` |
| Density | comfortable · compact | `data-density` on `<html>` |
| Brand scheme | the shop's/tenant's accent | `data-scheme` on `<html>`; swaps only `--primary`, `--ring`, `--accent`, `--sidebar-accent` |

- All four sit on `<html>` so portals inherit them. One boot script in `<head>` sets **all four before first paint** (saved device choice → else the organisation's default → else system). Missing one axis is a visible flash (e.g. dark set only after React runs → light flashes under a dark glass theme).
- A theme that brings its own palette outranks the brand scheme by specificity (`:root.brutal` beats `html[data-scheme]`); themes that don't (Glass, Soft, Aurora, Metal) leave brand tokens alone so actions keep the brand colour.
- A theme limited to one appearance (a light-only desktop theme) is forced in the boot script and the provider, not just in CSS.
- Device-level choice, organisation-level default and an admin switch that can bar a theme are three different things; store them separately.
- Each theme owns exactly one style file and one registration file. Shared lists (picker tiles, boot-script regex, imports, settings keys) name every theme from the start with `ready: false` until its file ships, so parallel theme work never edits the same lines.

## 2. Token architecture
- Colour tokens are **alpha-free HSL triplets** used as `hsl(var(--x) / a)`. Alpha-bearing material values go in theme-prefixed variables (`--glass-pane`, `--nb-off`).
- **Depth is a token too.** Map every shadow utility to a variable (`shadow-sm → var(--elev-sm)` … plus `--elev-card`, `--elev-field`, `--elev-pressed`). A material restyles all depth by setting variables, never by editing components. "No shadow" is `0 0 #0000`, never `none`, because it sits in a comma list with the focus ring.
- **Size is a token too** (density): `--ctl-h`, `--ctl-h-sm`, `--ctl-px`, `--ctl-py`, `--btn-px`, `--head-h`, `--row-h`, `--cell-px`, `--fs`, `--stack-gap`, `--avatar-sm`, and **one width per number kind**: `--w-qty`, `--w-money`, `--w-pct`, so number boxes line up down a column. Comfortable values equal the old fixed sizes, so the default look never moves.
- Every shared primitive carries hooks themes can target without classes: `data-slot="button|input|select-trigger|data-table|nav-item|nav-group|palette-trigger"`, `data-variant`, `data-size`, `data-shell="sidebar|topbar|brand|user"`, `data-dialog-header|footer|close|overlay`, `data-page-content`. Themes select on these, never on utility class soup.
- Semantic colours `success`, `warning`, `destructive` each have a `-foreground`. Status and chart palettes are **fixed roles** (`--series-1..8`, `--status-good|warning|serious|critical`, `--chart-grid`, `--chart-axis`), declared for light and dark explicitly, never auto-inverted. Series order is fixed (order is the colour-blind-safety mechanism). A sequential ramp is the accent at rising alpha.
- Field edges (`--input`) are measured at **3:1 against page and card** so an empty box is visible; hairlines (`--border`) can be quieter.

## 3. Type
- One variable UI face with optical sizes (Inter class), self-hosted, Latin subsets only, system fallback kept for other scripts. `font-optical-sizing: auto`.
- Size-specific leading **and tracking**: small text slightly open (+0.004em at 12px), large text tighter (−0.011em at 16px → −0.032em at 48px).
- Labels, table headings and nav groups in **sentence case**, semibold, muted — not small tracked capitals (exception: compact table headings, see §6). Print layouts untouched.
- One page title style (28/32, tight), one section label style (13px semibold muted). Every main screen starts with the same header.
- `tabular-nums` on every figure: tables, tiles, totals, number boxes.
- Long figures in a fixed-width tile shrink with the tile (`container-type: inline-size` + `font-size: clamp(0.875rem, <100/(0.62·chars)>cqi, 1.5rem)`) instead of spilling.

## 4. Controls
- **One field look.** Input, native select and textarea share one class set: same edge, fill, padding, text size, focus ring, disabled and invalid. Replace every hand-copied variant (the field audit found 17; some had no focus ring).
- **Invalid:** red edge *and* red focus ring (state survives focus); the label stays in ink; the message under the field says what is wrong (`aria-invalid` + `aria-describedby`).
- **Button `loading`:** spinner centred over the label, label kept invisible so width never changes, clicks blocked, `aria-busy`.
- Press feedback: colour and shadow at 150ms; a control that holds text never scales, and never travels by a transform (text never rides a moving layer, see the quality contract's Motion line: the label blurs). A theme with physical depth shows the press in its depth: Soft sinks in, the Brutal shadow goes, a Chonkpop button goes down into its shadow by `top` / `left`. Reduced motion keeps colour only.
- **Number boxes:** text input with `inputmode="decimal"` (never `type="number"`: the wheel changes it), token width, right-aligned tabular digits, text selected on focus so typing replaces it, Enter moves to the next box like Tab. Pass the typed text on; the server parses and rounds money.
- Icon-only actions in dense rows: compact square button with a tooltip that is also its accessible name.
- Badges never wrap or squeeze (`whitespace-nowrap shrink-0`); badges are labels, not controls — they never wear a control's frame or shadow.
- Toggle groups never split a label; tile pickers and plain button rows (role radio/tablist/toolbar) move with arrow keys, Enter/Space picks.
- Native selects stay native for keyboard and phone speed; rich comboboxes only where search is needed.

## 5. Page anatomy
- **Page header:** title + one-line muted description + right-aligned actions. On phones the actions share the row under the title and each grows, so a wrapped primary never sits alone at half width. Icon buttons stay icon-sized.
- **Filter row:** one card, one row on desktop; below md only the search stays and the rest opens from a Filters button showing a count of non-default filters, so the first data row is visible without scrolling.
- **Cards in a row end on one line.** Cards that sit side by side share their top and bottom edge (grid `align-items: stretch`, each card a column flexbox). The body grows (a chart or list takes the extra height); the last block (actions, footer link) sits on the card's floor (`margin-top: auto`). A ragged bottom edge between neighbours reads as broken, more so with hard frames and offset shadows. When the row stacks into one column each card returns to its own height.
- **Stat tile:** calm card, hairline border, label + figure + optional hint; when the whole tile is a link, hover shows in its shadow or border, never in a lift (the label and the figure would blur). Count-up animation for **counts only**; money is shown verbatim as the app sent it.
- **Status badge:** tone colour always paired with an icon and a word. Dark mode: lighter text + stronger wash.
- **Meters** (stock vs minimum): slim bar + status pill; quantities compared, never re-rounded.
- **Empty state:** quiet layered-ring icon, title, one sentence, one action; eases in, icon bobs gently (off for errors and under reduced motion). **Error state:** same shape with Retry; with no connection it says "you're offline" instead of "something went wrong".
- **Save bar:** idle = two quiet buttons at the form's end; once dirty it pins to the bottom (`sticky bottom-3`, card, blur, shadow) with "You have unsaved changes" as a `role="status"`. A long form never hides Save.
- **Loading:** skeletons reserve the final size; a background refetch dims rows instead of replacing them; tables hold their height and columns while loading.

## 6. Data tables (the quietest, most-used surface)
- **Sticky headings in every theme:** bold ink on a solid band with a firm rule (`box-shadow: inset 0 -2px 0 var(--border)` — collapsed borders scroll away). When the table fits and the page scrolls, headings stick under the top bar (`top: var(--page-head-top)`); a wider table, or one in a dialog, scrolls in its own box with headings stuck to its top. Print previews keep printed headings.
- Sortable right-aligned headings align with plain ones (vertically centre the sort button; one arrow that rotates on direction change).
- Numbers right-aligned, tabular; money as sent, currency named once in the heading.
- Row entrance: 200ms fade + 4px rise on mount only; a row that just changed gets a soft accent **flash** (primary at 16% → transparent) and never replays the entrance.
- Keyboard: rows are a list (↑↓, Home/End), Enter opens, Space ticks, Shift+↑↓ ticks while moving, Ctrl+A ticks the page, Esc clears. Row focus is an **outline with negative offset**, not a ring (a ring on `<tr>` paints under cell backgrounds). The keyboard-selected row uses one strong selection colour in every theme.
- Per-person layout: hide, reorder, resize (drag + Alt+←/→) columns from a Columns control at the heading row's end; the main column can move but never hide; Reset appears only after a change; saved per person. On phones these controls become a labelled bar above the table and open as a bottom sheet.
- Optional filter row under the headings (opens from a Filter button or a key), debounced, server-side for paged lists.
- Empty/error message inside a table sizes to the visible box (`container-type: inline-size` on the wrapper), not to a wide table.
- **Compact density** (opt-in; the recommended default for new data-heavy back offices): 26px rows on a 24px heading band, 13px text, `nowrap` cells, thin column rules, 11px uppercase 700 headings with 0.04em tracking, 24px row icon buttons, 8px page gutter, no page max-width. Full preset in §13; list-screen recipes (space above the list, folding summary, total row, phone cards) in `data-screens.md`.
- Complex editable line grids use **container queries on the grid itself**, not viewport breakpoints: stacked card (narrow) → two-row card (medium) → one line under pinned headings (wide), with field labels visually hidden once headings show.

## 7. Overlays and forms
- Dialog/sheet: left-aligned header with room for a 32px close target (48px on touch), footer gap between stacked phone buttons, rounded at every width, title leading that doesn't clip a wrapped line.
- **Form surface choice** (one setting, `data-form-style`): `box` (classic dialog) · `page` (full page, centred 60rem column, "Esc" label on close) · `panel` (40rem right side panel, page visible) · `window` (wide centred, as tall as its fields). In all three, title bar and footer are sticky while fields scroll; on phones the form fills the screen and footer buttons share one row. Panels and windows get a lighter, unblurred scrim so the page behind stays readable. A wide form turns 2-column grids of plain fields into 3 columns.
- Close button last in DOM (focus lands on the first field) but shown first visually.
- Every window opened by a key returns focus where it was.
- Confirm dialogs: a safe question confirms on Enter; a destructive Delete opened by pressing Delete confirms on Delete/Enter; other destructive questions (Void, Cancel order) open on Cancel.
- Undo beats confirm for cheap reversible actions ("Removed X. Undo"). Warn before leaving unfinished work.

## 8. Shell
- Sidebar: resizable by dragging its edge (e.g. 160–420px, saved per device), snaps to an icon rail when dragged narrow, keyboard-resizable (arrows, Home/double-click reset). Compact density: 26px rows, 13px text, icons hidden, tight uppercase group labels, 34px top bar.
- **Frosted top bar** (`.material`): background at 72% + `blur(18px) saturate(1.6)`; solid under `prefers-reduced-transparency` or without `backdrop-filter` support.
- Phone: bottom tab bar, dvh-correct heights (`--visible-h` on iOS Safari), safe-area padding in native shells (`env(safe-area-inset-*)`) including fixed sheets and bars. Drop non-essential top-bar items on phones (theme switch lives in Settings) so the name has room.
- Keyboard-first apps (behaviour lives in the separate `keyboard-first` skill; a theme only styles it and never adds key handlers): a slim "keys on this page" strip; header buttons show their key as a chip (`[data-key-chip]::after { content: attr(data-key-chip) }`); the main submit shows its key (e.g. Ctrl+Enter). Hidden where there is no keyboard.

## 9. Motion (restrained, satisfying)
- Each theme opens its overlays its own way: `motion-signatures.md`. Ready-made interactions (busy button, undo toast, hold to delete, sheet, palette, gliding tabs): the `motion` skill's kit.
- UI transitions 150–240ms; entrances = fade + small rise (4–8px) or `zoom-in-95`; never on scroll.
- Stagger short lists 40ms apart, mount-only, **capped** (items past ~8 mount settled; appended rows appear immediately).
- Count-ups use a critically damped spring (no overshoot) that starts from the number on screen, so mid-count updates redirect smoothly. Screen readers get the final value once.
- Small delights only where they confirm something: check mark `pop-in`, live-status dot ring (transform+opacity), skeleton shimmer, empty-state float.
- Global safety net: `prefers-reduced-motion` → all CSS animations/transitions ~0ms, and the JS motion library set to respect the user setting.
- Ambient backgrounds: fixed layer, transform/opacity only, ≥60s loop, paused while the tab is hidden (`visibilitychange` → `data-hidden`), by a persisted user switch, under reduced motion, and on low-power devices.

## 10. Performance tiers
- Boot script adds a low-power class when `navigator.deviceMemory ≤ 4` or `hardwareConcurrency ≤ 2`: same look, no blur, no ambient motion.
- One blur per stack (a pane inside a pane is a tint). Don't blur over a moving layer. Pre-render complex ambient art to a small WebP instead of live filters.
- Fonts self-hosted, subset, `font-display: swap`; works offline.

## 11. Browser surfaces (cheap, very visible polish)
- `::selection` in the accent at ~22%; `caret-color` accent.
- Slim rounded scrollbars on fine pointers only (10px, 3px transparent border, thumb at 22% ink → accent on hover, no arrow buttons); touch keeps native overlay bars. Use `scrollbar-width/color` only as the non-WebKit fallback (Chrome ignores `::-webkit-scrollbar` once they are set).
- `color-scheme: dark` in dark so native controls match.

## 12. Dark mode that looks expensive
- Neutral graphite, not navy, not pure black: page 7% < sidebar 8.5% < card 10% < popover 12% lightness, soft borders at ~17%.
- Brand colour only on actions and the active nav item.
- Dark primaries are **light accent + dark ink label** (white on mid-tone and mid-tone text on near-black both miss AA).
- Shadows can't show on black: use lit top edges, lighter frames or a darker well instead.

## 13. Compact preset (reference values)
One attribute, `data-density="compact"` on `<html>`, changes these tokens. Comfortable equals the app's old fixed sizes, so nothing moves for people who never switch. Compact applies on desktop / fine pointers; phones keep touch sizes; a legacy theme that draws its own dense grids opts out (`:root[data-density='compact']:not(.classic)`).

| Token | Comfortable | Compact | Used by |
|---|---|---|---|
| `--ctl-h` / `--ctl-h-sm` | 40 / 36 | **26 / 26** | inputs, selects, buttons, tab lines |
| `--ctl-px` / `--ctl-py` | 12 / 8 | 6 / 0 | field padding |
| `--btn-px` | 16 | 9 | button side padding |
| `--head-h` | 40 | **24** | table heading band |
| `--row-h` | app's (auto or 40–48) | **26** | table body and total rows |
| `--cell-px` | 12 | 8 | table cell side padding |
| `--fs` | 14 | **13** | text in rows, boxes, buttons |
| `--stack-gap` | 12 | 6 | toolbar / table / pager stack |
| `--avatar-sm` | 32 | 20 | thumbnail in a row |
| `--w-qty` / `--w-money` / `--w-pct` | 88 / 120 / 64 | **64 / 84 / 52** | number boxes, one width per kind |
| sidebar | app's | 164, 26px rows, 13px, no icons, 10.5px bold group labels | shell |
| top bar | app's | 34 | shell (`--page-head-top: 34px` for sticky headings) |
| page gutter | app's | 8, no max width | `[data-page-content]` |
| table headings | sentence case | 11px, 700, uppercase, 0.04em | the one place capitals are right |

Rules that keep compact calm instead of cramped:
- Only padding, height and text size move. A caller's explicit height still wins; nothing is scaled with `zoom` or `transform`.
- Line-height 1.25 in rows and boxes; tabular figures; numbers right-aligned.
- The keyboard row has one strong selection colour with its own ink (`--row-sel`, `--row-sel-foreground`), the same in every theme.
- A native `<select>` drops the browser arrow and draws the same 16px chevron at the same inset as the custom select, so the two read as one control.
- Density is its own setting (a per-device choice, plus an organisation default if the app stores one; mirrored to storage for the boot script). It is never tied to a theme, though a theme may recommend one (Neubrutalism + Compact is the reference pairing).

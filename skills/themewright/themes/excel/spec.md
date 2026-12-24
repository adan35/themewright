# Excel — implementation spec (v1.1.0)

Load this when implementing or improving the Excel theme. `theme.json` is the summary; this file is the build sheet.

This theme makes a whole app *look* like a worksheet. If the user wants a working spreadsheet (editing cells, formulas, reading `.xlsx`), that is the separate **sheet-view** skill; the two fit together (see below). The theme is an independent design and is not affiliated with Microsoft: never add its logos, product icons or font files.

## Design intent
People who live in spreadsheets trust lines, alignment and density. Gridlines carry the structure, so cards, shadows and round corners are not needed. Green is scarce on purpose: after the title band green fills only answer "what is selected?" and "what is the main action?"; links and positive status may use green text.

## Tokens (ThemeWright vocabulary)
| Token | Light | Dark |
|---|---|---|
| `--th-bg` (chrome) | `#F3F3F3` | `#1F1F1F` |
| `--th-surface` (cell) | `#FFFFFF` | `#292929` |
| `--th-surface-2` (hover, wells) | `#EDEDED` | `#383838` |
| `--th-text` / `--th-muted` | `#242424` / `#595959` | `#F0F0F0` / `#B8B8B8` |
| `--th-border` (fields) | `#8A8A8A` | `#8A8A8A` |
| `--th-rule`, `--xl-grid` (gridline) | `#D4D4D4` | `#454545` |
| `--xl-head` / `--xl-head-text` (headings) | `#F0F0F0` / `#444444` | `#333333` / `#D0D0D0` |
| `--xl-band` (title band) | `#107C41` | `#0E5C32` |
| `--th-accent` / `--th-accent-text` | `#107C41` / `#FFFFFF` | `#4CC38A` / `#0B2416` |
| `--th-select-bg` / `--th-select-text` | `#DDF1E5` / `#1B1B1B` | `#1D4A33` / `#FFFFFF` |
| `--th-danger` / `--th-success` / `--th-warning` | `#B3261E` / `#0F6B39` / `#8A4B00` | `#FF9A90` / `#6FD6A3` / `#F5B65C` |
| `--th-chart-1` / `--th-chart-2` | `#4472C4` / `#C55A11` | `#7FA3E6` / `#F0935A` |

Store them in the app's own format (HSL triplets in the fixture). Corners 2px (dialogs 4px, grid 0). Type: `'Aptos Narrow', Aptos, Calibri, Carlito, 'Segoe UI', system-ui`. These are system fonts; Carlito has Calibri's widths, so columns keep their size on Linux.

## Components
- **Title band**: the top bar, full green, no border. Ghost buttons are white; search and selects stay cells (white in light; dark gray with a light border in dark); the focus ring inside the band is white.
- **Table**: 1px gridlines between rows *and* columns, in comfortable density too. Headings gray, centered, regular weight, sentence case. Numbers right, text left.
- **Selection**: `outline: 2px solid` with `outline-offset: -2px` on the row or cell (a border would move the layout), pale green fill, and a 7px square with a cell-colored edge at the bottom right. Headings get a 2px green lower edge while something is selected.
- **Status**: colored semibold text with its dot. No pill, no fill.
- **Summary cards**: neighbouring cells. No gap; they share their gridline (`margin: -1px 0 0 -1px`).
- **Buttons**: flat. Primary green, secondary white with a gray border, ghost with a gray hover. Only one primary per view.
- **Toggles (segments)**: ribbon buttons; on = pale green with a green 1px frame.
- **Tabs**: sheet tabs; current = green bold label over a 3px green line.
- **Fields**: 1px gray border, focus = green frame.
- **Navigation**: gray strip like the row headings; current = white cell, 3px green edge, green label.
- **Charts**: blue, then orange. Green is reserved for the selection.
- **Dialogs, menus, toasts**: white, 1px gridline, one soft shadow. The only shadows in the theme.
- **App already has a status bar?** Gray strip, 12px text, totals on the right. Do not add one.

## Density
Pairs best with compact density (`app-patterns.md` §13: 26px rows, 13px text). Density stays the app's own setting: recommend compact, never switch it from the theme. Phones keep touch sizes and list cards.

## With `<sheet-view>`
Set its tokens on the element, not on `:root`, because the component has its own defaults:
```css
[data-tw-theme='excel'] sheet-view { --sheet-primary: #107c41; --sheet-primary-solid: #107c41; --sheet-focus: #107c41; --sheet-primary-soft: #ddf1e5; --sheet-primary-soft-ink: #0e5c32; }
```
Give dark its own values. The full set is in the reference stylesheet.

## Fallbacks
- Forced colors: shadows off, selection outline and current page in `Highlight`.
- Without `:has()` only the green heading edge is missing.
- Reduced motion: no transitions. Nothing in this theme moves anyway.

## Reference implementation
`fixture/themes/excel.css` in the ThemeWright repository.

## Overlay motion
Overlays appear at once. Tokens `--th-enter-dur`, `--th-enter-ease`, `--th-enter-y`, `--th-enter-scale`; every theme leaves in 120ms. All themes side by side: `references/motion-signatures.md`.

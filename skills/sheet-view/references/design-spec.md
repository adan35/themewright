# Design: tokens, measures, parts, keys

The bundle already draws all of this. Use this file to restyle the element, to check a screen against the design, or to draw the same view natively where no web view is possible.

Contents: [Tokens](#tokens) · [Fonts](#fonts) · [Measures](#measures) · [Parts and their states](#parts-and-their-states) · [Mouse and touch](#mouse-and-touch) · [Keyboard](#keyboard) · [Accessibility](#accessibility) · [Differences from MyDocs](#differences-from-mydocs)

## Tokens

Set any of them on `sheet-view` (or an ancestor) in the page's CSS. Other page CSS does not reach inside. A value set once applies to both themes, so give dark its own: `.dark sheet-view { --sheet-primary: #5eead4 }`.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--sheet-canvas` | `#ffffff` | `#1c1d21` | Grid, menus, inputs |
| `--sheet-surface` | `#f6f5f4` | `#26272c` | Hovered headers |
| `--sheet-surface-soft` | `#fafaf9` | `#212226` | Headers, tab bar, stats bar |
| `--sheet-hairline` | `#e5e3df` | `#2f3137` | Header and panel borders, separators |
| `--sheet-hairline-soft` | `#ede9e4` | `#282a2f` | Cell borders |
| `--sheet-hairline-strong` | `#c8c4be` | `#474a52` | Input and button borders |
| `--sheet-ink` | `#1a1a1a` | `#ececef` | Cell text |
| `--sheet-charcoal` | `#37352f` | `#d4d6db` | Menu text |
| `--sheet-slate` | `#5d5b54` | `#a9acb4` | Secondary text |
| `--sheet-selection` | `rgba(35, 131, 226, 0.16)` | `rgba(154, 140, 255, 0.28)` | Selected text |
| `--sheet-steel` | `#6f6d68` | `#92959e` | Header text, icons, hints |
| `--sheet-stone` | `#a4a097` | `#6f727b` | Placeholder marks |
| `--sheet-primary` | `#5645d4` | `#9a8cff` | Active cell outline, drop line, focused input |
| `--sheet-primary-pressed` | `#4534b3` | `#8677fa` | Pressed accent |
| `--sheet-on-primary` | `#ffffff` | `#ffffff` | Text on accent |
| `--sheet-primary-solid` | `#5645d4` | `#6352e0` | Primary button |
| `--sheet-primary-solid-pressed` | `#4534b3` | `#5544cf` | Primary button, hover |
| `--sheet-danger-solid` | `#e03131` | `#c92a2a` | Delete button |
| `--sheet-primary-soft` | `#e6e0f5` | `#2e2a55` | Selected range, headers of the selection |
| `--sheet-primary-soft-ink` | `#391c57` | `#dcd6ff` | Text on that |
| `--sheet-warning` | `#b84c00` | `#f29a52` | Not-recalculated corner and note |
| `--sheet-danger` | `#e03131` | `#f37b7b` | Delete in menus, errors |
| `--sheet-danger-soft` | `#fde0ec` | `#3d2228` | Error background |
| `--sheet-hover` | `rgba(55, 53, 47, 0.06)` | `rgba(255, 255, 255, 0.05)` | Hovered button or menu item |
| `--sheet-active` | `rgba(55, 53, 47, 0.1)` | `rgba(255, 255, 255, 0.09)` | Pressed toggle |
| `--sheet-focus` | `#5645d4` | `#a99dff` | Keyboard focus ring |
| `--sheet-shadow-3` | `rgba(15, 15, 15, 0.05) 0px 0px 0px 1px, rgba(15, 15, 15, 0.1) 0px 8px 24px -4px, rgba(15, 15, 15, 0.12) 0px 24px 48px -8px` | `rgba(255, 255, 255, 0.06) 0px 0px 0px 1px, rgba(0, 0, 0, 0.45) 0px 12px 32px -4px` | Menus, panels, dialogs |
| `--sheet-scrim` | `rgba(15, 15, 15, 0.4)` | `rgba(0, 0, 0, 0.6)` | Behind dialogs |
| `--sheet-dur-fast` | `100ms` | same | Hover and press |
| `--sheet-dur` | `160ms` | same | Menus opening |
| `--sheet-ease` | `cubic-bezier(0.2, 0, 0, 1)` | same | All motion |

Cell fills and text colors chosen by the user are data, not tokens: they stay the same in dark mode, and text on a fill switches to `#1f1f1f` or white, whichever reads better.

## Fonts

Interface: Inter (variable), then the system font. Formula bar and cell address: JetBrains Mono (variable), then the system monospace. The bundle has no font files. For the exact look, load both in the page, since fonts cannot be loaded from inside the element:

```js
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
```

Or use the app's fonts: `--sheet-font: 'Your Font'; --sheet-font-mono: 'Your Mono'`.

## Measures

| Part | Size |
|---|---|
| Row and column header height | 28px |
| Row number column | 48px wide |
| Column | 112px by default, 40-800px by dragging, 64-600px when fitted |
| Cell | 13px text, tabular figures, 8px side padding, 1px hairlines right and bottom |
| Header text | 12px, centered |
| Wrapped rows | 18px lines, 5px top and bottom padding |
| Active cell | 2px outline, drawn inside the cell |
| Toolbar | 40px high, 32px buttons, 16px icons (Lucide, 1.75 stroke), groups split by a 1 x 20px line |
| Formula bar | 32px input in a 41px row |
| Filter button in a header | 20px, 6px from the right edge |
| Column resize handle | 7px across the border |
| Tab | 13px text, 12px side padding, 8px corners, at most 200px wide, color as a 3px line inside the bottom edge |
| Menu item | 30px high, 14px text, 6px corners |
| Filter panel / palette | 280px / 268px wide; palette of 10 x 8 swatches, 22px each, 3px apart |
| Corners | 4 / 6 / 8 / 12px: swatches / small buttons and menu items / buttons, inputs, tabs / menus and panels |
| Touch | Buttons, inputs and menu items grow to 44px; inputs use 16px text so iOS does not zoom |

## Parts and their states

1. **Toolbar**: save state (Saved, Saving…, Not saved, Read only) · undo, redo · insert row above/below, delete row · insert column left/right, delete column, move column left/right · sort A-Z, Z-A · AutoSum, fill down, fill right · filter, freeze header row, freeze first column · fill color, text color · row height (Compact, Normal, Medium, Full). It scrolls sideways when narrow. Read only keeps only filter, freeze and row height.
2. **Formula bar**: address of the selection (`B3`, `D3:F5`), `fx`, the content of the active cell. Shows the formula, not its result.
3. **Filter chips**: one per filtered column (`C · Region: North`), "2 of 7 rows", Clear all. Only while a filter is on.
4. **Grid**: corner (select all), sticky column letters and row numbers, cells. Text left, numbers and dates right. States: active cell (outline, its headers tinted), range (tint; filled cells keep their color under it), editing (input in the cell), error value, not recalculated (orange corner), frozen rows and columns (2px edge).
5. **Filter panel**: condition (contains, equals, greater than, between, empty…) and value, search, checklist of values with counts, Select all, Clear filter, Apply.
6. **Color palette**: none, grays, 7 rows of hues, recent colors, custom color with hex field, apply to cells / entire row / entire column.
7. **Stats bar**: count, sum, average, min, max of a selected range.
8. **Sheet tabs**: add, tabs, ⋮ menu: rename, duplicate, tab color, move left/right, delete (asks first, can be undone).
9. **Menus, dialogs, toasts**: menus open at the pointer and stay on screen. Under 768px wide they are bottom sheets. Errors appear as toasts, with Retry when saving failed.

## Mouse and touch

- Drag over cells, or Shift+click, for a range. Click a row number, a letter or the corner for a row, column or everything.
- Drag a selected column letter to move the column; a line shows where it lands. Formulas and filters follow it.
- Drag a header's edge to resize, double-click it to fit.
- Double-click a cell to edit, a tab to rename it. Drag tabs to reorder.
- Right-click a row number, a column letter or a tab for its menu.

## Keyboard

Ctrl is Cmd on a Mac.

| Keys | |
|---|---|
| Arrows, Tab, Shift+Tab | Move |
| Ctrl+Arrow, Home, Ctrl+Home, PgUp, PgDn | Jump to the edge of the data, row start, A1, a page |
| Shift+Arrow, Ctrl+Shift+Arrow | Extend the selection |
| Shift+Space, Ctrl+Space, Ctrl+A | Select the row, column, everything |
| Any character | Replace the cell. Enter or F2 edits what is there |
| Enter, Tab, Esc while editing | Save and go down, save and go right, cancel |
| Delete, Backspace | Clear the selection |
| Ctrl+C, Ctrl+X, Ctrl+V | Copy, cut, paste. Formulas pasted inside the sheet shift like in Excel; other programs get the values |
| Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y | Undo, redo |
| Ctrl+D, Ctrl+R | Fill down, fill right |
| Ctrl+S | Save now (when the app stores changes) |
| Alt+Down | Filter this column |
| Alt+Shift+Left/Right | Move the column, or the tab when a tab has focus |
| Shift+F10, Menu key | Row menu, or tab menu |
| F2 on a tab | Rename |
| Left/Right in the toolbar, tabs or palette | Move between buttons |
| Esc | Clear the moving edge of the copied range. Close a menu or panel, focus goes back where it was |
| Esc, then Tab or Shift+Tab | Leave the grid |

**The page's own shortcuts**: keys the sheet uses do not reach the page. Other keys do, with `<sheet-view>` as the target. Tab moves between cells while the grid has focus, so leave the grid with Esc, then Tab or Shift+Tab.

## Accessibility

Roles: `toolbar`, `grid` with `row`, `columnheader`, `rowheader` and `gridcell`, `tablist` and `tab`, `menu`, `dialog`. Every icon button has a name and a tooltip. Dialogs keep focus inside. Motion stops under "reduce motion". axe-core finds no violations in light and dark, with the menu, filter and palette open. Not tested by hand with a screen reader.

## Differences from MyDocs

The grid, tabs, menus, filters and palette measure the same as in the app, in light and dark. On purpose different:

- AutoSum, fill and freeze buttons are in the toolbar; in MyDocs the workbook view does not show them.
- A copied range keeps a moving dashed edge until Esc, an edit or the next change, as in Excel (still when reduced motion is set).
- Each figure in the stats bar (count, sum, average, min, max) is a button that copies it.
- Esc, then Tab leaves the grid. In MyDocs, Tab never does.
- The "Ask AON" button is gone: it needs MyDocs' AI.
- The warning orange is darker in light mode (`#b84c00`, was `#dd5b00`) so that its text passes the 4.5:1 contrast rule.
- Old `.xls` files, and bold/italic/alignment (which MyDocs uses only for Markdown tables), are not included.

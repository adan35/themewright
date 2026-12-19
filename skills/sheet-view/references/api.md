# `<sheet-view>` API

Types for everything here: `dist/sheet-view.d.ts`.

## Element

| Attribute | Values |
|---|---|
| `theme` | `light` (default), `dark`, `auto` (follows the system) |
| `readonly` | No editing. Selecting, copying and filtering still work. |
| `hide` | Space-separated parts to leave out: `ribbon` `formula-bar` `stats` `tabs` |

| Property | |
|---|---|
| `workbook` | Get: the workbook as it is now. Set: opens another one and resets undo, selection and filters. Takes bare values (below). Throws `TypeError` when there is no sheet. |
| `save` | `(workbook) => void \| Promise`. Called 700 ms after the last change, one call at a time. Rejecting shows "Not saved" and Retry. Without it the toolbar shows no save state. |
| `readOnly` | Same as the attribute. |

| Method | |
|---|---|
| `openXlsx(file)` | `File`, `Blob`, `ArrayBuffer` or `Uint8Array`. Resolves to `{ notes }`: what could not be kept. Rejects on a broken file and leaves the open workbook alone. |
| `toXlsx(title?)` | A `Blob` with the `.xlsx` file. |
| `openCsv(text, name?)` | Detects comma, semicolon, tab and pipe. Plain numbers become numbers; `007`, `1.50`, dates and codes stay text, so nothing is rewritten. |
| `toCsv(sheetIndex?)` | One sheet as comma-separated text, formulas as their values. Default: the first. |
| `flush()` | Saves now what is waiting, including text still being typed in a cell. `false` means it could not be stored. |

| Event (bubbles) | `detail` |
|---|---|
| `sheet-change` | `{ workbook }` after every change, before saving |
| `sheet-select` | `{ sheet, r, c, to?, scope? }`, zero-based. With a filter on, `r` counts visible rows only. |

Opening a file or setting `workbook` calls neither `save` nor `sheet-change`; only the user's edits do. If an opened file should stay, store `sheet.workbook` yourself.

Use `save` to store and `sheet-change` to show something live (a total, an "unsaved" dot).

## Workbook

```js
{
  sheets: [{
    name: 'Sales',
    rows: [                                  // rows[r][c]
      ['Item', 'Price', 'Paid'],             // bare values: text, number, boolean, null
      ['=not a formula', 12.5, true],        // a bare string is always text
      [{ v: 0.2, fmt: '0%' }, { f: 'SUM(B2:B2)', fmt: '#,##0.00' }],
    ],
    widths: [24, 12, 8],                     // columns, in characters
    tabColor: '#4a86e8',
    format: {                                // colors only
      cells: { '1,0': { bg: '#ffe599', fg: '#1f1f1f' } },   // "row,col", zero-based
      rows: { 0: { bg: '#073763', fg: '#ffffff' } },
      cols: { 2: { bg: '#d9ead3' } },
    },
  }],
}
```

What you read back always has full cells (`{ v, f?, fmt? }`), is plain JSON and can be assigned again. Treat it as read-only: copy before changing it.

- **Dates** are Excel day numbers with a date format: `{ v: toSerial(Date.UTC(2026, 0, 31)), fmt: 'yyyy-mm-dd' }`.
- `Date` and `BigInt` values throw a `TypeError`: convert them first.
- **Record rows** (from a database) need a mapping in both directions. Keep the id in a column, because the user can sort, insert and delete rows:

```js
const fields = ['id', 'name', 'qty']
sheet.workbook = { sheets: [{ name: 'Items', rows: [fields, ...items.map((x) => fields.map((f) => x[f]))] }] }
const toItems = (wb) => {
  const [head, ...rows] = wb.sheets[0].rows
  const at = fields.map((f) => head.findIndex((c) => c?.v === f))   // columns can be moved
  return rows.filter((r) => r?.some(Boolean)).map((r) => Object.fromEntries(fields.map((f, i) => [f, r[at[i]]?.v ?? null])))
}
```

## Helpers (named exports)

`createWorkbook(input)` fills in bare values and calculates. `readXlsx(bytes)`, `writeXlsx(workbook)`, `recalculate(workbook)`, `parseInput('=A1*2')` (text as typed, to a cell), `displayValue(cell)`, `toSerial(ms)`, `fromSerial(n)`, `colName(27)` = `AB`, `addr(1, 0)` = `A2`, `parseAddr('A2')`. They also run in Node.

## Formulas

`+ - * / ^ & %`, comparisons, ranges, `$` references, other sheets (`'Q1 2026'!B4`) and:

ABS AND AVERAGE AVERAGEIF CONCAT CONCATENATE COUNT COUNTA COUNTBLANK COUNTIF FALSE IF IFERROR INT LEFT LEN LOWER MAX MID MIN MOD NOT OR PI POWER PRODUCT RIGHT ROUND ROUNDDOWN ROUNDUP SQRT SUM SUMIF TEXTJOIN TRIM TRUE UPPER

Any other function in an opened file keeps the value Excel saved, marked with an orange corner and a note in the toolbar. It is written back unchanged.

## Limits

- **Not kept from `.xlsx`** (the file opens view-only until the user chooses "Edit anyway"): charts, images, merged cells, comments, conditional formatting, validation rules, macros. Fonts, bold and borders are not shown. Old `.xls` files do not open: save them as `.xlsx` first.
- **View settings are not stored**: filters, frozen rows and columns, and widths changed by dragging last until another workbook opens.
- **Size**: only visible rows are drawn. 100,000 rows × 4 columns open in about 0.3 s and one edit takes about 0.5 s on a desktop PC, because every edit recalculates. Under 20,000 rows edits feel instant.
- **Language**: buttons and menus are in English, numbers use `1,234.50`, and the layout is left to right. The words are in `component/src/ui`.
- **One editor at a time**: there is no merging of changes from several people. The last `save` wins.
- **Browsers**: current Chrome, Edge, Firefox and Safari (needs the `popover` attribute: Chrome 114 and Safari 17; Firefox from 128).
- **Content Security Policy**: no `eval` and no network calls. Menus and cells are placed with inline `style` attributes set from script, which CSP allows.

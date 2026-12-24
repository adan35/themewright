---
name: sheet-view
description: Put a ready-made Excel-like sheet view into any web app - the real MyDocs spreadsheet UI as one <sheet-view> element that works in plain HTML, React, Vue, Svelte, Angular, Next.js, Electron, Tauri or Capacitor. Includes the grid with frozen headers, cell and range selection, formula bar and formulas, toolbar, sheet tabs with colors and a menu, column filters, sort, drag-to-move and resize columns, fill and text colors, copy/paste with a moving edge, click-to-copy totals, undo, autosave, keyboard use, light/dark and .xlsx/.csv open and save. Use it whenever the user wants an "Excel-like", "spreadsheet", "Google Sheets style", "sheet view", "editable grid/table like Excel", "open xlsx in my app" or "same sheet as MyDocs" screen, or asks to preview or edit .xlsx/.csv files inside an app, even if they do not name this skill. Not for creating a spreadsheet file as a document, and not for a simple read-only list or table.
version: 0.2.0
license: MIT
---

# Sheet view: an Excel-like sheet in any app

This is not a description to rebuild from. It is the working component: `dist/sheet-view.js`, one file with no dependencies to install. Copy it in, give it data, store what it hands back. Rebuilding a grid by hand costs days and loses the details (clipboard, filters that follow moved columns, undo, focus), so write your own only for something the element cannot do.

## What is here

| Path | Use it for |
|---|---|
| `dist/sheet-view.js` (+ `.d.ts`, `THIRD-PARTY-LICENSES.txt`) | What you ship in the app. Copy all three. About 390 KB, 130 KB gzipped. |
| `examples/index.html` | A complete page: sample data, open and download files, dark mode, saving. |
| `references/frameworks.md` | Read for React, Next.js, Vue, Nuxt, Svelte, Angular, desktop and mobile shells. |
| `references/api.md` | Read before writing the data mapping or saving: properties, events, workbook format, formulas, limits. |
| `references/design-spec.md` | Read to restyle it, to check it against the design, or to copy the look natively (Flutter, SwiftUI...). Tokens, measures, every part, every key. |
| `component/` | Full source (React + TypeScript), tests and build. Only for changing behaviour, or for a React app that wants single parts. |

## Add it to an app

1. **Find out three things from the code**: the framework, where the rows come from, and where changes must be stored. Ask only if the last one is unclear, because it decides whether work can be lost.
2. **Copy the `dist` files** to where the app keeps vendored or static code (`src/vendor/sheet-view/`, `public/`). Keep the licence file next to the bundle.
3. **Place it** in a box with a height. The element is a block, 480px high until told otherwise; `height: 100%` or `flex: 1; min-height: 0` fills a page.
4. **Load data, then connect saving:**

```html
<script type="module" src="/vendor/sheet-view.js"></script>
<sheet-view theme="auto" style="height: 70vh"></sheet-view>
<script type="module">
  const sheet = document.querySelector('sheet-view')
  sheet.workbook = {
    sheets: [{
      name: 'Orders',
      widths: [10, 24, 10, 12],
      rows: [
        ['SKU', 'Item', 'Qty', 'Total'],
        ['007', 'Desk lamp', 12, { f: 'C2*24.5', fmt: '#,##0.00' }],
      ],
    }],
  }
  // Called 700 ms after the last change. Throw (or reject) if storing failed.
  sheet.save = async (workbook) => {
    const res = await fetch('/api/orders/sheet', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(workbook),
    })
    if (!res.ok) throw new Error(`Saving failed (${res.status})`)
  }
</script>
```

   For files: `await sheet.openXlsx(file)` and `sheet.toXlsx()` give and take real `.xlsx`; `openCsv(text)` and `toCsv()` do the same for text. Opening a file shows it but stores nothing: if it should stay, store `sheet.workbook` right after.
5. **Match the app.** Connect `theme` to the app's dark mode switch. If the app has its own brand color, set the tokens from outside: `sheet-view { --sheet-primary: #0f766e; --sheet-primary-solid: #0f766e; --sheet-focus: #0f766e; --sheet-primary-soft: #d5efec; --sheet-primary-soft-ink: #134e4a }`. If the user asked for the *exact* MyDocs look, leave the tokens alone and load its fonts (`references/design-spec.md`, Fonts).
6. **Check it in the running app**, not only in the build: type in a cell, reload, and see that the change is still there. Open a menu near the edge of the screen. Try dark mode and a phone width. Press the app's own shortcuts while a cell is selected.

## Rules that protect the user's data

- **Let `save` fail loudly.** A `save` that swallows its error makes the sheet say "Saved" when nothing was stored. Rejecting shows "Not saved" with a Retry button and keeps the change.
- **Before closing or switching, `await sheet.flush()`.** It returns `false` when changes could not be stored: stay on the page and tell the user. Removing the element also saves, but nobody sees an error then.
- **Give each document its own `save`**, one that already knows the document's id (`saveFor(doc.id)`), and set it before `workbook`. The last change of the old document is often saved while the next one opens; a `save` that looks up "the current id" then writes it into the wrong document.
- **Assigning `workbook` starts over** (undo, selection, filters). Assign it when another document opens, not on each keystroke. Handing back the object you got from `sheet-change` is safe and does nothing.
- **Respect the view-only guard.** An `.xlsx` with charts, merged cells, macros or similar opens view-only with "Edit anyway", because saving would drop them. Do not bypass it; store an edited copy instead of overwriting the original file.
- **Treat what comes back as user input.** Validate it on the server like any form. Cells exported to CSV that start with `=`, `+`, `-` or `@` can run as formulas in other programs.

## Changing the component

Work in `component/`: `npm ci`, edit `src/`, `npm test`, `npm run typecheck`, `npm run build`. Never edit `dist/sheet-view.js` by hand; `node build.mjs --check` fails when it does not match the source. Then run the browser checks from the repository root: `npm run e2e:sheet`.

## When you report back

Say where the files went, where changes are stored, and what you tried in the running app. Name the limits that matter to this user (`references/api.md`, Limits), for example a formula function that is not supported.

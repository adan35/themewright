# The small things

People do not name these, they say "it just feels good". Take the ones that fit; the `motion` kit has those marked **kit** ready to paste.

## Time
- React within 100ms of a press, even if the answer takes longer. **kit** `run()`
- Show no spinner for work under 200ms, and never one that flashes: once shown it stays 400ms. **kit**
- Do the likely thing at once and undo it if the server refuses, when that is rare and cheap to undo.
- Undo beats "Are you sure?". Ask only for what cannot be undone, and then name the thing: "Delete 3 invoices". **kit** `toast({ action })`, `data-d-hold`
- Times: "2 min ago" under a day, the date after, the exact time on hover and in `<time datetime>`.

## Attention
- One primary button for each view. The second choice is quieter, not smaller.
- Return the focus to where it was after a dialog. After a delete, to the next row.
- New rows arriving while someone reads go behind a "3 new" button; they never push the text away.
- Say it where they look: "Copied" in the button, not in a corner. **kit** `data-d-copy`
- Never clear what a person typed. Not on error, not on Back, not on refresh if it was long.

## Hands
- The gap between two related targets belongs to one of them; no dead pixels in menus and lists.
- A label is part of its control. Clicking the row ticks the box.
- Dragging has a button and a key that do the same.
- Menus stay open while the pointer cuts the corner to the submenu.
- Keys: Esc closes the top layer only, Enter sends, Ctrl/⌘ Enter sends from a text area, `/` or Ctrl K searches. Show the key on the button. (`keyboard-first`)
- Numbers: paste "1.234,50 €" and it is understood.

## Eyes
- Optical over mathematical: a play triangle sits right of centre, round shapes run a little larger, text in a pill sits 1px high in some faces.
- An inner radius is the outer radius minus the gap.
- Same edge, same colour of gray, everywhere. A shadow has one light source.
- Figures that change or line up are `tabular-nums`. Units are quieter than numbers.
- Long names: truncate in the middle for files, at the end for titles, and always give the whole in a tooltip or on focus.
- Icons share one stroke width, matched to the text weight. Check the odd one out.
- Dark: photographs a little dimmer, logos with their own dark version, no pure black under text that scrolls.
- Images hold their place before they load (`width`, `height`), with a colour from the picture behind them.

## Words
- Buttons are verbs with their object: "Send invoice", never "Submit" or "OK".
- The result repeats the verb: "Invoice sent".
- One name for one thing, everywhere. The word the customer uses.
- "1 item", "2 items", "No items yet".
- Sentence case. No exclamation marks in a product people use every day.

## Browser
- `color-scheme`, `theme-color` for both appearances, a real favicon that works on dark tabs.
- `::selection`, caret and scrollbars in the product's colours, with contrast.
- Page titles that differ, deciding word first: "Invoice 1042, Ledgerly".
- `scroll-margin-top` under a sticky header; `scrollbar-gutter: stable` where a dialog would shift the page.
- Print: for anything people file, a print style that drops the chrome.

## A last look
Squint: is the first thing you see the most important one? Tab through it once. Zoom to 200%. Put in the longest name and no data. Turn on dark, then reduced motion. Read every word aloud.

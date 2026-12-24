---
name: keyboard-first
description: Make an existing app fully usable without a mouse, the way fast counter and back-office software works - one key registry with user-changeable shortcuts, a key for every action, arrow keys that move between controls, type-anywhere search, Ctrl+Enter / Esc everywhere, PgUp/PgDn paging, Previous/Next record, visible key chips and a "keys on this page" strip. Use when the user says "keyboard-first", "keyboard only", "no mouse", "shortcuts across the app", "configurable hotkeys", "arrow key navigation", or asks to audit keyboard use. A request for one single shortcut does not need the whole pipeline: add it through the registry rules only. Not a theme skill - it changes behaviour, so it runs only when asked.
version: 0.2.0
license: MIT
---

# Keyboard-first — every action has a key, and the user can see it

Field-tested on a production point-of-sale app (web, Windows desktop and Android, six themes, old 1366×768 shop PCs) whose staff came from DOS-style keyboard software. The patterns below are what made a five-item sale possible in under 20 seconds with no mouse and no lost cursor.

This skill ships with ThemeWright but is separate on purpose: **themes never add key handlers.** ThemeWright styles the visible side (focus outline, keyboard-row colour, key chips, the keys strip); this skill adds behaviour, only when the user asks.

## Non-negotiables
1. **Never change an existing shortcut or a native key behaviour silently.** List what exists first; a clash with a key users already know is the user's decision. Enter moving on instead of submitting, Esc going Back, Ctrl+A ticking rows and arrows moving between controls all change what the browser does by default, so they need the user's OK too.
2. **One registry.** Every shortcut is declared in one place with an id, context, default combo, label and description. No stray `keydown` listeners with hard-coded keys.
3. **Users can change keys** (if the app has settings). Store overrides only; defaults live in code.
4. **Typing always wins.** A plain letter or digit never fires an action while the cursor is in a text box. Shortcuts there need a modifier or a function key.
5. **Every key is visible** where it acts: a chip on the button, a row in the keys strip, a searchable list in settings.
6. **Everything stays reachable by pointer and touch.** Keys are an addition; hide key chips where there is no keyboard.
7. Say what you did not test (real target browser, desktop shell, other keyboard layouts).

## Start from the kit
`kit/keys.js` + `kit/keys.css` are the registry, ready made: no dependencies, works in any framework. Copy them in; write your own registry only if the app already has a good one (then extend that).

```js
import { createKeys } from './keys.js'
const keys = createKeys({
  load: () => JSON.parse(localStorage.getItem('keys') ?? '{}'),
  store: (changed) => localStorage.setItem('keys', JSON.stringify(changed)),   // only what the user changed
  actions: [
    { id: 'new', label: 'New order', group: 'Page', combo: { other: 'Alt+N', mac: null }, run: () => openNew() },
    { id: 'open', label: 'Open the row', group: 'List', context: 'list', combo: 'Enter', run: () => openRow() },
    { id: 'keys', label: 'Show keys', group: 'Help', combo: '?', run: () => { keys.sheet() } },
  ],
})
```

| You write | You get |
|---|---|
| `<button data-key="new">` | the key on the button, `aria-keyshortcuts`, always the user's current key. Call `keys.paint()` after rendering new ones |
| `<ul data-keys="list">` | that context is live while the focus is inside; an open `<dialog>` silences the page's keys |
| nothing | typing wins, no repeats, IME and AltGr safe; hold Ctrl (⌘) half a second and every hidden hint appears |
| `keys.sheet()` | the searchable cheat sheet, with keys that do not work here greyed |
| `keys.set(id, await keys.record(button))` | press-to-record; returns the problems (clash, browser key, plain letter) and stores nothing until there are none |
| `palette({ items: () => keys.list() })` | the command palette of the `motion` skill, fed by the same registry |

`problems(actions)` is pure: assert that it returns `[]` in the app's own tests, and validate stored keys on the server with it.

## Pipeline
1. **Inventory.** Grep every key handler (`keydown`, `onKeyDown`, hotkey libraries, `accesskey`). Write the table: action, key, where it is live, where it is declared. Note clashes and browser-reserved keys.
2. **Task baseline.** Pick the app's two or three most frequent tasks (e.g. "create an order with five lines", "enter a 20-line bill"). Do each with the keyboard only; record keystrokes, where the mouse was needed and where the cursor was lost. This is the before; repeat it at the end.
3. **Propose.** Show the user the key table (kept / new / clashes), the native behaviours that would change, and the phases you will build. **Always wait for their OK here.** An audit request stops after this step: steps 1-2 and the proposal, no edits.
4. **Build in this order** (each layer is useful alone; read `references/patterns.md`):
   1. Registry + matcher + contexts from the kit (and settings UI if the app has settings).
   2. Standard page actions and fixed form keys.
   3. Focus rules: where the cursor starts, where it returns, Enter chains.
   4. Lists: rows as a keyboard list, paging keys, Previous/Next record.
   5. Arrow navigation between controls and type-anywhere search.
   6. Visibility: key chips, keys strip, cheat sheet.
5. **Crawl.** Run the arrow-and-tab crawl (`references/patterns.md` §9) on every screen; fix traps.
6. **Report.** Before/after of the task baseline, the final key table, what was not tested.

## The short version of the rules
- Same action, same key, on every screen. History is the same key on the till and on the product list.
- Function keys and Ctrl/Alt combos for actions; plain keys only inside lists and menus.
- Enter moves forward, Esc goes back, Ctrl+Enter submits, PgUp/PgDn pages, Delete removes the row under the cursor (with Undo or a confirm), Home/End jump.
- Action keys ignore auto-repeat (`event.repeat`) and IME composition (`event.isComposing`).
- Defaults are per platform: what is a good key on Windows can type a character on macOS.
- After every action the cursor lands somewhere useful, never on `<body>`.
- A window opened by a key closes with Esc and returns the cursor to where it was.
- New keys **yield**: if a user already bound that combo, the new action starts unbound rather than stealing it.

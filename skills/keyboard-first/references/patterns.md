# Keyboard-first patterns (field-tested)

Adapt names to the app's stack. Behaviour is the contract.

## 1. The registry
`kit/keys.js` implements this section and the chips, hints and cheat sheet of §8. The contract below is for apps that keep their own registry.
```ts
type Context = 'app' | 'page' | 'list' | 'form' | ...   // where a key is live; add the app's own workspaces (an editor, a checkout, a payment window)
interface KeyAction {
  id: string            // 'page-new', 'item-history'
  context: Context
  defaultCombo: string | null   // 'F2', 'Mod+S', 'Alt+N', 'Mod+Shift+F8'; null = unbound until the user sets one
  label: string         // shown in settings and on chips
  description: string
  yieldsDefault?: boolean  // added later: if a user already uses this combo in an overlapping context, start unbound
}
```
- **Grammar:** one small, strict combo grammar shared by client and server: `[Mod+][Alt+][Shift+]Key`, where `Mod` is Ctrl on Windows/Linux and ⌘ on macOS. Reject what the grammar cannot express instead of guessing.
- **Contexts** decide clashes: two actions clash only if their contexts can be live together (`app` overlaps everything; two workspaces that are never open together do not overlap).
- **Stored value = overrides only** (`{ 'page-new': 'Alt+A' }`, `null` to unbind). Effective map = defaults + overrides, computed in one pure function used by the listener, the chips and the settings screen.
- **Per-platform defaults:** `defaultCombo` may be a map (`{ win: 'Alt+N', mac: null }`). On macOS leave Alt/Option defaults unbound or pick a ⌘ combo (see §2).
- Every action key ignores `event.repeat` and `event.isComposing`. Set `aria-keyshortcuts` on the control an action presses.
- **One listener per context owner** (app shell, a workspace screen, a dialog), all matching through the same function. A handler that acts calls `preventDefault()`; an action whose target is missing or disabled does nothing and lets the key through.
- **Settings screen:** searchable list grouped by context, press-to-record, live clash message naming the other action, "Changed" and "Problems" filters, reset one / reset all, and a read-only list of fixed keys (Enter, Esc, arrows…). If the organisation can set keys for everyone, a device may not silently diverge.

## 2. Keys you must not take
| Avoid | Why |
|---|---|
| Ctrl+W, Ctrl+T, Ctrl+N, Ctrl+Tab, Ctrl+L, F5, F11, F12, Ctrl+Shift+I | browser owns them (a desktop shell can free some) |
| F6, Alt+D, Alt+E, Alt+F | browser address bar / menus on Windows |
| F1 | help, on most platforms; use it for help or leave it |
| F10, Alt alone | menu bar on Windows; usable inside a kiosk/desktop shell, risky in a browser tab |
| Alt+Shift, Ctrl+Shift alone | switch keyboard layout on Windows (matters for bilingual users) |
| Ctrl+Alt+letter | equals AltGr on many layouts; types characters |
| Option+letter / digit on macOS | types characters or starts a dead key (Option+N, Option+I); Ctrl+Option is VoiceOver |
| Alt+S, Alt+H, Alt+B, Alt+T in Firefox (Windows/Linux) | open browser menus; test in the target browser |
| Plain letters / digits | they are typing; allowed only inside a list or menu with no text box. WCAG 2.1.4: any single-character shortcut must be remappable or possible to turn off |
| Ctrl+C / V / X / A / Z in text boxes | editing keys |
Also check the app's own menus and any legacy profile users already know before picking a key. In parallel work, check every open branch: shortcut clashes are the classic merge accident.

## 3. Standard page actions (same key on every screen)
| Action | Reference key | Finds |
|---|---|---|
| New | Alt+N | the page header's "new" button |
| Search | Alt+S (and type-anywhere) | the page's search box |
| Save | Ctrl+S | the form's or page's save button |
| Import / Export / Print | Alt+I / Alt+X / Alt+P | header buttons |
| Go to main screens | Alt+1…9, Alt+0 | fixed per screen, not per menu position |
| Focus the menu | Alt+M (toggles back) | sidebar |
| Command palette | Ctrl+K | everything, by name |
These are Windows/Linux reference keys from a Chromium-only deployment; on macOS and in Firefox pick per-platform defaults (§2). Mark the target with a data attribute (`data-page-key="new"`) so a page gets the key for free by rendering the standard header. A page may override the handler, never the key.

Fixed (not remappable) form keys: **Ctrl+Enter** submits the focused form or the open window's main button (never a destructive one); **Esc** cancels a form, closes a window, or goes Back on a page with no form; unsaved typing asks first, with the cursor on "Keep editing".

## 4. Where the cursor is
- A screen opened by a key puts the cursor in its first useful box (search on a list, first empty field on a form).
- A window returns focus to where it was opened from. After a save, focus the next thing the user does (the next line, "Back to list", the search box).
- **Enter chain** (only in line-entry grids the user approved; it replaces Enter's implicit form submit there, nowhere else): in line entry, Enter moves search → quantity → next box → back to search, selecting the box's text so typing replaces it. Enter on the last box of the last line returns to search.
- Refused save: focus the first invalid box and say why; never leave the cursor on a grey button.
- Number boxes select all on focus; dates are typed, with arrows free to move on (Shift+↑↓ changes the day).
- Close button last in DOM order, first visually, so focus lands on the first field.

## 5. Lists
- Rows are one tab stop with a roving cursor: ↑↓ move, Home/End jump, Enter opens, Space ticks, Shift+↑↓ ticks while moving, Ctrl+A ticks the page (only while the list has focus, never in a text box), Esc clears, Delete = the row's delete action (never on auto-repeat).
- From the search box, ↓ enters the list and ↑ from the first row returns, so search-then-pick never needs Tab.
- **PgUp / PgDn** press the pager's Previous / Next page; the cursor stays in the list.
- **Previous / Next record** (reference Shift+PgUp / Shift+PgDn) inside an open record, following the list's current sort and filter, asking before dropping unsaved typing.
- Row actions: one key each, shown in the row menu; the same action uses the same key on every list.
- The keyboard row is visibly different from hover (one strong selection colour, outline with negative offset).

## 6. Arrow keys between controls (spatial navigation)
This overrides native arrow behaviour, so it is **opt-in**: off unless the user asked for it, a setting each person (or the organisation) can turn off, and never active while a screen reader's own navigation would be confused by it (leave Tab order and roles fully correct so the app works with it off). Skip it entirely during IME composition, in `type="number"` inputs, `role="combobox"`, and `contenteditable`.

One capture-phase listener in the shell:
- An arrow moves to the nearest focusable control **by drawn boxes** in that direction; same row (for ←→) or same column (for ↑↓) always wins over a nearer diagonal one.
- In a text box, ←→ move only when the caret is at that edge; ↑↓ always move (except in textareas until the first/last line).
- Widgets with their own arrows keep them: grids, listboxes, open menus, tablists along their axis, date parts, sliders, anything marked `data-arrow-own`. A closed dropdown moves on instead of changing its value.
- Roving groups (tabs, toggle groups, radios) release the arrow at their ends instead of looping.
- Scopes: a full-screen sheet or dialog is its own scope (`data-arrow-scope`); covered page controls are not reachable. Pinned bars (dialog footer, top bar) take an arrow only when nothing else lies that way.
- ← at the page's left edge goes to the menu; → or Esc returns to the remembered control.

## 7. Type-anywhere search
On a screen with one obvious search box, a printable key pressed while nothing editable has focus goes into that box (focus + insert the character). Never for `?`, `/`, Space, a dead key, IME composition or any key with a modifier. It is a registry setting people can turn off (WCAG 2.1.4). Screens with their own typing target (a till, a line editor) own it; count owners so two never fight. A letter on a closed searchable picker opens it and types into its search.

## 8. Making keys visible
- **Key chip** on the button itself (`<kbd>` or `[data-key-chip]::after { content: attr(data-key-chip) }`), read from the effective map so a remapped key shows correctly. Hidden on touch-only devices and for unbound actions.
- **Hold to reveal:** where there is no room for chips (icon buttons, compact screens), holding Ctrl or ⌘ for half a second shows every key at once, like an iPad. Letting go hides them. It must not wait for a tutorial: this is how people learn keys while working.
- **Keys on this page:** a slim one-line strip under the page header listing that page's keys; folds away in compact density behind the help key.
- **Cheat sheet** on `?` (outside text boxes; remappable like any other key) and in the help menu, grouped by context, searchable.
- Menu items show their Alt+digit; tooltips name the key.
- The main submit shows its key (Ctrl+Enter); destructive buttons never get a default key.

## 9. The crawl (how to verify)
Automate with Playwright on a running app:
1. For every route and every dialog: focus each focusable control in turn.
2. Press each arrow, Tab, Shift+Tab, Enter and Esc; log where focus lands, whether a value changed and whether a popup opened.
3. Flag: focus on `<body>`; an arrow that changes a value instead of moving; a control no key path reaches; a window that does not return focus; a loop; a shortcut that fires while typing.
4. Repeat the task baseline by keyboard only and record the keystroke count.
Known false positives: a search box whose ↑↓ moves the list highlight by design; tabs that navigate.

## 10. Traps found in production
- A submit key could post a form twice: block re-entry while a submit is in flight.
- Esc in a box that used it (clearing a search, closing a suggestion list) must not also close the window: act only if the box did nothing with the key.
- `:has(:focus)` selectors for keyboard highlighting froze large screens on old Chromium (≤ 109); use `:focus-within` or a class.
- A focus ring on a table row paints under cell backgrounds; use an outline with negative offset.
- A sticky header hides the keyboard row: set `scroll-padding-top` / `scroll-margin` to the pinned height.
- Destructive confirm dialogs open with the cursor on Cancel. A Delete opened by the Delete key may confirm on Enter; never confirm on a repeated or still-held Delete (`event.repeat`), or one long press deletes the row.
- Fixed keys picked by menu position break when a user reorders the menu: bind to the screen, not the slot.
- A new default that steals a key users had set is a regression: use `yieldsDefault`.

# The kit, piece by piece

Copy `details.css`, `details.js` and `spring.js` into one folder. Load the CSS after the app's own.

```js
import { mount, toast, run, palette, closeSheet, count, flow, reveal, saved, announce } from './details.js'
const unmount = mount(document)   // wires every [data-d-*]; call mount(element) for markup added later
```

`mount()` can be called twice without harm. `unmount()` removes everything it added.

**Colours** come from ThemeWright's `--th-*` tokens when they exist. In another app set these on `:root` (and again for dark): `--d-paper --d-well --d-ink --d-muted --d-line --d-edge --d-accent --d-on-accent --d-danger --d-ring --d-shadow --d-radius`. For shadcn/ui: `--d-paper: var(--popover); --d-ink: var(--popover-foreground); --d-accent: var(--primary)` and so on (wrap in `hsl()` if its tokens are bare triplets).

## Pieces
| Piece | Write this | It gives you |
|---|---|---|
| Gliding choice | `<div data-d-glide="selected">` around tabs, segments or radios | One pill that travels to `aria-selected`, `aria-pressed`, `aria-checked` or `aria-current`. You change the attribute; it follows. The pill is `--th-seg-active-bg`, the words on it `--th-seg-active-text`: set both. |
| Gliding hover | `<nav data-d-glide>` | One highlight that follows pointer and keyboard focus |
| Busy button | `run(button, async () => {…}, { done: 'Saved' })` | Spinner, tick or exclamation mark, same width, no double submit. Rejects if the work rejects: catch it and say what to do next. |
| Icon swap | `<span class="d-swap"><svg/><svg/></span>` | Second icon shows when the parent has `aria-pressed="true"` or `.is-on` |
| Copy | `<button data-d-copy="text">` or `data-d-copy-from="#id"` | Copies, swaps the icon, announces. Events `details:copied`, `details:copy-failed` |
| Hold | `<button data-d-hold="1100">` | Event `details:confirm` after a full hold by pointer, Space or Enter. A click without a hold (screen reader, voice) asks twice. |
| Toast | `toast('Saved')`, `toast({ title, note, action: { label: 'Undo', run } })`, `toast({ title, kind: 'error' })` | A stack that spreads on hover, pauses, swipes away. Errors stay. Returns a dismiss function. |
| Sheet | `<dialog data-d-sheet aria-labelledby="…">`, open with `showModal()`, close with `closeSheet(dialog)` | Drag, flick, resistance, Esc, tap outside. Focus returns by itself. |
| Count | `count(el, 1284)` | Rolls the digits that changed. **Not for money.** |
| Tooltip | `data-d-tip="Bold" data-d-keys="Ctrl B"` | Waits once, then instant for neighbours. An icon button still needs its own `aria-label`. |
| Code | `<span data-d-code="6"><input aria-label="Six digit code"></span>` | Six boxes, one input. Event `details:complete` with `detail.code`. Mark a wrong code with `aria-invalid="true"` on the input. |
| Edges | `<div data-d-edges="x">` or `"y"` | A fade only where there is more. Give the box `tabindex="0"`, a role and a name so keyboards can scroll it. |
| Fold | `<details data-d-fold><summary>` | Opens to its real height; CSS only |
| Skeleton | `<span class="d-skeleton" style="width: 60%">` | Hidden for the first 200ms |
| Limit | `<textarea data-d-limit="280">` | Counter for the last fifth; going over is marked, never cut off |
| Validation | `<form data-d-form>`, own words in `data-d-message` | Uses `required`, `type`, `pattern`… Speaks on leaving a field, clears when fixed. The server still validates. |
| Unsaved bar | `<form data-d-dirty data-main="btn btn-primary" data-quiet="btn btn-ghost">`, then `saved(form)` after storing | Counts changes, Discard restores, warns before leaving |
| Slider | `<span class="d-range" data-unit="%"><input type="range"></span>` | Filled track, value above the thumb, spoken with its unit |
| Moving list | `flow(list, () => list.prepend(row))` | Every row travels to its new place; safe to interrupt |
| Appearance reveal | `reveal(() => root.classList.toggle('dark'), event)` | A circle from the control; plain switch where not supported |
| Palette | `palette({ items: [{ label, group, keys, words, run }] })` | Ctrl/⌘ K, ranking, recent commands. `shortcut: null` hands the key to the app's registry. |
| Announce | `announce('3 results')` | Says it to a screen reader, also inside an open dialog |

## Frameworks
- **React:** `useEffect(() => mount(ref.current), [])`. The returned function is the cleanup. Pieces that insert elements (sheet, code, forms, glide) belong on nodes whose children React does not re-create; for a list React renders, use `flow` around `flushSync(() => setItems(next))`. `run` moves the label into a span, so give the button static children, or use the app's own loading state with the `.d-status` styles.
- **Vue / Svelte / Solid:** call `mount(el)` in `onMounted` / `$effect` / `onMount`, and return or call the cleanup.
- **Next.js / SSR:** the module touches `document` only inside functions; import it in a client component.
- **An app with its own toasts, dialogs or palette:** keep them. Take the values and the behaviour, not a second system.

## Browser support
Built for current Chrome, Edge, Safari and Firefox. Newer CSS is added on top: `linear()` springs fall back to a curve, `@starting-style` to appearing at once, `::details-content` to opening at once, view transitions to a plain switch, `field-sizing` to a fixed box. Tested automatically in Chromium only; say so when you report.

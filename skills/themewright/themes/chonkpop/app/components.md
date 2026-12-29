# Chonkpop app components

`components.css` adds what a dense tool needs beyond the controls that `theme.css` styles. It has no dependencies and reads the theme's tokens, so it follows the app's `.dark` class. It was drawn for Graphite (dark); in light it takes Paper's frames.

Load `theme.css`, then `components.css`. The plain controls (`.btn`, `.field`, `.card` and so on) come from `studio/kit/foundation.css`; map the class names to your app's own. Open `preview.html` to see everything in every state.

| Need | Class | Notes |
|---|---|---|
| Danger or 32px button | `.btn.btn-danger`, `.btn.cp-md` | `.cp-md` is for dark; light keeps 40px. One red button per dialog. Busy: `aria-busy="true"` draws the spinner; block the second click yourself |
| Joined or split button | `.cp-group` | `role="group"` with a label. Each segment presses alone |
| Search, saved tick | `.cp-search`, `.cp-clear`, `.cp-saved` | `.cp-clear` hides while the field is empty; it needs a placeholder |
| Filter in a search | `.cp-token` | Key, value, remove button. After removing one, move focus to the next |
| Settings | `.cp-panel`, `.cp-row` | Label and note left, control right; stacks by itself |
| Menu with a choice | `.menu .cp-option` | `menuitemradio` and `aria-checked` draw the tick |
| Tooltip | `.cp-tip` | Rows of label and value |
| Tag, count, chip, assignee | `.cp-tag`, `.cp-count`, `.cp-chip`, `.cp-pill` | |
| Feed | `.cp-feed` | Say the level in words beside `.cp-level`: the bar alone is only a colour. 84px rows, scrolls sideways on phones: give the wrapper `tabindex="0"` and a label |
| App frame | `.cp-app`, `.cp-rail`, `.cp-side`, `.cp-bar` | Under 1024px the navigation moves into a `<dialog class="cp-drawer">` with a close button |
| Bars, shares | `.cp-bars`, `.cp-dist` | Bars are grey; `.mark` is for the one that means something. Say it in words too |
| Keys and values | `.cp-kv` | |
| Code, stack trace | `.cp-code` | Frames are `<details>` |
| Timeline | `.cp-timeline`, `.cp-node` | Name the icon when it carries the status |
| Messages | `.cp-alert`, `.cp-empty` | Toast, dialog, skeleton and pager are in the foundation |

**Do**
- Give a lip only to what can be pressed or floats.
- Keep one violet action per view, and pair every colour with a word or an icon.
- Use `--cp-outline` inside the dark edge of any new control people fill in.

**Don't**
- Put a shadow on a panel, a gradient on anything, or a light border round a card.
- Move a label with a transform. Set `--cp-sink` instead.
- Use `--th-accent` as text or as a focus ring: that is what `--cp-link` and `--th-ring` are for.

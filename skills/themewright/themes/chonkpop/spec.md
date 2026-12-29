# Chonkpop — implementation spec (v2.0.0)

Load this when implementing or improving Chonkpop. `theme.json` is the summary; this file is the build sheet.
Look and colours were measured from the computed CSS of sentry.io (Dec 2026). How controls behave (which states sink, what is flat, series order) was checked against the source of Sentry's own component library, `static/packages/scraps` in getsentry/sentry (Dec 2026). Copy the feel, never the brand: no Sentry name, logo, mascots, illustrations, copy, or their proprietary WonkyChonk font.

The two appearances are two designs. **Everything down to "Compact" describes light (Paper).** Dark is **Graphite**, under "Appearance": read that section alone when you build dark.

## Design intent
Neubrutalism's honest frames and hard shadows, made playful. Buttons are keys: fat pills that sink halfway into their hard shadow under the pointer and all the way when pressed, while the shadow stays where it is. One hot-pink action per screen, blurple for "this is selected / this is where you are", yellow for the second action. Chunky poster type is a seasoning for titles and big numbers, never for data.

How it differs from Neubrutalism: pill controls instead of 6px boxes, 3px frames instead of 2px, bigger shadows (4/6/8px), pink + blurple instead of blue + yellow, a spring with overshoot instead of short mechanical transitions, poster display face instead of a heavy grotesque, and buttons that travel into their shadow (Neubrutalism's stay put).

## Tokens (ThemeWright vocabulary, HSL triplets)
| Token | Light (Paper) | Dark (Graphite) |
|---|---|---|
| `--th-bg` | 0 0% 94% | 270 5.7% 13.7% (#232125) |
| `--th-surface` | 0 0% 100% | 264 5.5% 17.8% (#2D2B30) |
| `--th-surface-2` | 0 0% 90% | 264 4.4% 22.2% (#38363B, overlays) |
| `--th-text` | 0 0% 10% | 270 4% 90.2% (#E6E5E7) |
| `--th-muted` | 0 0% 33% | 276 3.3% 70.4% (#B4B1B6) |
| `--th-border` / frames | 0 0% 0% | 260 7.7% 7.6% (#131215) |
| shadow colour | 0 0% 0% | the same #131215; #120539 under violet |
| `--th-rule` | 0 0% 82% | 260 7.7% 7.6% |
| `--th-accent` | 321 100% 65% (pink) | 251.9 100% 66.3% (violet #7553FF) |
| `--th-accent-text` | 0 0% 10% | 0 0% 100% |
| `--th-select-bg` (blurple) | 252 100% 65% | 251.9 100% 66.3% as a fill (white text needs ≥ 4.5:1); nav, tabs and rows use the wash `--cp-tint` 254.8 47.9% 31.6% with `--cp-link` 242.2 85.1% 81.6% |
| `--th-select-text` | 0 0% 100% | 0 0% 100% |
| `--th-ring` | 252 100% 60% | 243.9 76.9% 76.3% (#9A94F1) |
| `--th-danger` / `--th-success` / `--th-warning` | 352 78% 44% / 95 75% 24% / 30 95% 34% | 4 85.5% 75.7% / 131.2 53.3% 58.8% / 28.9 100% 61% |
| second action (yellow) | 45 99% 49% | none: a grey key |

Geometry: frame 3px, radii 999px (buttons, chips, segments), 12px (fields), 16px (cards), 24px (dialogs). Shadows `3px 3px 0`, `4px 4px 0`, `6px 6px 0`, `8px 8px 0`.

## Surfaces
1. Canvas (paper) — page, sidebar, top bar.
2. Card — white, 3px black frame, 16px radius, 6px shadow. Tables live inside cards.
3. Floating — dialogs, menus, toasts: 3px frame, 8px shadow (menus 6px).
Never nest a shadowed card inside a shadowed card; nested regions use `--th-surface-2` and a 1px rule.

## Typography
Load: `Bowlby One` (display), `Rubik` 400/500/700/900 (UI), `IBM Plex Mono` 500 (IDs, code; Graphite uses `Roboto Mono`). All free (OFL). Naming them in `font-family` loads nothing: self-host the files (`@fontsource/bowlby-one`, `@fontsource-variable/rubik`) with `@font-face`, or link Google Fonts. Then check it: `[...document.fonts].some((f) => f.family.includes('Bowlby One') && f.status === 'loaded')`. Titles in Impact or Arial mean the font is missing.
- Page title: display face, UPPERCASE, 40/36 desktop → 28/25 phone, `letter-spacing: 0`.
- KPI numbers: display face, tabular.
- Card title: Rubik 700 18/24 UPPERCASE.
- Body: Rubik 16/24 comfortable, 14/20 compact.
- Buttons, tabs, table headings, badges: Rubik 700 UPPERCASE, 0.05em tracking.

## Components
- **Button**: pill, height 40 (36 compact, 44 touch), padding 0 18px, 3px black frame, 4px shadow. Primary pink, secondary yellow, tertiary white (page numbers are tertiary). Hover: the face sinks 2px and 2px of shadow is left. Active: it sinks 4px, no shadow left. Open (`aria-expanded`), on (`aria-pressed`) and current buttons stay down. Disabled: already down, 60% opacity, same solid frame. Ghost buttons have no frame and no shadow: hover is the grey wash, press a darker one. Icon-only = round. Recipe under Motion.
- **Input / select / date**: 3px frame, 12px radius, 3px inset shadow along the top edge (a field is pressed into the page, a button stands on it); focus = blurple outline 3px at 2px offset; error = danger frame + icon + message (`aria-describedby`).
- **Checkbox / radio**: 20px, 3px frame, sunken; checked = blurple fill + white mark; indeterminate = white dash. **Switch**: sunken framed pill track; on = blurple track (it is a selection, not the action); the knob is a raised key that springs across and carries a cross when off, a tick when on.
- **Tabs / filters**: one pill segment group with a 3px frame; active segment blurple, white text, no frame of its own. A toggle that is on (bold on, a pinned filter) looks the same. Held down it darkens to `257 69% 50%`, which keeps white above 4.5:1. Never lay the ghost press wash under a white label (grey under white is 1.7:1).
- **Table**: framed card; heading row `--th-surface-2`, 11px 700 UPPERCASE, 3px black bottom rule; rows 1px `--th-rule`; hover grey wash; selected row blurple 18% tint + check (no side stripe); numbers right-aligned tabular. Pages: the current one is blurple and down, the rest white.
- **Lead figure**: at most one stat card on deep purple (`259 35% 11%`; Graphite has none: all its panels are equal) with white text. Never pink: pink belongs to the action.
- **Chart**: fills in the order blurple, pink, yellow, lime, orange, with 2px black outlines, black axis, 1px rule gridlines.
- **Dialog**: scrim ink 50%; 24px radius; 8px shadow; title in display face; enters with scale .96 → 1 on the spring.
- **Menu**: 12px radius, 6px shadow, items blurple + white on hover. Menus, tooltips, toasts and table wrappers take a box radius: a pill radius cuts their corners off.
- **Toast**: framed card with a 6px shadow in the status colour and the icon in a filled, framed tile; no side stripe.
- **Badge / chip**: pill, 2px black frame, ink label, no shadow, 12px 700 UPPERCASE, filled by status: lime good, yellow waiting, rose (`5 100% 87%`) bad, grey neutral.
- **Links**: ink text, 2px blurple underline; hover fills blurple, text white.
- **Empty state**: dashed frame, short cheeky sentence, one pink action. **Error**: danger-framed card with retry.

## Compact
Frames stay 3px on things you act on, but filter rows and table wrappers drop their shadow; row 28px, 13px text; button shadow 3px (sinks 1px hovered, 3px pressed); no display face inside the data area.

## Appearance
`[data-tw-theme="chonkpop"]` sets style; `.dark` picks Graphite. Light's loud frames do not survive being inverted: white frames and glowing shadows shout, and a purple page makes every colour on it look dirty. So dark keeps the gestures (keys, wells, solid depth) and drops the volume.

### Graphite
A dense tool: warm grey panels, near-black edges, buttons like the keys of a good keyboard.

1. **Depth is a solid edge.** No blur, glow, gradient or glass. Edges are 1px and *darker* than what they frame.
2. **Raised = press it** (2px lip below). **Sunken = type in it** (dark wash, 1px dark line along the top). **Flat = read it.**
3. **Higher is lighter**: page #232125, panel #2D2B30, overlay #38363B.
4. **Violet only for** the action, the selection, focus and links. Everything else is neutral; status colours are words and dots, not fills.

| Part | Build |
|---|---|
| Button | 36 / 32 / 28px high, 8px corners (6px below 36), weight 500, sentence case. Lip 2px; hover raises the face 1px, *same colour*; press takes it down 2px. The lip does not move. Violet keys have edge and lip #120539, red ones #FA6769 with label, edge and lip #2E0004. Disabled: 60%, lip stays. Ghost: flat, washes only |
| Focus | 2px #9A94F1 (the accent is 2.96:1 on a panel). 3px out on a key, so the ring goes round the face and its lip; 0 on a field |
| Field | 36px, dark wash, 1px #131215 edge, and inside it a 1px hairline `--cp-outline`: the dark edge alone is 1.33:1, and a field needs 3:1. In an error the hairline turns red |
| Checkbox, radio | 16px with 4px corners; 24px with a 12px dot. Same hairline when empty |
| Switch | 40 x 24px, 5px corners, never a pill. The knob is a key that sits 1px high and carries a cross or a tick |
| Tabs, nav | Violet wash and light violet words, no underline. A segment group is one row of keys with shared edges |
| Table | Panel, 12px 500 heads in secondary text with short separators, 1px dark rules, a wash over the whole row on hover |
| Badge | 20px, 4px corners, a grey wash, coloured word and dot |
| Chart | Grey bars; colour only for a marker |
| Type | Rubik; page title 20px, dialog 16px, card head 12px UPPERCASE, body 14px/1.4. IDs and code in Roboto Mono 12px |

**Do** let weight and colour carry the hierarchy; use secondary text (#B4B1B6) for anything that must be read. **Don't** use #939097 for words that matter (4.45:1), light-grey borders, pill switches, a colour change on button hover, big titles, or violet as decoration.

More components (settings panel, feed, app frame, stack trace, timeline and others) are in `app/`: `components.css`, the notes in `components.md`, and `preview.html`, which shows each one in every state.

## Motion
One spring, `cubic-bezier(.34,1.7,.5,1)` 300ms, for what moves: the button face, the switch knob, and the entrance of dialogs and menus (scale .96 → 1, opacity 0 → 1). Colours change in 150ms ease.

The key press. The shadow must look nailed to the page, so position and shadow change together from one number:
```css
.btn { --sink: 0px; position: relative; top: var(--sink); left: var(--sink);
  box-shadow: calc(4px - var(--sink)) calc(4px - var(--sink)) 0 #000;
  transition: top .3s var(--spring), left .3s var(--spring), box-shadow .3s var(--spring); }
.btn:hover { --sink: 2px } .btn:active, .btn[aria-expanded='true'], .btn:disabled { --sink: 4px }
/* the pointer stays on the button after the face has moved from under it, or hover flickers at the top-left edge */
.btn:hover::before { content: ''; position: absolute; inset: calc(-3px - var(--sink)) -3px -3px calc(-3px - var(--sink)); }
```
Move the face with `top` / `left`, not with `transform`, `filter` or `opacity`: those can put the label on a compositor layer, where Chrome may drop sub-pixel text rendering and the label reads as blur (reported on a 100%-scaled Windows till). Layout keeps it sharp, and one button is cheap to lay out. A button the app itself positions (`position: absolute` or `sticky`) keeps its place: give it `--sink: 0px` in every state and let the shadow alone show the press. Cancel the app's own press scale, hover lift and brightness filter under this theme.

`prefers-reduced-motion: reduce` → no springs, no knob travel, no entrance; the button still goes down, instantly.

## Accessibility & fallbacks
Pink and blurple are fills, never text on paper. Forced colors: drop shadows, frames → `CanvasText`, focus → `Highlight`. Focus is an outline, not a box-shadow.
Every combination of selected, hover and pressed keeps 4.5:1. Check the ones people miss: a toggle that is on while it is hovered and while it is held down, in light and dark. `test/chonkpop.test.mjs` checks Graphite's token pairs.

## Marketing pages
For landing pages built in this style (hero, logo marquee, scroll-driven reveals, logo animation), use the kit in `marketing/`: `tokens.css` (tokens + press buttons + scroll fx), `lively.js` (mouse-follow, hover zap/peek, scroll-inertia wobble, sliding nav pill, header fold, drag-glide, copy), `starter.html`, and notes on motion, components, type and icons.

Field lessons. v1.1 moved buttons with a transform, and labels in a point-of-sale app went soft under the pointer. v1.2 answered by not moving them at all, which lost the one gesture sentry.io is known for. v1.3 has both: the press is back, by layout. Also from the field: the grey ghost press wash under the white label of a toggle that was on read 1.7:1, so toggles that are on skip it. Check with `test/chonkpop.test.mjs`, `bin/frames.mjs` (headed Chrome) and `npm run e2e`. Shared patterns: `references/app-patterns.md`.

## Overlay motion
Overlays pop from 96% on the 300ms spring; in Graphite they rise 4px in 160ms, without a bounce. Tokens `--th-enter-dur`, `--th-enter-ease`, `--th-enter-y`, `--th-enter-scale`; every theme leaves in 120ms. All themes side by side: `references/motion-signatures.md`.

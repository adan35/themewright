# Chonkpop — implementation spec (v1.2.0)

Load this when implementing or improving Chonkpop. `theme.json` is the summary; this file is the build sheet.
Values were measured from the computed CSS of sentry.io (Dec 2026). Copy the feel, never the brand: no Sentry name, logo, mascots, illustrations, copy, or their proprietary WonkyChonk font.

## Design intent
Neubrutalism's honest frames and hard shadows, made playful. Controls are fat pills whose hard shadow shortens under the pointer and goes when pressed; the pill itself never moves. One hot-pink action per screen, blurple for "this is selected / this is where you are", yellow for the second action. Chunky poster type is a seasoning for titles and big numbers, never for data.

How it differs from Neubrutalism: pill controls instead of 6px boxes, 3px frames instead of 2px, bigger shadows (4/6/8px), pink + blurple instead of blue + yellow, a spring with overshoot on the switch knob and on how overlays open instead of short mechanical transitions, poster display face instead of a heavy grotesque. Both press shadow-only; neither slides a control that holds text (see Motion).

## Tokens (ThemeWright vocabulary, HSL triplets)
| Token | Light (Paper) | Dark (Deep Purple) |
|---|---|---|
| `--th-bg` | 0 0% 94% | 259 35% 11% |
| `--th-surface` | 0 0% 100% | 262 30% 16% |
| `--th-surface-2` | 0 0% 90% | 262 26% 22% |
| `--th-text` | 0 0% 10% | 0 0% 96% |
| `--th-muted` | 0 0% 33% | 260 15% 74% |
| `--th-border` / frames | 0 0% 0% | 260 25% 90% |
| shadow colour | 0 0% 0% | 252 100% 65% |
| `--th-rule` | 0 0% 82% | 262 20% 28% |
| `--th-accent` (pink) | 321 100% 65% | 321 100% 68% |
| `--th-accent-text` | 0 0% 10% | 0 0% 10% |
| `--th-select-bg` (blurple) | 252 100% 65% | 252 100% 65% (white text needs ≥ 4.5:1) |
| `--th-select-text` | 0 0% 100% | 0 0% 100% |
| `--th-ring` | 252 100% 60% | 45 99% 55% |
| `--th-danger` / `--th-success` / `--th-warning` | 352 78% 44% / 95 75% 24% / 30 95% 34% | 352 90% 70% / 80 82% 55% / 45 99% 55% |
| second action (yellow) | 45 99% 49% | 45 99% 52% |

Geometry: frame 3px, radii 999px (buttons, chips, segments), 12px (fields), 16px (cards), 24px (dialogs). Shadows `3px 3px 0`, `4px 4px 0`, `6px 6px 0`, `8px 8px 0`.

## Surfaces
1. Canvas (paper) — page, sidebar, top bar.
2. Card — white, 3px black frame, 16px radius, 6px shadow. Tables live inside cards.
3. Floating — dialogs, menus, toasts: 3px frame, 8px shadow (menus 6px).
Never nest a shadowed card inside a shadowed card; nested regions use `--th-surface-2` and a 1px rule.

## Typography
Load: `Bowlby One` (display), `Rubik` 400/500/700/900 (UI), `IBM Plex Mono` 500 (IDs, code). All free.
- Page title: display face, UPPERCASE, 40/36 desktop → 28/26 phone, `letter-spacing: 0`.
- KPI numbers: display face, tabular.
- Card title: Rubik 700 18/24 UPPERCASE.
- Body: Rubik 16/24 comfortable, 14/20 compact.
- Buttons, tabs, table headings, badges: Rubik 700 UPPERCASE, 0.05em tracking.

## Components
- **Button**: pill, height 40 (36 compact, 44 touch), padding 0 18px, 3px black frame, 4px shadow. Primary pink, secondary yellow, tertiary white. Hover: shadow 2px. Active: shadow 0. `transform` stays `none` in every state (see Motion); box-shadow 120ms ease-out, colours 150ms ease. Ghost buttons have no shadow to press into: hover is the grey wash, press a darker wash. Icon-only = round.
- **Input / select / date**: 3px frame, 12px radius, no shadow; focus = blurple outline 3px at 2px offset; error = danger frame + icon + message (`aria-describedby`).
- **Checkbox / radio**: 20px, 3px frame; checked = blurple fill + white check. **Switch**: framed pill track; on = pink track; knob springs across.
- **Tabs / filters**: one pill segment group with a 3px frame; active segment blurple, white text, 3px inner frame. A toggle that is on (bold on, a pinned filter) looks the same. Hover and press of an on toggle keep the blurple fill under the white label: hovered it stays, held down it lightens to 96% and the inner frame drops. Never lay the ghost press wash under a white label (grey under white is 1.7:1).
- **Table**: framed card; heading row `--th-surface-2`, 11px 700 UPPERCASE, 3px black bottom rule; rows 1px `--th-rule`; hover grey wash; selected row blurple 18% tint + check (no side stripe); numbers right-aligned tabular.
- **Chart**: pink / blurple / yellow fills with 2px black outlines, black axis, 1px rule gridlines.
- **Dialog**: scrim ink 50%; 24px radius; 8px shadow; title in display face; enters with scale .96 → 1 on the spring.
- **Menu**: 12px radius, 6px shadow, items blurple + white on hover.
- **Toast**: framed card with a 6px shadow in the status colour plus an icon; no side stripe.
- **Badge / chip**: pill, 2px frame, no shadow, 12px 700 UPPERCASE.
- **Links**: ink text, 2px blurple underline; hover fills blurple, text white.
- **Empty state**: dashed frame, short cheeky sentence, one pink action. **Error**: danger-framed card with retry.

## Compact
Frames stay 3px on things you act on, but filter rows and table wrappers drop their shadow; row 28px, 13px text; button shadow 3px (2px hovered, 0 pressed, nothing travels); no display face inside the data area.

## Appearance
`[data-tw-theme="chonkpop"]` sets style; `.dark` picks Deep Purple. Black frames and shadows vanish on deep purple, so frames turn lilac-white and shadows turn blurple; the focus ring turns yellow so it never matches the shadow.

## Motion
Text never rides a moving layer. On hover, press and focus a control gets no `transform`, no transform transition, no `filter` and no opacity animation: Chrome drops sub-pixel text rendering on a moving or filtered layer and resamples the label, which reads as blur (worst at 100% screen scaling, and for as long as the pointer stays). Hover and press change `box-shadow` (120ms ease-out) and colours (150ms ease) only. Icons, images and the switch knob may move.

The spring `cubic-bezier(.34,1.7,.5,1)` 300ms lives in two places: the switch knob (no text) and the entrance of dialogs and menus (scale .96 → 1, opacity 0 → 1). `prefers-reduced-motion: reduce` → no knob travel or entrance, states change instantly.

## Accessibility & fallbacks
Pink and blurple are fills, never text on paper. Forced colors: drop shadows, frames → `CanvasText`, focus → `Highlight`. Focus is an outline, not a box-shadow.
Every combination of selected, hover and pressed keeps 4.5:1. Check the ones people miss: a toggle that is on while it is hovered and while it is held down, in light and dark.

## Marketing pages
For landing pages built in this style (hero, logo marquee, scroll-driven reveals, logo animation), use the kit in `marketing/`: `tokens.css` (tokens + press buttons + scroll fx), `lively.js` (mouse-follow, hover zap/peek, scroll-inertia wobble, sliding nav pill, header fold, drag-glide, copy), `starter.html`, and notes on motion, components, type and icons.

Field lessons (v1.2): this recipe used to slide buttons 2px on hover and the full shadow offset on press, both on the spring. In a production point-of-sale app that put every label on a compositor layer, where Chrome gives up sub-pixel text rendering: on a 100%-scaled screen every label in a button, clickable card and till tile went soft for as long as the pointer stayed on it. Hover and press now read from the shadow alone, and the app's own motion is cancelled under this theme: its 97–98% press scale and its hover lifts on cards, stat tiles and panels, matched by class name so later additions are covered, including a lift that waits on a parent row's hover. A second review found the pressed toggle: the ghost press wash (grey) sat under the white label of a toggle that was on, 1.7:1. Such toggles skip the wash and keep a blurple fill at 96% while held (white keeps 4.5:1). Prove it, don't assume it: `test/chonkpop.test.mjs` fails on anything in a theme stylesheet that moves outside the knob and the row tick, and `bin/frames.mjs` hovers and presses real controls in a headed Chrome at 100%, 125% and 150% and fails when a label's edge sharpness drops below 85% of rest. Shared patterns: `references/app-patterns.md`.

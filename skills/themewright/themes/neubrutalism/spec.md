# Neubrutalism — implementation spec (v1.4.0)

Load this when implementing or improving Neubrutalism. `theme.json` is the summary; this file is the build sheet.

## Design intent
Honest, tactile and confident. Controls look like cut-out paper objects with an ink outline and a hard shadow. Hierarchy comes from **where** the loud treatment is used: actions and frames are loud, data is quiet. A screen where everything has a 3px shadow is a failed Neubrutalism screen.

## Tokens (ThemeWright vocabulary, HSL triplets unless noted)
| Token | Light (Paper) | Dark (Ink) |
|---|---|---|
| `--th-bg` | 42 33% 93% | 40 7% 11% |
| `--th-surface` | 45 60% 99% | 40 6% 15% |
| `--th-surface-2` | 40 24% 87% | 40 6% 21% |
| `--th-text` | 30 10% 8% | 42 30% 92% |
| `--th-muted` | 30 8% 33% | 40 9% 68% |
| `--th-ink` (frames) | 30 10% 8% | 42 20% 80% |
| `--th-shadow-color` | 30 10% 8% | 40 6% 3% |
| `--th-rule` | 38 14% 76% | 40 6% 26% |
| `--th-accent` | 230 95% 52% | 228 100% 72% |
| `--th-accent-text` | 0 0% 100% | 30 10% 8% |
| `--th-select` | 50 100% 58% | 50 100% 58% |
| `--th-danger` / `--th-success` / `--th-warning` | 4 80% 44% / 150 70% 26% / 38 95% 52% | 4 85% 64% / 150 55% 48% / 40 95% 58% |

Geometry: `--th-border-w: 2px`, `--th-radius-sm: 6px`, `--th-radius: 8px`, `--th-radius-lg: 10px`, shadows `2px 2px 0`, `3px 3px 0`, `6px 6px 0` in `--th-shadow-color`.

## Surfaces
1. Canvas (paper) — page background, sidebar.
2. Card — surface fill, ink frame, 3px shadow. Tables live inside cards.
3. Floating — dialogs, drawers, menus, toasts: ink frame, 6px shadow (menus 4px).
Never put a card with a shadow inside another card with a shadow; nested regions use `--th-surface-2` and a 1px rule.

## Typography
Display: heavy grotesque, 700–800, `letter-spacing: -0.01em`. Page title 28/32 (desktop) → 22/28 (phone). Card title 16/22 700. Body 14/20 compact, 16/24 comfortable. Numbers: `font-variant-numeric: tabular-nums`, totals in display face.

## Components
- **Button**: height 40 (36 compact, 44 touch), padding 0 16px, 2px ink frame, 3px shadow. Primary accent fill, label `--th-accent-text`, weight 700. `:active` → `box-shadow: none`; `transform` stays `none`, the button does not travel (see Motion). Ghost buttons take a wash when pressed. Icon-only buttons are square with the same height.
- **Input/select/date**: 2px ink frame, no shadow, 6px radius. Placeholder `--th-muted`. Helper text 13px muted. Error: danger frame + icon + message (`aria-describedby`).
- **Checkbox/radio**: 20px box, 2px ink frame, checked = ink fill + paper check. **Switch**: framed track, knob with 2px frame; on = accent track.
- **Tabs/filters**: framed segment group; active segment = yellow fill.
- **Table**: one ink frame around the scroller; header row `--th-surface-2` with 2px bottom ink rule; rows 1px `--th-rule`; hover warm tint; selected row yellow + check; numeric columns right-aligned tabular. Row actions are ghost icon buttons revealed on hover **and** always present for keyboard/touch.
- **Pagination**: framed small buttons, current page = ink fill.
- **Chart**: bars in accent with 2px ink outline, secondary series in ink/paper hatch or yellow; gridlines 1px rule; tooltip = framed card, 3px shadow.
- **Dialog/drawer**: scrim `hsl(var(--th-shadow-color) / .5)`, 6px shadow, title in display face, footer actions right-aligned (stacked full-width under 480px).
- **Toast**: framed card with a coloured 6px **shadow** in the status colour plus an icon. No thick side stripe.
- **Badge/chip**: 1px frame, no shadow.
- **Loading**: skeleton blocks in `--th-surface-2` with 1px rule, no shimmer under reduced motion. **Empty**: framed dashed box, short sentence, one action. **Error**: danger-framed card with retry.

## Compact (the reference pairing for data-heavy apps)
Neubrutalism with the app's compact density (`app-patterns.md` §13, `data-screens.md`) is the look that tested best on real shop PCs: loud where you act, flat where you read.
- **One frame per list.** The 2px ink frame goes around the table scroller only. Filter rows, tab lines and cards that merely wrap the table lose their frame and shadow in compact. No shadow anywhere inside the table.
- **Rows:** 26px on a 24px heading band, 13px text, 1px rules between rows and thin 1px column rules in `--th-rule`. Headings 11px / 700 / uppercase / 0.04em in ink on `--th-surface-2` with a 2px ink bottom rule.
- **The keyboard row is solid yellow** (`--th-select`) with ink text in light and dark; it is the only yellow in the table. Pills and ghost buttons on it take an ink wash (`ink / 8%` fill, `ink / 35%` edge). Hover stays a faint warm tint so it never competes with the yellow row.
- **Controls shrink, the material does not:** boxes and buttons 26px tall with the same 2px frame; button shadow drops from 3px to 2px (hover grows it, press removes it; nothing travels); fields still carry no shadow.
- **Number boxes:** quantity 64, money 84, percent 52, digits right-aligned and tabular, headings right-aligned over them.
- **Summary line:** a folded summary is a 26px framed line on the surface with no shadow; values in ink, warning/danger values in their status colour.
- **Shell:** 164px sidebar on the canvas, 26px text rows without icons, active item = yellow fill; 34px top bar with the 2px ink rule.
- **Selection bar** (rows ticked): yellow fill, ink text, 2px frame, no shadow.
- Phones ignore compact: touch sizes, cards for lists, full 3px shadows on buttons.

## Appearance
`[data-tw-theme="neubrutalism"]` sets style; `.dark` (or the app's equivalent) picks Ink values. In dark, a black shadow on a black canvas disappears: keep the frame bone-coloured and make the shadow a darker well so depth still reads.

## Motion
Press 80ms ease-out, hover 120ms, in shadow and colour only. Text never rides a moving layer: on hover, press and focus a control gets no `transform`, no transform transition, no `filter` and no opacity animation (Chrome drops sub-pixel text rendering there and resamples the label; it reads as blur, worst at 100% screen scaling). No springs, no floating. `prefers-reduced-motion: reduce` → shadow and colour state changes are instant.

## Accessibility & fallbacks
Forced colors: drop shadows, frames → `CanvasText`, focus → `Highlight`. Focus ring is an **outline** (not a box-shadow) so the hard shadow can't hide it.
Every combination of selected, hover and pressed keeps 4.5:1.

## Anti-patterns
See theme.json. Additionally: don't make chips/badges carry shadows; don't use yellow for anything except selection/highlight.

## Reference implementation
A production React + Tailwind + shadcn point-of-sale app was the field test (≈700 lines of theme CSS): tokens as alpha-free HSL triplets, `--nb-off*` offsets, Archivo display face. Lessons: spell out ring variables per rule (a custom property holding `var(--tw-ring-shadow)` resolves on `<html>` and focus rings vanish); single focus frame on fields; toasts use a coloured hard shadow, not a side stripe.

Field lessons (v1.1): one yellow chip for the active tab (label + close as one chip); one blue frame on a focused field; in-cart/selected tiles outlined in accent; badges carry no control-like ink frame; tabular figures; themed caret and scrollbar; dense tile grids stay flat at rest and lift on hover; phone dialogs keep ≥10px between stacked buttons so offset shadows never collide; ink initials on bright avatars. Shared patterns: `references/app-patterns.md`.

Field lessons (v1.2): the Compact section above; a list that starts near the top matters more than a tighter row; currency once in the heading; one pill style for row badges.

Field lessons (v1.3): the press no longer travels. `translate(3px,3px)` on `:active` was the same mechanism that blurred every Chonkpop label in a production point-of-sale app (the Chonkpop spec's field lessons have the account): a transform puts the button on a compositor layer, where Chrome gives up sub-pixel text rendering. The shadow goes instead and the button stays put. Check it with `bin/frames.mjs` in a headed Chrome, and cancel the app's own press and hover lifts under this theme.

## Overlay motion
Overlays snap in over 90ms from 6px lower. Tokens `--th-enter-dur`, `--th-enter-ease`, `--th-enter-y`, `--th-enter-scale`; every theme leaves in 120ms. All themes side by side: `references/motion-signatures.md`.

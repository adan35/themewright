# Neubrutalism — implementation spec (v1.1.0)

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
- **Button**: height 40 (36 compact, 44 touch), padding 0 16px, 2px ink frame, 3px shadow. Primary accent fill, label `--th-accent-text`, weight 700. `:active` → `transform: translate(3px,3px); box-shadow: none`. Icon-only buttons are square with the same height.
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

## Appearance
`[data-tw-theme="neubrutalism"]` sets style; `.dark` (or the app's equivalent) picks Ink values. In dark, a black shadow on a black canvas disappears: keep the frame bone-coloured and make the shadow a darker well so depth still reads.

## Motion
Press 80ms ease-out, hover 120ms. No springs, no floating. `prefers-reduced-motion: reduce` → no transforms.

## Accessibility & fallbacks
Forced colors: drop shadows, frames → `CanvasText`, focus → `Highlight`. Focus ring is an **outline** (not a box-shadow) so the hard shadow can't hide it.

## Anti-patterns
See theme.json. Additionally: don't make chips/badges carry shadows; don't use yellow for anything except selection/highlight.

## Reference implementation
A production React + Tailwind + shadcn point-of-sale app was the field test (≈700 lines of theme CSS): tokens as alpha-free HSL triplets, `--nb-off*` offsets, Archivo display face. Lessons: spell out ring variables per rule (a custom property holding `var(--tw-ring-shadow)` resolves on `<html>` and focus rings vanish); single focus frame on fields; toasts use a coloured hard shadow, not a side stripe.

Field lessons (v1.1): one yellow chip for the active tab (label + close as one chip); one blue frame on a focused field; in-cart/selected tiles outlined in accent; badges carry no control-like ink frame; tabular figures; themed caret and scrollbar; dense tile grids stay flat at rest and lift on hover; phone dialogs keep ≥10px between stacked buttons so offset shadows never collide; ink initials on bright avatars. Shared patterns: `references/app-patterns.md`.

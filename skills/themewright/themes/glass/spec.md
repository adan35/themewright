# Glass — implementation spec (v1.2.0)

## Design intent
Glass is depth through **layered translucency**, not through decoration. The backdrop must have soft, large-scale light so the panes have something to frost; the panes get more opaque the more reading they hold. If you can't tell it's glass, the backdrop is too flat; if you can't read the table, the pane is too clear.

## Tokens
| Token | Frost (light) | Smoke (dark) |
|---|---|---|
| `--th-bg` | 220 25% 94% + two radial light pools (cool 210 60% 85%, warm 30 60% 90%) | 222 25% 8% + pools 220 50% 22%, 260 30% 18% |
| glass-1 (chrome) | white / 0.58 | 222 25% 14% / 0.55 |
| glass-2 (cards) | white / 0.72 | 222 22% 16% / 0.70 |
| glass-3 (data, overlays) | white / 0.90 | 222 22% 13% / 0.92 |
| edge highlight | inset 0 1px 0 white/0.65 | inset 0 1px 0 white/0.10 |
| `--th-text` | 222 30% 12% | 220 20% 94% |
| `--th-muted` | 222 12% 38% | 220 10% 70% |
| `--th-accent` | 222 80% 52% | 218 95% 68% |
| `--th-border` | white/0.55 + 222 20% 70%/0.5 for inputs | white/0.12; inputs white/0.22 |

Blur: `backdrop-filter: blur(20px) saturate(140%)` — one value app-wide. Radius 10/16/20.

## Surfaces
Chrome (sidebar, top bar) = glass-1. Cards = glass-2. Tables, dialogs, menus, popovers, toasts = glass-3. **Rows never blur** — a table is one pane.

## Components
- Primary button: **opaque** accent fill; it must not look like glass (glass primary looks disabled).
- Inputs: fill white/0.85 (light) / 222 22% 10%/0.85 (dark) — still reads as part of the pane but bounded; 1px border ≥ 3:1.
- Tables: header row slightly more opaque than body; hairline rules; selected row accent/0.12 + check.
- Charts: on glass-3; solid series colours; tooltip opaque glass-3 without blur.
- Overlays: scrim `rgba(10,14,24,.35)` + `backdrop-filter: blur(4px)` on the scrim only; the dialog itself is glass-3 without a second blur when a scrim blur is active (avoid nested blur).

## Fallbacks
```css
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) { /* glass-n -> opaque surfaces */ }
@media (prefers-reduced-transparency: reduce) { /* same opaque surfaces */ }
```
Plus a low-power class set by the boot script (deviceMemory ≤ 4 or cores ≤ 2) that drops blur. Forced colors: Canvas/CanvasText.

## Motion
Optional backdrop drift ≥ 60s, transform-only on a fixed layer; static under reduced motion or the paused preference.

## Anti-patterns
Pastel rainbow backdrops with glows (in the field test, v1 was rejected as cheap; v2 with a neutral satin backdrop and no glows was approved). Transparent fields. Nested blur.

## Reference implementation
Field test in a production React + Tailwind + shadcn app: separate `--glass-*` variables because Tailwind colour tokens are alpha-free triplets used with `/opacity`; `glass-lite` on slow PCs; boot script in `index.html` sets class and dark before paint.

Field lessons (v1.1): theme box-shadows list the ring variables first or fields and primary buttons lose focus; match `bg-background` by `[class~='bg-background']` so Tailwind's `body @apply` doesn't copy glass rules; fields take the stronger input border on glass; the boot script sets dark as well as the theme so Smoke never flashes Frost; sticky form headers/footers blur what scrolls under them. Shared patterns: `references/app-patterns.md`.

## Overlay motion
Overlays settle in from 10px lower at 97% over 320ms, no overshoot. Tokens `--th-enter-dur`, `--th-enter-ease`, `--th-enter-y`, `--th-enter-scale`; every theme leaves in 120ms. All themes side by side: `references/motion-signatures.md`.

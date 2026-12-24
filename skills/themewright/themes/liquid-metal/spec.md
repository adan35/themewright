# Liquid Metal — implementation spec (v1.2.0)

## Design intent
A machined instrument. 90% of the screen is calm matte satin; metal is the precious accent. The sculptural element (a single liquid-chrome ribbon or droplet) is atmosphere and lives at the page edge.

## Chrome recipe
```css
--th-chrome: linear-gradient(180deg,
  hsl(0 0% 98%) 0%, hsl(215 12% 80%) 38%, hsl(220 10% 52%) 52%, hsl(215 14% 84%) 78%, hsl(0 0% 96%) 100%);
```
Label on chrome: `hsl(220 25% 10%)` — check contrast at each stop (darkest stop ≈ 52% lightness → ≥ 4.5:1 with near-black label). Graphite chrome: `220 8% 85% → 220 6% 46% → 220 8% 22% → 220 8% 70%` with label near-white **only** if all stops pass; otherwise keep the darkest stop ≥ 55% and use a dark label.

Bevel: `box-shadow: inset 0 1px 0 hsl(0 0% 100% / .7), inset 0 -1px 0 hsl(220 10% 40% / .25)` (light); `inset 0 1px 0 hsl(0 0% 100% / .08), inset 0 -1px 0 hsl(0 0% 0% / .5)` (dark).

## Sculpture
Prefer pre-rendered: render once (e.g. WebGL raymarch in headless Chromium) to two small WebP files (light/dark), tones baked into a narrow band so text over any edge still passes AA. CSS-only fallback: a blurred conic + radial gradient blob with mask. Place fixed bottom-right, `z-index:-1`, hidden below 480px wide or moved fully off the content column.

If a project truly wants real-time 3D (marketing hero only): lazy-load, poster image first, `IntersectionObserver` + `visibilitychange` pause, DPR ≤ 1.5, dispose on unmount, skip under reduced motion or low-power.

## Tokens
| Token | Pearl | Graphite |
|---|---|---|
| `--th-bg` | 220 14% 95% | 220 10% 9% |
| `--th-surface` | 220 16% 98% | 220 9% 13% |
| `--th-surface-2` | 220 12% 92% | 220 8% 17% |
| `--th-text` | 220 20% 12% | 220 15% 93% |
| `--th-muted` | 220 9% 38% | 220 8% 68% |
| `--th-accent` | 214 30% 38% | 210 40% 72% |
| `--th-border` | 220 10% 82% | 220 8% 24% |

## Components
Primary button = chrome + bevel + dark label. Active nav = 3px chrome bar + weight. Tables: matte, hairline rules, no chrome inside. Key KPI figure may sit on a small chrome plate.

## Reference implementation
Field test in a production React + Tailwind + shadcn app: one chrome ribbon pre-rendered offline to `liquid-{light,dark}.webp` (~15 KB) fixed bottom-right; the first full-contrast version sat behind phone text and was rejected in review; `ambient-still` pauses ambient motion; focus ring fixed with `outline` because theme box-shadows hid it.

Field lessons (v1.1): polished chrome marks only the selected thing (nav item, tab, pressed segment, switch knob) — drop the brand side stripe where chrome already marks it; selected appearance tiles use the chrome finish like other selected controls; the sculpture's edge is feathered so slivers between panels melt into the canvas; anodised primaries keep the brand colour with a fixed shade so white labels stay AA in dark. Shared patterns: `references/app-patterns.md`.

## Overlay motion
Overlays slide 6px over 260ms with a heavy ease. Tokens `--th-enter-dur`, `--th-enter-ease`, `--th-enter-y`, `--th-enter-scale`; every theme leaves in 120ms. All themes side by side: `references/motion-signatures.md`.

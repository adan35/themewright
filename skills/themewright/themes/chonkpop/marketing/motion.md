# Motion

The whole site moves on **four curves**. Pick by intent, never invent a new one.

| Token | Curve | Use | Duration |
|---|---|---|---|
| `--ease-spring` | `cubic-bezier(.34,1.7,.5,1)` | hover press, pop, scale, rotate, dropdown open | .3s (.5s for big pieces) |
| `--ease-travel` | `cubic-bezier(.3,1.15,.5,1)` | sliding tab indicator, menu slide, color travel | .3s |
| `--ease-out-back` | `cubic-bezier(.34,1.56,.64,1)` | small icon nudges (chevron, arrow) | .2s |
| `--ease-drop` | `cubic-bezier(.16,1,.3,1)` | big drop-in from scale 5 → 1 | scroll-linked |
| plain `ease` | — | color / background / border only | .15s |

Rule: **transform props get the spring; paint props get .15s ease.**
`transition: translate .3s var(--ease-spring), background .15s ease;`

Prefer the individual properties `translate`, `scale`, `rotate` over `transform` so they can animate independently.

## Hover recipes

```css
/* 1. Press (buttons, cards, code blocks, dropdown triggers) */
.x:hover .face { translate: .25rem .25rem; }       /* shadow stays, face sinks */

/* 2. Lift (footer social icons) */
.icon:hover { color: var(--c-yellow); transform: translateY(-2px); }

/* 3. Chevron nudge */
.has-chevron:hover .chevron { rotate: 180deg; transition: rotate .3s var(--ease-spring); }

/* 4. Link fill */
.link:hover { background: var(--c-blurple); color: #fff; text-decoration-color: transparent; }

/* 5. Staggered children (nav dropdown items) */
.menu[open] li { transition: translate .5s var(--ease-spring) calc(var(--i) * 45ms); }
```

Wrap fancy hovers in `@media (hover: hover) and (prefers-reduced-motion: no-preference)` so touch devices and reduced-motion users get the static state.

## Scroll-driven reveals (no JS)
`tokens.css §8` ships the `.fx` system: a section gets `.fx-timeline`, children get `.fx .fx-fade-up` (or `fx-zoom`, `fx-tilt`, `fx-drop-in`, `fx-parallax`, `fx-drift`). Composite effects stack because each slot (`--fx-o` opacity, `--fx-t` translate, `--fx-s` scale, `--fx-r` rotate, `--fx-f` filter) is a separate animation name.

Tune per element: `style="--fx-distance:3rem; --fx-start:entry 10%; --fx-end:cover 30%"`.
Stagger: give siblings increasing `--fx-start` (`entry 20%`, `entry 28%`, `entry 36%`).
Browsers without `animation-timeline` simply show the final state — never hide content by default.

## Signature moments
- **Hero headline sink** (mobile): headline translates down `5vw` as you scroll (`animation-timeline: scroll()`), feels heavy.
- **Mascot tilt**: hero illustration rotates to `-5deg` linked to scroll.
- **Logo river**: 4–5 rows of client logos, each a different speed (66s, 72s, 78s, 84s, 90s) so rows drift apart. Pause on hover.
- **Jelly "shock"**: on hover of a character/illustration, scale to `.94` with `--ease-zap` (overshooting `linear()` curve) — a cartoon wobble.
- **Mode toggle**: view-transition with `.3s var(--ease-spring)` between page states.

## Logo animation (for YOUR mark — never reuse Sentry's)
Build the logo as inline SVG with separate `<path>`s, then:

```css
/* draw-on stroke, then fill pops in */
.logo path { stroke: currentColor; stroke-width: 3; fill: transparent;
  stroke-dasharray: 1; stroke-dashoffset: 1; /* needs pathLength="1" on each path */
  animation: draw .8s var(--ease-out) forwards, fill .2s ease .7s forwards; }
@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes fill { to { fill: currentColor; } }

/* hover: mark bounces, wordmark letters ripple */
.logo:hover .mark { animation: bonk .5s var(--ease-zap); }
@keyframes bonk { 40% { scale: .88 1.1; rotate: -6deg; } }
.logo:hover .letter { animation: hop .4s var(--ease-spring) calc(var(--i) * 30ms); }
@keyframes hop { 50% { translate: 0 -4px; } }
```

## Performance
- Animate only `translate/scale/rotate/opacity/filter`. Never width/height/top/left.
- `will-change` only on long-running layers (marquees); remove when paused.
- Infinite animations pause when off-screen (`IntersectionObserver` toggling `animation-play-state`) and under reduced motion.

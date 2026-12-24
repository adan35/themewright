# Aurora — implementation spec (v1.2.0)

## Design intent
Ambient light, not decoration. A fixed, slow mesh of three or four colour fields lives **behind** the app. Everything you read or type into sits on stable, near-opaque surfaces. The gradient is the theme's identity, so generic "avoid gradients" advice from other skills does not apply here — it applies only *inside* reading surfaces.

## Field
One fixed element behind the app:
```css
[data-tw-theme="aurora"] body::before {
  content: ""; position: fixed; inset: -20%; z-index: -1; pointer-events: none;
  background:
    radial-gradient(40% 50% at 15% 20%, hsl(var(--au-teal) / .55), transparent 70%),
    radial-gradient(45% 55% at 85% 15%, hsl(var(--au-violet) / .55), transparent 70%),
    radial-gradient(50% 50% at 70% 85%, hsl(var(--au-rose) / .45), transparent 70%),
    hsl(var(--th-bg));
  animation: au-drift 90s ease-in-out infinite alternate;
}
@keyframes au-drift { to { transform: translate3d(4%, -3%, 0) rotate(4deg) scale(1.05); } }
```
Pause: `[data-tw-motion="paused"]`, `prefers-reduced-motion: reduce`, and hidden tab (`visibilitychange` → `data-tw-hidden`) set `animation-play-state: paused` (or `animation: none`). The pause preference persists in `localStorage` (`themewright.motion`).

## Tokens
| Token | Light | Dark |
|---|---|---|
| `--th-bg` | 230 40% 97% | 240 30% 7% |
| `--th-surface` | 0 0% 100% / .92 → use opaque 230 40% 99% | 240 25% 11% |
| `--th-text` | 235 30% 14% | 230 30% 95% |
| `--th-muted` | 235 12% 38% | 230 12% 70% |
| `--th-accent` | 255 75% 56% | 255 100% 76% |
| accent gradient | 255 75% 56% → 220 80% 52% | 255 90% 70% → 200 90% 62% (dark label) |

## Components
Primary button: gradient fill, label contrast checked at **both** stops. Cards: opaque surface, 1px border `accent/.18`, tinted wide shadow. Tables and inputs: no gradient. Charts: series in field hues at full saturation; area fills gradient to transparent. Sidebar: stable surface, active item with a 3px gradient indicator **and** weight.

## Quiet regions
Keep the page header area and the main content column calm: the field's brightest pools sit at the corners and behind the sidebar edge, never behind the primary table.

## Reference implementation
Field test in a production React + Tailwind + shadcn app: a stored `motion = 'off'` preference pauses a 96s drift; field on a fixed layer behind the shell.

Field lessons (v1.1): no blur — frosting a soft gradient changes nothing visible and re-blurring over a moving layer costs frames; dialog/sheet sticky footers and raised chips (active tab) use their surface, not page ground; the drift pauses while the tab is hidden (`visibilitychange`); dialog scrim is midnight, not grey, with no full-screen blur. Shared patterns: `references/app-patterns.md`.

## Overlay motion
Overlays float up 16px over 420ms. Tokens `--th-enter-dur`, `--th-enter-ease`, `--th-enter-y`, `--th-enter-scale`; every theme leaves in 120ms. All themes side by side: `references/motion-signatures.md`.

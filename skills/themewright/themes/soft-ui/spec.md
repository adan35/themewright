# Soft UI — implementation spec (v1.2.0)

## Design intent
One material, lit from the top-left. Things you press are raised; things you type into, and things currently pressed or selected, are inset. Pure 2020-style neumorphism fails usability (invisible boundaries, grey-on-grey text), so this is **Soft UI Evolution**: every control also has a quiet 1px border and every state also has an indicator (accent text, icon, bar).

## Tokens
| Token | Light | Dark |
|---|---|---|
| `--th-bg` / `--th-surface` | 220 18% 92% | 222 14% 17% |
| `--th-hi` (highlight) | 0 0% 100% / .9 | 222 14% 24% / .9 |
| `--th-lo` (shade) | 220 20% 70% / .55 | 222 20% 6% / .8 |
| `--th-text` | 222 25% 18% | 220 15% 92% |
| `--th-muted` | 222 12% 36% | 220 10% 70% |
| `--th-border` | 220 15% 80% | 222 12% 26% |
| `--th-accent` | 245 70% 58% | 245 90% 74% |

Shadows: `--th-raise-sm: -2px -2px 5px hsl(var(--th-hi)), 2px 2px 5px hsl(var(--th-lo))`; `--th-raise: -4px -4px 10px …, 4px 4px 10px …`; `--th-raise-lg: -8px -8px 20px …, 8px 8px 20px …`; `--th-inset: inset 2px 2px 5px hsl(var(--th-lo)), inset -2px -2px 5px hsl(var(--th-hi))`.

## Components
- **Button**: raised-sm; pressed → inset (no translate). Primary: accent fill, raised with the shade tinted by the accent, white label ≥ 4.5:1.
- **Input/select/date**: inset well, 1px border, accent outline on focus.
- **Checkbox/radio**: inset box; checked → accent fill + white check. **Switch**: inset track, raised knob; on = accent track + knob moves.
- **Tabs/segmented**: container inset; active segment raised + accent label.
- **Table**: one raised card; rows flat; 1px dividers; selection = accent/0.10 tint + check.
- **Dialog**: raised-lg + border; scrim. **Menu**: raised + border, active row inset.
- **Toast**: raised + status icon + status-coloured title.
- **Empty/loading/error**: inset well with icon; skeleton = flat blocks in a slightly darker base.

## Depth scale
Small (≤ 40px tall): 2/5. Medium (cards): 4/10. Large (dialogs): 8/20. Never use the large depth on dense UI.

## Fallbacks
Forced colors or low-power: `box-shadow: none; border: 1px solid` everywhere; selected uses `Highlight`.

## Reference implementation
Field test in a production React + Tailwind + shadcn app: Tailwind `shadow-*` utilities read `--elev-*` variables so a theme restyles depth without editing components; `shadow-field` / `shadow-pressed` added (0 by default); Soft UI Evolution radius 12px; press = inset without scale; an Impeccable pass made the off-switch knob visible.

Field lessons (v1.1): press sinks in only (no scale) so neighbours don't jitter; one level of embossing (a card in a card or dialog sits flat); the current section in an inner settings nav is shown pressed, like the main sidebar; dark dividers lifted; selection and caret take the brand colour; static shadows only (old PCs). Shared patterns: `references/app-patterns.md`.

## Overlay motion
Overlays swell from 97% in place over 240ms. Tokens `--th-enter-dur`, `--th-enter-ease`, `--th-enter-y`, `--th-enter-scale`; every theme leaves in 120ms. All themes side by side: `references/motion-signatures.md`.

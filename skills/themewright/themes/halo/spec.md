# Halo — implementation spec (v1.0.0)

## Design intent
A first-party system app feels calm because it separates two things most apps mix: **what you read** and **what you operate**. Halo gives each its own material. Content sits on solid paper. Controls float above it on thin glass. If a card looks like glass, it is wrong; if the sidebar looks like a wall, it is wrong.

The structure follows Apple's public guidance for its current design language (glass for the navigation and control layer only, concentric shapes, scroll edge effects instead of bars, colour used sparingly). It copies no assets, icons or names. On non-Apple devices it falls back to Inter.

## Tokens (light / dark)
| Token | Light | Dark |
|---|---|---|
| `--th-bg` | 240 11% 96% | 240 6% 5% |
| `--th-surface` | 0 0% 100% | 240 4% 11% |
| `--th-surface-2` | 240 8% 95% | 240 3% 17% |
| `--th-text` / `--th-muted` | 240 4% 11% / 240 3% 38% | 240 11% 96% / 240 5% 68% |
| `--th-border` (fields, 3:1) | 240 3% 56% | 240 3% 46% |
| `--th-accent` (text, marks) | 211 100% 40% | 209 100% 66% |
| primary fill, white label | 211 100% 44% | same |
| glass | white / .66 | 240 4% 16% / .62 |
| glass, solid fallback | white | 240 4% 13% |
| overlay glass | white / .86 | 240 4% 14% / .86 |

Lit edge: `inset 0 1px 0 white/.9` light, `white/.14` dark. Hairline: a half-pixel ring, `0 0 0 .5px`.

## Concentric corners
`inner radius = outer radius - gap`. The sidebar is 24px with items 6px inside it, so items are 18px. A menu is 18px with 6px padding, so items are 12px. When the result is below 4px, use 4px. Never repeat the outer value inside.

## Surfaces
- **Sidebar:** the layout box keeps its size; the panel is a pseudo-element inset by 8px. Switching themes does not move the page.
- **Top bar:** has no background, border or shadow of its own. A gradient of the page colour runs from solid to clear past its bottom edge, so rows dissolve under the controls. Each control in it is its own glass capsule.
- **Cards, tables, forms, charts:** solid, almost flat. No blur anywhere in content.
- **Menus, dialogs, toasts, tooltips:** 86% glass with one blur. A drawer that holds a form is solid.

## Components
Buttons are capsules: one filled blue per view, secondary a grey fill with no border, ghost bare. Fields are solid with a real edge, because a borderless grey field reads as disabled. Segments are a grey capsule holding a white one. A switch is green when on and carries a tick, so it does not depend on colour.

## Motion
| What | Value |
|---|---|
| Hover, press, colour | 200ms, `cubic-bezier(.22, 1, .36, 1)` |
| Menu, dialog, toast opening | spring 0.4s, bounce 0.18, from 94% and 12px lower |
| Closing | 120ms, no spring |
| Switch knob | spring 0.35s, bounce 0 |

Springs are `linear()` easings from `skills/motion/bin/spring.mjs`. Labels never ride a transform; press feedback is a deeper tone.

## Accessibility and rendering fallbacks
Solid panes under `prefers-reduced-transparency`, without `backdrop-filter`, and on low-power devices (`data-tw-lite`). `prefers-contrast: more` adds real borders. Forced colors: Canvas panes with CanvasText borders.

## Performance
One blurred panel at rest. The scroll edge is a gradient on purpose: a blur that content scrolls under repaints on every frame.

## Anti-patterns
Glass cards. Glass on glass. A grey-on-grey field without an edge. Two blue buttons side by side. Tinting the glass with the brand colour everywhere.

## Reference implementation
`theme.css` in this folder is the stylesheet that passed the browser harness on the fixture app. Read it for exact values; adapt its selectors to the app.

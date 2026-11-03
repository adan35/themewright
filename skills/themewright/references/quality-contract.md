# Shared premium-quality contract

Every theme must satisfy this list on every surface in scope. Themes change *materials*; this contract keeps *measurement* constant.

## Scale (pick once per project, record in contract.md)
| Axis | Default |
|---|---|
| Type | 12 / 13 / 14 / 16 / 18 / 22 / 28 / 36 (1.2–1.25 ratio); body 14 compact, 16 comfortable; line-height 1.4–1.5 text, 1.15–1.25 display |
| Spacing | 4px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 |
| Control height | 32 dense table controls · 36 compact desktop · 40 default · 44 touch (≤ 768px or coarse pointer) |
| Icon | 16 inline · 20 in buttons · 24 nav/touch; stroke matches text weight |
| Radius | small/control/card/dialog — four steps per theme, never arbitrary |
| Border | one structural weight + one hairline per theme |
| Content width | reading text ≤ 72ch; forms 480–640px; data views fluid with min column widths |
| Row density | 40px compact rows desktop, 48px comfortable, 56px touch lists |

Breakpoints are chosen from content (where the nav no longer fits, where a table needs to become cards), not from device names. Validate 360, 390, 768, 1024, 1440, 1920 plus every width where your layout changes.

## Surfaces to cover
Navigation, headers, sidebars, page layouts · buttons, links, icon actions, toolbars · inputs, selects, date controls, helper text, validation · checkboxes, radios, switches, tabs, filters · tables, pagination, selection, row actions · charts, legends, tooltips, numeric formatting · cards, dialogs, drawers, menus, notifications · loading, empty, error, success, disabled, permission states · portal-rendered elements and third-party widgets (date pickers, rich selects, chart libraries, toasts).

## Behaviour
- **Hierarchy:** one dominant accent; one obvious primary action per view; dense data is the quietest surface.
- **Numbers:** tabular figures, right-aligned in columns, consistent decimals; never reformat server-provided money.
- **Long content:** long labels wrap or truncate with a tooltip/title; translations up to +40% width; large numbers don't break cards; RTL mirrors directional icons.
- **Zoom & text size:** works at 200% zoom and with 1.25× text size without clipped controls.
- **Mobile keyboards:** inputs have correct `type`/`inputmode`/`autocomplete`; font-size ≥ 16px on phones (no iOS zoom); sticky footers don't cover focused fields.
- **Keyboard:** every action reachable; logical order; dialogs trap and return focus; Esc closes overlays; arrow keys in menus, tabs, radios.
- **Focus:** visible on every control in every theme, ≥ 3:1 against adjacent colours, implemented with `outline` (box-shadow themes can hide box-shadow rings).
- **Semantics:** real buttons/links/labels; `aria-invalid` + `aria-describedby` on errors; table headers; chart has a text or table alternative.
- **Contrast:** WCAG 2.2 AA — 4.5:1 text, 3:1 large text, 3:1 control boundaries and focus indicators. Measure against the worst-case background (translucent and gradient themes).
- **Motion:** 120–240ms UI transitions; ambient motion ≥ 60s loops, transform/opacity only, pausable and persisted; `prefers-reduced-motion` stops it.
- **Forced colors:** `@media (forced-colors: active)` keeps borders, focus and selection visible; decorative layers hidden.
- **Theme switching:** no layout shift; same geometry boxes so switching themes doesn't move content (radius/shadow/border can change; outer sizes stay within ±2px).
- **States:** loading (skeletons with reserved space), empty (one sentence + one action), error (what happened + retry), success, disabled (with reason where possible), no-permission (explain, don't hide silently).

Automated checks are evidence, not proof of accessibility compliance. Report them as such.

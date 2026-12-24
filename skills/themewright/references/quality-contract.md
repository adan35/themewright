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
| Row density | 40px compact rows desktop, 48px comfortable, 56px touch lists; a dense data mode on desktop / fine pointers only (26px rows, 24px heading band, 13px text) when the app offers a density switch |
| Number boxes | one width per kind (quantity, money, percent) so columns line up; reference 88 / 120 / 64 comfortable, 64 / 84 / 52 compact |
| Space above a list | compact desktop: first data row within ~200px of the top on a 768px-tall screen; sections 8px apart; never a frame inside a frame |

Put these in variables (`--ctl-h`, `--row-h`, `--head-h`, `--fs`, `--w-money`, …) so a density switch is one attribute, not a restyle (see `app-patterns.md` §2).

Breakpoints are chosen from content (where the nav no longer fits, where a table needs to become cards), not from device names. Validate 360, 390, 768, 1024, 1440, 1920 plus every width where your layout changes.

## Surfaces to cover
Navigation, headers, sidebars, page layouts · buttons, links, icon actions, toolbars · inputs, selects, date controls, helper text, validation · checkboxes, radios, switches, tabs, filters · tables, pagination, selection, row actions · charts, legends, tooltips, numeric formatting · cards, dialogs, drawers, menus, notifications · loading, empty, error, success, disabled, permission states · portal-rendered elements and third-party widgets (date pickers, rich selects, chart libraries, toasts).

## Behaviour
- **Alignment:** neighbours share edges: cards in a row have the same top and bottom, columns share one gutter, controls in a row share one baseline and height.
- **Hierarchy:** one dominant accent; one obvious primary action per view; dense data is the quietest surface.
- **Numbers:** tabular figures, right-aligned in columns, consistent decimals; never reformat server-provided money. Count-up animation for counts only, never money. Long figures shrink with their tile instead of spilling.
- **Labels:** sentence case for labels, table headings and nav groups (no small tracked capitals); one page-title style and one section-label style app-wide.
- **Tables:** headings sticky in every theme on a solid band with a firm rule; rows hold their size while loading; a changed row flashes once.
- **Data screens** (when present; `data-screens.md`): one line per item; currency once in the heading where rows show digits; compact table headings may be small capitals (the one exception to sentence case). Where the app already has them: a total row is one more row and covers all pages, summary cards fold to one line in compact, phone card lists get a Sort control. Style what exists; never add a feature the user did not ask for.
- **Work in progress:** buttons show a spinner without changing width and block double submits; a dirty form pins its Save bar; cheap destructive actions offer Undo.
- **Long content:** long labels wrap or truncate with a tooltip/title; translations up to +40% width; large numbers don't break cards; RTL mirrors directional icons.
- **Zoom & text size:** works at 200% zoom and with 1.25× text size without clipped controls.
- **Mobile keyboards:** inputs have correct `type`/`inputmode`/`autocomplete`; font-size ≥ 16px on phones (no iOS zoom); sticky footers don't cover focused fields.
- **Keyboard:** every action reachable; logical order; dialogs trap and return focus; Esc closes overlays; arrow keys in menus, tabs, radios.
- **Focus:** visible on every control in every theme, ≥ 3:1 against adjacent colours, implemented with `outline` (box-shadow themes can hide box-shadow rings).
- **Semantics:** real buttons/links/labels; `aria-invalid` + `aria-describedby` on errors; table headers; chart has a text or table alternative.
- **Contrast:** WCAG 2.2 AA — 4.5:1 text, 3:1 large text, 3:1 control boundaries and focus indicators. Measure against the worst-case background (translucent and gradient themes), in each state and in every combination of selected, hover and pressed (a toggle that is on, held down).
- **Motion:** 120–240ms UI transitions, 90–420ms for an overlay that opens (`motion-signatures.md`; a spring is judged by how long it feels, not by its tail), 120ms for anything that leaves; every one can be interrupted; ambient motion ≥ 60s loops, transform/opacity only, pausable and persisted; `prefers-reduced-motion` stops it. Text never rides a moving layer. No transform, transform transition, filter or animated opacity on anything that holds text meant to be read, on hover, press or focus. Chrome drops sub-pixel text rendering there and resamples the label; it reads as blur, worst at 100% screen scaling. Icons, images and knobs may move. A theme whose identity is a physical press (Chonkpop) moves the button by a few pixels of `top` / `left` instead: that is layout, not a layer. (`bin/frames.mjs` measures it.)
- **Forced colors:** `@media (forced-colors: active)` keeps borders, focus and selection visible; decorative layers hidden.
- **First paint:** the boot script applies every appearance axis (theme, light/dark, density, brand) before paint; no flash on reload.
- **Browser surfaces:** selection and caret in the accent; slim scrollbars on fine pointers; `color-scheme` matches the appearance.
- **Theme switching:** no layout shift; same geometry boxes so switching themes doesn't move content (radius/shadow/border can change; outer sizes stay within ±2px).
- **States:** loading (skeletons with reserved space), empty (one sentence + one action), error (what happened + retry), success, disabled (with reason where possible), no-permission (explain, don't hide silently).

Automated checks are evidence, not proof of accessibility compliance. Report them as such.

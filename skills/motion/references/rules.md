# Motion rules and values

## Values
| Moment | Felt time | Easing |
|---|---|---|
| Hover, press, colour | 100 to 150ms | `ease` |
| Tooltip, menu | 120 to 200ms | `--d-quick` (spring .25s, bounce 0) |
| Tabs, segment, switch | 250 to 350ms | `--d-smooth` (spring .4s, bounce 0) |
| Dialog, sheet, toast in | 300 to 400ms | `--d-smooth`, or bounce up to .2 if the theme is playful |
| Anything leaving | 100 to 160ms | `ease` |
| Page or theme change | 300 to 500ms | `cubic-bezier(.4, 0, .1, 1)` |
| Progress a person holds or waits for | as long as it takes | `linear` |

A spring's CSS duration is longer than it feels: 0.4s felt needs 590ms for the tail to settle. Judge by the felt time. Always use a spring's easing and its milliseconds together.

Never `ease-in` for something that answers the user: it hesitates exactly when they are watching.

## Springs
Two numbers, the same two as in SwiftUI: **duration** (how long it feels) and **bounce** (0 none, .15 brisk, .3 playful, over .4 a toy).
- Bounce belongs where the user threw something (a flick, a drag release). A dialog opened by a click has no momentum, so give it little or none.
- JS libraries: mass 1, stiffness `(2π / duration)²`, damping `4π(1 - bounce) / duration`. `bin/spring.mjs` prints both forms.

## Where things come from
- A menu grows from its button: `transform-origin` on the corner next to it. A dialog has no origin; it rises a little in the centre.
- Start from 93 to 98%, never from 0. Nothing real appears out of nothing.
- Travel 4 to 16px. A long slide makes the user wait and watch.
- Leave the way you came: a sheet that rose goes down.
- When one thing becomes another, move it instead of fading two: `flow()` for lists, view transitions for pages.

## Gestures
1. **Follow one to one** from the first pixel past a 4px threshold. Any lag reads as cheap.
2. **Catch it mid-flight.** On `pointerdown`, stop the animation and start from the position on screen, not from the target.
3. **Hand over speed.** Start the release spring at the pointer's speed over its last 80ms, not the last event alone.
4. **Decide by where it is heading:** `position + project(velocity)`, not only by distance. A short quick flick should close a sheet.
5. **Resist at edges** with `rubberband()`; a hard stop feels broken.
6. `setPointerCapture`, `touch-action`, and handle `pointercancel` like a release with no speed.
7. Every gesture has a button and a key that do the same (WCAG 2.5.7).

`spring`, `project` and `rubberband` are exported by `kit/spring.js`; `details.js` (sheet, toast) shows all seven rules in use.

## Scroll
- Do not fade sections up as they enter. It delays reading, breaks find-in-page and is the best-known sign of a generated page.
- Scroll-linked motion is for things that belong to scrolling: a header that condenses, a progress line, a scene that explains steps. Use `animation-timeline` inside `@supports (animation-timeline: scroll())` and design the still version first. Firefox support is recent, so check it before you rely on it.
- Never change scroll speed or take over the wheel.

## Groups
Stagger 20 to 40ms, at most 8 items, first load only. A list that is filtered or paged must not perform its entrance again.

## Performance
- Animate `translate`, `scale`, `rotate`, `opacity`, `clip-path`. For a growing shadow, fade a second layer that holds it.
- Blur is expensive where content moves under it. One blurred layer at a time; never animate its radius.
- `will-change` only on the thing about to move, and take it off again.
- Pause loops while the tab is hidden or the element is off screen. Loops only for real waiting.
- Many toasts or a stream: update what is there; do not start a new animation per message.

## Reduced motion
`prefers-reduced-motion: reduce` means less travel, not less feedback. Replace slides, scales and springs with nothing or a 120ms fade. Keep spinners (slower), progress, colour and focus. Check `matchMedia` in JS too: Web Animations and view transitions do not follow a CSS reset.

## Traps
- `transition: all` animates things you did not mean, such as a size that changes later.
- `display: none` cancels exits: use `transition-behavior: allow-discrete` with `overlay`, or remove the element after the exit has ended.
- An element centred with `transform` jumps when a keyframe sets `transform`. Centre with `translate` or `margin: auto`.
- A hover lift moves the edge out from under the pointer and flickers. Move a child, or do not move.
- `transitionend` does not fire if nothing changed or the tab is hidden. Back it with a timer.
- Hover effects stick on touch screens: put them inside `@media (hover: hover)`.
- `linear()` needs `@supports` with a curve as fallback.

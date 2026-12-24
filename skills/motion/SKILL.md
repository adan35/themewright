---
name: motion
description: Add or fix motion and micro-interactions so an interface feels smooth and finished - ready-made, accessible pieces (loading buttons, hold to delete, undo toasts, command palette, throwable bottom sheet, gliding tabs, patient form validation, one-time code, unsaved-changes bar, rolling counts, list reordering, dark mode reveal), real spring easings for CSS, and rules for what should move, how fast and why. Use when the user asks for animation, transitions, springs, micro-interactions, "make it feel smooth / alive / like Apple", gestures, toasts, or says motion feels janky, slow, cheap or too much. For choosing colours, type and layout use studio or themewright.
version: 0.1.0
license: MIT
---

# Motion: it moves because something happened

Good motion is noticed once and then only missed when it is gone. It answers three questions: *Did it hear me? Where did that come from? What changed?* Motion that answers none of them is decoration; leave it out.

## What is here
| Path | Use it for |
|---|---|
| `kit/details.css`, `kit/details.js`, `kit/spring.js` | The interactions, ready to ship. Copy all three side by side. No dependencies; works in any framework. |
| `examples/index.html` | All of them live, in every ThemeWright theme. Serve the plugin folder with a static server and open it. |
| `bin/spring.mjs` | Prints a real spring as CSS: `node bin/spring.mjs --duration 0.4 --bounce 0.15 --name pop`. |
| `references/kit.md` | Markup, functions, events and framework notes for each piece. **Read before using the kit.** |
| `references/rules.md` | Values, gestures, interruption, performance, reduced motion, traps. **Read before writing motion of your own, and for any review.** |

## How to work
1. **Look first.** Find the app's own motion: libraries (Motion, GSAP, react-spring), tokens, `transition` and `@keyframes` rules. Extend what is there. Never add a second animation library; never swap a working one for this kit.
2. **Name the moments.** List the places where the user acts or something changes, and say which question each motion answers. Rank by how often the moment happens:
   | How often | Motion |
   |---|---|
   | Hundreds of times a day (typing, arrow keys, shortcuts, switching rows) | none |
   | Many times a day (hover, tabs, menus) | 100 to 200ms, barely there |
   | Now and then (dialogs, sheets, toasts) | a spring that settles, 250 to 400ms felt |
   | Rarely (first run, a finished goal) | one authored moment |
3. **Pick the piece from the kit** when it fits. If it does not, build your own from `references/rules.md`.
4. **Wire the real thing.** A loading button wraps the real request; Undo really undoes; a failed save says so. Never fake success to show an animation.
5. **Check it running:** at normal speed, at 10% (DevTools > Animations), interrupted halfway, by keyboard, and with reduced motion on. Record frames or a short video if you can and look at them.
6. **Report** what moves, why, and what you did not test (a real phone, Safari, a screen reader).

## Rules that are never traded
1. **Text never rides a transform, filter or fade on hover, press or focus.** Chrome drops sub-pixel text rendering there and the label blurs. Press feedback is tone and shadow. Icons, knobs, images and overlays that are arriving may move.
2. **Every motion can be interrupted.** Opening then closing at once turns around from where it is. Transitions and springs do this; `@keyframes` restart, so keep them for things nobody can interrupt.
3. **Input is never blocked** by an animation. The screen reacts on press, not after the motion.
4. **Leave faster than you arrive:** about 120ms out, no bounce.
5. **Reduced motion keeps the meaning and drops the travel.** Things appear in place, colour still changes, progress still shows.
6. **Only `translate`, `scale`, `rotate`, `opacity`, `clip-path` move every frame.** Not `width`, `top`, `box-shadow` or `filter` on large areas. The exception is a size that opens to its content (`details`), once.
7. **One thing moves at a time for one reason.** If two motions compete, cut one.

## Reviewing motion ("review the animations", "why does this feel off")
Read-only unless a fix was asked for. Collect every transition and animation, then report the ones that break a rule: `where`, `what it does now`, `what to change it to`, `why` in one line, worst first. Common causes of "feels off", in the order to check: easing that starts slowly (`ease-in`, `linear`); too long for how often it happens; scaling from 0; growing from the centre when a button opened it; exit as slow as entry; a keyframe that restarts; everything fading up on scroll.

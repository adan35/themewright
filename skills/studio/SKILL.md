---
name: studio
description: Design and build a new screen, app or site from nothing (or from a sketch, screenshot or brief) so it looks made for its subject instead of generated - finds a direction in the subject itself, makes an accessible light and dark palette from one brand colour, lays out proven screen types (dashboard, list and detail, settings, onboarding, checkout, landing, pricing, sign-in, empty states), adds the small details that make it feel finished, and checks the result by eye. Use for "design a…", "build a landing page / dashboard / app screen", "redesign this", "make it look like this screenshot", "it looks generic / AI-made". To restyle an existing app with a named theme use themewright; for motion only use motion.
version: 0.1.0
license: MIT
---

# Studio: design it for this subject, not for a gallery

A screen is good when the person gets their answer faster and would recognise the product with the logo covered. Both come from the subject: its objects, its words, its numbers. Not from a style.

## What is here
| Path | Use it for |
|---|---|
| `references/direction.md` | How to find the direction. **Read before drawing anything.** |
| `references/screens.md` | What each kind of screen must answer, its layout and its usual mistakes. Read the sections you need. |
| `references/small-things.md` | The details people feel but do not name. **Read before you call it done.** |
| `bin/palette.mjs` | One brand colour in, light and dark tokens out, every text pair checked: `node bin/palette.mjs "#0f766e" --neutral tinted > brand.css` |
| `kit/foundation.css` | Measured, unbranded base for plain CSS projects: shell, buttons, fields, tables, states, overlays, compact density. All looks come from `--th-*` tokens. |
| `examples/kiln/` | A finished screen made this way. Look at how the subject decides the layout and the one strong colour. Do not copy its look. |

## Work in this order
1. **Read the room.** Existing repo: find the stack, components, tokens, fonts and tone, and use them. Its own design system wins over everything here. Images from the user: describe what you see (layout, spacing rhythm, type, colour, density, mood) in five lines before using them, and say what you will keep and what you will not. Reference means the same qualities, not a copy of someone's brand.
2. **Write the brief in four lines** (assume and say so; ask only if a wrong guess wastes the work):
   - *Who* is it for, and where are they when they use it?
   - *The question* the screen answers first.
   - *The action* most people take.
   - *Real content*: names, numbers and words from this subject. Longest name, biggest number, zero items.
3. **Find the direction** with `references/direction.md`: one idea from the subject, the one element that carries it, and what everything else gives up for it. Write it in three sentences. For a new product, offer two directions that differ in idea, not in colour, unless the user wants to see one straight away.
4. **Set the tokens** before any component: palette (`bin/palette.mjs`, or the app's), two type sizes that do the talking and three that work, a 4px spacing scale, four radii, one shadow idea. In Tailwind or shadcn projects write them into the app's own theme file.
5. **Lay it out in gray first.** With real content and no colour, the answer to the first question must already be the first thing you see. If not, no style will save it.
6. **Build it whole.** Every state: loading, empty, one item, too many, error, no permission, offline if it matters. Light and dark. 360px to 1440px. Keyboard. Real HTML elements.
7. **Give it its details** from `references/small-things.md`, and motion from the `motion` skill: at most one authored moment for each screen.
8. **Look at it.** Render it at 390 and 1440, light and dark, and look at the pictures. Then run `design-review`. Fix, look again. Two rounds as a rule, three at most.
9. **Hand it over**: what it is, the idea in one sentence, how to run it, what you did not check.

## Never
- Invent proof: no fake customers, logos, reviews, ratings or statistics. Leave a marked gap and say what belongs there.
- Ship a control that does nothing. A button works, or it is not there.
- Reach for the same look twice. Before you start, name the design you would make for any brief like this, then do not make that one.
- Decorate to fill space. Empty space next to the answer is the design.
- Trade away contrast, focus, zoom, target size or reduced motion for a look.

## Which skill for what
| Need | Skill |
|---|---|
| Restyle an existing app, add themes | `themewright` |
| Animation, gestures, micro-interactions | `motion` |
| A second opinion, a check before shipping | `design-review` |
| Everything by keyboard | `keyboard-first` |
| A spreadsheet in the app | `sheet-view` |

The plugin's agents do parts of this on their own when you want fresh eyes: `design-director` (step 3), `design-critic` (step 8), `motion-engineer` (step 7), `accessibility-auditor` (step 6).

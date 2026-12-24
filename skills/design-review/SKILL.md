---
name: design-review
description: Review a user interface the way a design lead would and say what to fix first - a checker that reads CSS, HTML, JSX, Vue and Svelte for 25 mistakes and "AI-made" habits, then a look at the rendered screens for hierarchy, layout, type, colour, states, words, motion and accessibility, with a short ranked list of findings. Use for "review / critique / audit this design", "why does this look generic / off / cheap", "is this ready to ship", "polish this page", or as the last step after building a screen. Read-only unless a fix was asked for. For a full pass of an app's themes use themewright audit.
version: 0.1.0
license: MIT
---

# Design review: few findings, all of them true

A review is worth something when the reader acts on it. Five findings that matter beat forty that are correct.

## 1. Run the checker
```bash
node <this skill>/bin/lint.mjs src            # or any files and folders; --json for tools, --rules for the list
```
It needs no build and no install. Exit code 1 means errors, so it can guard a CI job (`--strict` counts everything).

| Level | Means |
|---|---|
| `error` | Someone cannot use it: no focus, no name, too little contrast, no zoom, no reduced motion |
| `warn` | Feels rough: `transition: all`, labels that blur on hover, `100vh` on phones, z-index wars |
| `tell` | A habit of generated pages: purple gradients, gradient text, emoji icons, side stripes, stock words |

- A `tell` is a question, not a verdict. If the brand or theme chose it (Aurora has its gradients, Glass its blur), allow it: `--allow purple-gradient,gradient-text`, or a comment on the line above with the reason: `/* the brand's sunset. design-review-ignore: purple-gradient */`.
- It reads text, so it cannot see computed colours, overlaps or alignment. **A clean run is where the review starts.**

## 2. Look at it
Run the app and take screenshots at 390 and 1440, light and dark, of the real screen with real content. Then the states: empty, loading, error, longest name. No way to run it? Say so, review from code, and mark every visual finding as unseen.

Go in this order and stop noting small things once you have large ones:
1. **Five seconds.** What is this, and what is the first thing you see? Is that the most important thing? Cover the logo: whose product is it?
2. **The task.** Do what the person came to do. Count steps, hesitations, dead ends.
3. **Structure.** Edges that nearly align. Groups that are no closer inside than outside. Cards in cards. Everything the same size.
4. **Type and colour.** More than five sizes? Measure over 75 characters? Two accents? Gray on gray?
5. **States and edges.** Hover, focus, pressed, selected, disabled, and combinations. 360px, 200% zoom, no data, too much data.
6. **Words.** Verbs on buttons, one name for one thing, errors that say what to do.
7. **Motion.** Does each one say something? Can it be interrupted? Is it gone with reduced motion?
8. **Keyboard and screen reader.** Tab through once. Focus visible and never lost; names, roles, headings in order.

`themewright/bin/verify.mjs` measures overflow, contrast by pixels (at rest, hovered, pressed), target size and axe on a running page; use it when it is there.

## 3. Report
```
Verdict: one sentence. Ship / ship after 1 to 3 / rethink.

1. [blocks | hurts | polish] What is wrong, where (file:line or screen + element)
   Why it matters to the person using it.
   Fix: the smallest change that solves it, with the value.
...
Keep: one or two things that work, so nobody "fixes" them.
Not checked: …
```
- At most 7 findings, ranked by what it costs the user, not by how easy it is to spot. More of the same kind is one finding with a list of places.
- Each finding is something you saw or measured. Give the number ("3.1:1, needs 4.5:1").
- Taste is allowed if you say it is taste and give a reason someone could disagree with.
- No scores out of ten. They say nothing and invite arguing about the number.

## 4. If asked to fix
Take the findings in order, one kind at a time, in the project's own tokens and components. Fix causes: a wrong token once, not forty places. Do not redesign what was not a finding. Then run the checker and look at the same screenshots again, and show before and after.

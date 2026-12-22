# Components & page layout

## Page rhythm (top → bottom)
```
┌ Header ─ logo · nav (uppercase 14/700) · ghost "Demo" · pink CTA ┐  paper, sticky
├ Hero ─ GIANT chonk headline (2 lines) + right column: 1-line pitch + 2 CTAs (pink, yellow)
│        + maximalist original illustration overlapping the headline
├ Logo river ─ "The part where we name-drop customers" style heading + 3–5 marquee rows
├ Value props ─ 3 cards (h3 uppercase 30/700, body 16) each with a spot illustration
├ Big statement ─ h2-chonk 3 short lines ("Catch it. Fix it. Move on." rhythm)
├ Code section ─ press codeblock with copy button (turns lime + "Copied")
├ Dark section ─ deep-purple bg, white text, accents stay the same
├ Bottom CTA ─ boxed press-shadow panel, chonk headline, 2 CTAs
└ Footer ─ black bg, gray links → white on hover, social icons lift + turn yellow
```
Container: `max-width: 90rem; padding-inline: clamp(1rem, 4vw, 3rem)`. Section spacing: `clamp(5rem, 12vw, 10rem)`.

## Component specs

**Header** — 72px tall, paper bg; on scroll add a 3px black bottom border (`::after` fading in .15s). Nav items have a dropdown chevron that rotates on open; dropdown panel = white, 4px black border, radius .5rem, `--shadow-md`, items turn blurple/white on hover.

**Primary CTA** — `.cta.cta--primary` (pink). Secondary — `.cta.cta--yellow`. Max two CTAs side by side. Labels short, uppercase, a bit cheeky.

**Card** — white, 3px black border, radius 1rem, inside `.press-shadow` wrapper or with `box-shadow: var(--shadow-md)`. Title uppercase. Icon tile sits beside the title (flex row), never stacked above it; or use one spot illustration that breaks the card border.

**Dropdown / select** — pill trigger with 4px border, face presses `.125rem` on hover; panel springs open (`transform .3s var(--ease-spring)`).

**Tabs** — pill row; the active indicator is a blurple pill that slides with `--ease-travel` (a "scoop" shape: animate a `--scoop-r` radius custom property registered with `@property`).

**Code block** — One Dark theme on `#282c34`, 3px black border, .5rem press depth, copy button top-right: gray-200 on hover, lime when copied.

**Promo ticker** — thin black bar at very top, yellow/white uppercase text scrolling (`translate: -50%`), pauses on hover.

**Badges/pills** — 999px radius, 3px black border, 12/700 uppercase, .7px tracking, accent fill.

**Footer** — `#000` bg, links gray-400 → white, legal 12px, social icons 24px.

## Illustration direction
Original, maximalist, cartoon: thick black outlines (3–4px), flat fills from the accent palette, small halftone/"stippled dot" textures, isometric pixel-ish platforms, playful creatures and devices. Characters may overlap text and break container edges. Never reuse Sentry's bug mascots or scenes — commission/draw your own.

## Dark section rules
bg `--c-deep-purple`, text white, borders stay black only if on a lighter card; on dark bg use white 3px borders and white offset shadows (`.5rem .5rem 0 #fff`) or blurple. Put `.on-dark` on the section: it turns the shadow of every `.cta` and `.press-shadow` inside it white.

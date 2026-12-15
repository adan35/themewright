
# Chonkpop marketing kit

A design system reverse-engineered from the live sentry.io marketing site (Dec 2026): tokens, easing curves, component mechanics and motion rules taken from its computed CSS. It reproduces the **feel**, not the brand.

## The look in one line
Light paper background, black ink, 3–4px black outlines, **hard offset shadows (no blur)**, pill buttons that physically "press" on hover, huge squashed uppercase display type, loud accent fills (pink, blurple, yellow, lime), and everything moves on a **springy overshoot** curve.

```
paper #EFEFEF  ──  ink #191919 text, #000 outlines + shadows
accents: pink #FF4BC1 (primary CTA) · blurple #724EFF (links, focus, selection)
         yellow #FABD01 (secondary CTA) · lime #A3E81C (success) · orange #FF7D00
dark sections: deep-purple #181225 · violet #311A54
```

## Hard rules (never break)
1. **No brand copying.** Never use the Sentry name, logo, wordmark, mascot/bug characters, illustrations, copy lines ("Quit Buggin'") or their proprietary font *WonkyChonk*. Build original marks and illustrations in the same spirit.
2. **Shadows are solid offsets**: `4px 4px 0 #000` or `8px 8px 0 #000`. Never blurred drop shadows on brand surfaces.
3. **Outlines are thick**: 3px (`--border-w`) normal, 4px (`--border-w-bold`) on interactive things.
4. **One spring curve** for anything that moves on interaction: `cubic-bezier(.34,1.7,.5,1)`, 0.3s. Color changes are plain `0.15s ease`.
5. **Hover = press**: the face moves toward its shadow (`translate: .25rem .25rem`), the shadow stays. It must feel like a physical key.
6. **Every motion has a `prefers-reduced-motion: reduce` fallback**; marquees pause on hover and under reduced motion.
7. **Focus ring**: `4px solid` blurple, offset 0, always visible on `:focus-visible`.
8. Display type is UPPERCASE, tight line-height (0.8–0.9), huge (`clamp(4rem, 14vw, 17rem)`). Body is Rubik 16px/1.5.

## Workflow
1. Copy `tokens.css` into the project (or `@import` it). It contains tokens, base styles, all core components and the scroll-fx system. Do not re-invent values — use the variables.
2. Load fonts (all free, Google Fonts): **Rubik** 400/500/700/900, **Bowlby One** (display stand-in for WonkyChonk), **IBM Plex Mono**. See `typography-icons.md`.
3. Lay out the page with the section recipes in `components.md` (header → hero → logo river → value-prop cards → code block → dark section → big CTA → footer).
4. Add motion from `motion.md`: press hover on every clickable, `.fx` classes for scroll reveals, a logo-mark animation on load, and the **lively layer** (`lively.js`): art that follows the mouse, characters that zap/peek on hover, parts that wobble on scroll, sliding nav pill, drag-to-glide strips.
5. Icons: one set only, bold/round, per `typography-icons.md`.
6. Check against the checklist below, then screenshot at 1440px and 375px.

`starter.html` is a complete working page using every component — start from it for new pages.

## Review checklist
- [ ] Background is paper `#EFEFEF` (or deep-purple for dark sections), not pure white
- [ ] Every button/card has a black outline + solid offset shadow
- [ ] Hover on every button presses into its shadow with the spring curve
- [ ] Display headings uppercase, chunky, overlapping-tight leading
- [ ] Max 2 accent colors per section; pink = primary action only
- [ ] Links: black text, blurple 0.125em underline → hover fills blurple, text white
- [ ] At least one thing reacts to mouse move, one to hover and one to scroll (lively layer); all still with reduced motion
- [ ] Scroll reveals use `.fx-*` (CSS scroll timelines, zero JS) and degrade to static
- [ ] Reduced-motion tested; focus ring visible; contrast ≥ 4.5:1 (black on pink/yellow/lime passes; white text only on blurple/deep-purple/black)
- [ ] No Sentry name, logo, mascot, copy, or WonkyChonk font

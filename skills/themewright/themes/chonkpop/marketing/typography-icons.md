# Typography & icons

## Fonts (measured on sentry.io → free substitutes)
| Role | Sentry uses | Use instead | Why |
|---|---|---|---|
| Display / headings | WonkyChonk (proprietary, custom) | **Bowlby One** (Google) — or Rubik 900 | ultra-heavy, squat, poster feel |
| UI + body | Rubik 400/500/700 | **Rubik** (same, free) | rounded geometric sans |
| Code | IBM Plex Mono | **IBM Plex Mono** (same, free) | |

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bowlby+One&family=IBM+Plex+Mono:wght@500;600&family=Rubik:wght@400;500;700;900&display=swap" rel="stylesheet">
```

## Scale (measured)
| Token | Size / weight / tracking | Case |
|---|---|---|
| display | ~280px desktop (`clamp(4rem,14vw,17.5rem)`), lh .82 | UPPER |
| h2-chonk | 82–133px, lh .8–.85 | UPPER |
| h3 | 30px / 700, lh 1.2 | UPPER or sentence |
| lead | 18–28px / 400 | sentence |
| body | 16px / 400, lh 1.5 | sentence |
| ui / nav / button | 14px / 700, +0.05em (0.7px) | UPPER |
| label | 12–13px / 700, +0.06em | UPPER |
| code | 15px / 500 mono | — |

Tone of copy: short, cheeky, developer-in-joke ("Your agents have it from here"). Never borrow Sentry's actual lines.

## Icons
Measured: 24×24 viewBox, **stroke 3px** (heavy), round caps/joins, `currentColor`.
- Library: **Phosphor "bold"** or **Lucide with `stroke-width="2.75"`** + `stroke-linecap="round" stroke-linejoin="round"`. One library per project.
- Sizes: 16 (inline), 20 (buttons), 24 (nav/footer), 32–48 (feature spots, filled accent background circle + 3px black border).
- Checkmark for lists (exact site mask): `<path d="M3 8.3 6 11.7 13 4.3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` in a 16×16 viewBox, colored blurple.
- Icons in buttons sit left of the label with `.5em` gap; arrows nudge `translate: 2px 0` on hover with `--ease-out-back`.
- Feature "spot icons" (placed beside the card title, not above it): icon inside a 56px accent-colored tile, 3px black border, radius 1rem, `--shadow-sm`; tile rotates `-4deg` on card hover with the spring.

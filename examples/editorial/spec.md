# Editorial — implementation spec (v0.1.0)

## Design intent
A financial broadsheet: confident serif headlines, ruled columns, ink on warm paper, one oxblood accent. Premium through typography and restraint, not material effects.

## Tokens
| Token | Paper (light) | Night (dark) |
|---|---|---|
| `--th-bg` / `--th-surface` | 40 30% 96% | 30 8% 9% |
| `--th-surface-2` | 38 22% 91% | 30 7% 14% |
| `--th-text` | 20 12% 10% | 40 25% 90% |
| `--th-muted` | 25 8% 34% | 35 10% 68% |
| `--th-rule` | 30 10% 78% | 30 6% 24% |
| `--th-accent` | 352 62% 34% | 352 70% 72% |

## Surfaces
Cards lose their box: no fill change, no shadow, no radius. A section is a 3px double rule (`border-top: 3px double ink`) above its title and a hairline below the header. Overlays keep one soft shadow.

## Typography
Serif display (`Charter, 'Bitstream Charter', Georgia, serif`), titles 30-34px. Eyebrows and table headers in small caps, 11.5px, tracking 0.08em. Figures tabular.

## Components
Primary button: ink fill, paper text, 2px radius. Links and active nav: oxblood. Tables: ledger with 2px ink header rule. Charts: ink + stone, oxblood highlight.

## Appearance, motion, accessibility, performance, anti-patterns, acceptance
As in theme.json. Forced colors: rules → CanvasText. Reduced motion: no transitions.

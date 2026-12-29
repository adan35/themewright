# Motion signatures: how each theme arrives

A theme should be recognisable with your eyes half shut, from the way a dialog opens. Everything else about motion is shared (`quality-contract.md`, Motion): short, interruptible, never on text under the pointer.

Four tokens carry the signature, so a component is written once:

| Token | Meaning |
|---|---|
| `--th-enter-dur` | length on the clock. A spring needs longer than it feels |
| `--th-enter-ease` | curve or spring |
| `--th-enter-y` | distance it travels, upward |
| `--th-enter-scale` | size it starts from |

| Theme | Duration | Travel | Starts at | Character |
|---|---|---|---|---|
| Halo | 550ms spring (feels like 350) | 12px | .94 | a sheet of glass settling, no visible bounce |
| Glass | 320ms, long ease-out | 10px | .97 | floats up into focus |
| Soft UI | 240ms | 0 | .97 | swells out of the surface it is made of |
| Aurora | 420ms, long ease-out | 16px | 1 | drifts in, never scales |
| Liquid Metal | 260ms, firm in and out | 6px | 1 | a drawer in a good machine |
| Neubrutalism | 90ms | 6px | 1 | slapped onto the page |
| Chonkpop | 300ms spring with bounce | 0 | .96 | pops, once |
| Chonkpop, dark | 160ms, firm in and out | 4px | 1 | a key coming up |
| Excel | 0 | 0 | 1 | it is simply there, like a cell editor |

## Using them
```css
.dialog { opacity: 0; translate: 0 var(--th-enter-y); scale: var(--th-enter-scale); transition: opacity 120ms ease, translate 120ms ease, scale 120ms ease, overlay 120ms allow-discrete, display 120ms allow-discrete; }
.dialog[open] { opacity: 1; translate: 0 0; scale: 1; transition: opacity 120ms ease, translate var(--th-enter-dur) var(--th-enter-ease), scale var(--th-enter-dur) var(--th-enter-ease), overlay var(--th-enter-dur) allow-discrete, display var(--th-enter-dur) allow-discrete; }
@starting-style { .dialog[open] { opacity: 0; translate: 0 var(--th-enter-y); scale: var(--th-enter-scale); } }
@media (prefers-reduced-motion: reduce) { .dialog, .dialog[open] { transition: none; } }
```
- Every theme leaves the same way: 120ms, no bounce. Leaving is the user's decision and needs no show.
- A menu grows from its button (`transform-origin`), a drawer from its edge, a toast from where toasts live. Only distance, scale and curve come from the theme.
- With a library: Radix and shadcn read the same tokens through `data-[state=open]`; Motion takes the spring numbers from `motion/bin/spring.mjs`.
- Browsers without `@starting-style` show the overlay at once. That is a fine fallback; do not add a script for it.
- A new theme sets all four. Say in its spec what the movement is like in the world ("slapped onto the page"), then choose numbers.

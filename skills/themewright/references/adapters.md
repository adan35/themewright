# Platform adapters

The design workflow is portable; implementations are not. Inspect the existing styling architecture first, then follow the matching adapter. Support levels are honest:

| Adapter | Level | Evidence |
|---|---|---|
| Plain HTML/CSS (`data-tw-theme` on `<html>`, CSS variables) | **Tested** | ThemeWright fixture app, e2e run in CI (`npm run e2e`) |
| React + Tailwind + shadcn/ui (Vite) | **Field-tested by hand, not by ThemeWright's automated suite** | Five themes built this way in a production POS (see theme specs' "Reference implementation") |
| Next.js / other SSR React | General guidance | — |
| Vue / Nuxt, Svelte / SvelteKit, Angular | General guidance | — |
| React Native, Flutter, SwiftUI, Jetpack Compose | Experimental guidance (design tokens only) | — |
| Email templates, canvas-only apps, terminal UIs | Unsupported | — |

## Plain HTML / any CSS-variable app (tested)
- One stylesheet per theme scoped to `:root[data-tw-theme="<id>"]`; dark via the app's own dark class/attribute combined: `:root[data-tw-theme="glass"].dark`.
- `TW integrate --html index.html --themes a,b --initial none` writes the first-paint boot script and `<link>` tags between markers; `--css-entry src/index.css` writes `@import`s instead; `--manifest public/themes.json` writes the picker list.
- The picker sets `localStorage['themewright.theme']` and the attribute; "no theme" removes both.

## React + Tailwind + shadcn/ui
- shadcn tokens (`--background`, `--card`, `--primary`, `--ring`, …) are alpha-free HSL triplets used as `hsl(var(--x) / <alpha>)`. Keep them that way; put alpha-bearing material values in theme-prefixed variables.
- Restyle depth through variables Tailwind reads (e.g. `boxShadow: { md: 'var(--elev-md)' }`) instead of editing every component; add `data-slot` attributes to primitives that themes need to target.
- Use existing primitives (Button, Input, Dialog, DropdownMenu, Table, Sonner/Toast). Portals render into `document.body` — theme selectors must live on `<html>`, not on the app root, so portals inherit.
- next-themes owns light/dark; ThemeWright's theme is a second axis. Boot script sets both before paint to avoid a flash.
- Tailwind copies `.bg-background` rules into `body { @apply bg-background }`; target `[class~='bg-background']` if you need the class only.
- Focus rings: a custom property holding `var(--tw-ring-shadow)` resolves on `<html>`; spell ring variables out per rule, or use `outline`.
- Density: size utilities on primitives read variables (`h-[var(--ctl-h)] px-[var(--btn-px)]`); `:root[data-density='compact']` changes the variables.
- Theme-only utilities through custom variants (`addVariant('soft', '.soft &')`, `addVariant('coarse', '@media (pointer: coarse)')`) keep per-theme tweaks next to the component instead of in a global override.
- Parallel theme work: each theme owns one style file and one registration file; shared lists name every theme up front with `ready: false` until shipped (`app-patterns.md` §1).
- Motion: wrap the app in the motion library's reduced-motion config (`<MotionConfig reducedMotion="user">`) and keep a CSS reduced-motion safety net.

## SSR (Next.js, Nuxt, SvelteKit, Remix)
- Read the saved theme on the client only; render the server HTML theme-neutral or from a cookie, and set the attribute in an inline `<head>` script before hydration. Suppress hydration warnings only on `<html>` attributes.
- Never read `localStorage` during render.

## Vue / Svelte / Angular
- Same CSS-variable layer. Picker as a component in the framework's idiom (Vue composable/Pinia, Svelte store, Angular service + `DOCUMENT` injection). Angular: put theme styles in global `styles` (ViewEncapsulation would scope them away from portals/CDK overlays).

## Native (experimental)
Translate tokens, scale and states, not CSS: SwiftUI `Environment` + asset catalogs, Compose `MaterialTheme` with custom `ColorScheme`/`Shapes`/`Typography`, Flutter `ThemeExtension`. Blur/glass: use platform materials (`.ultraThinMaterial`, `RenderEffect`) and respect system Reduce Transparency / Reduce Motion.

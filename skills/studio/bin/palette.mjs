#!/usr/bin/env node
// One brand colour in, a complete light and dark token set out, with every text and control pair checked against WCAG AA.
// Usage: node palette.mjs "#0f766e" [--neutral tinted|pure|warm|cool] [--name brand] [--json]
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const lin = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
const gam = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)
const parse = (hex) => { const m = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(hex); if (!m) throw new Error(`"${hex}" is not a hex colour such as #0f766e`); const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) }

// OKLCH (Björn Ottosson's Oklab): equal steps of lightness look equal in every hue, which HSL does not give.
function toLch(rgb) {
  const [r, g, b] = rgb.map(lin)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360]
}
function raw([L, C, H]) {
  const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
}
/** Keeps lightness and hue, gives up colourfulness until a screen can show it. */
function toRgb([L, C, H]) {
  while (C > 0 && raw([L, C, H]).some((x) => x < -0.0005 || x > 1.0005)) C -= 0.002
  return raw([L, Math.max(C, 0), H]).map((x) => gam(Math.min(1, Math.max(0, x))))
}
/** "h s% l%", the form the --th-* tokens use. Rounded first, so what is checked is what is printed. */
function triplet(rgb) {
  const max = Math.max(...rgb), min = Math.min(...rgb), d = max - min, l = (max + min) / 2
  const h = !d ? 0 : max === rgb[0] ? ((rgb[1] - rgb[2]) / d + 6) % 6 : max === rgb[1] ? (rgb[2] - rgb[0]) / d + 2 : (rgb[0] - rgb[1]) / d + 4
  return [Math.round(h * 60) % 360, Math.round((d ? d / (1 - Math.abs(2 * l - 1)) : 0) * 100), +(l * 100).toFixed(1)]
}
const show = ([h, s, l]) => `${h} ${s}% ${l}%`
function lum([h, s, l]) {
  s /= 100; l /= 100
  const f = (n) => { const k = (n + h / 30) % 12; return lin(l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) }
  return 0.2126 * f(0) + 0.7152 * f(8) + 0.0722 * f(4)
}
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const make = (L, C, H) => triplet(toRgb([L, C, H]))
/** The lightness nearest to `L` at which every [other colour, ratio] pair holds. */
function near(L, C, H, pairs) {
  for (let d = 0; d <= 1; d += 0.005) for (const l of [L - d, L + d]) {
    if (l < 0 || l > 1) continue
    const c = make(l, C, H)
    if (pairs.every(([o, min]) => contrast(c, o) >= min)) return c
  }
  throw new Error('no lightness of this colour reaches the contrast asked for')
}

const NEUTRAL = { tinted: (h, c) => [Math.min(c, 0.1) * 0.08, h], pure: () => [0, 0], warm: () => [0.006, 70], cool: () => [0.008, 255] }
/** The pairs that must hold, by token name. Exported for the tests and for `--json`. */
export const PAIRS = [['text', 'bg', 7], ['text', 'surface', 7], ['text', 'surface-2', 7], ['muted', 'bg', 4.5], ['muted', 'surface', 4.5], ['muted', 'surface-2', 4.5], ['accent-text', 'accent', 4.5], ['accent', 'surface', 4.5], ['accent', 'bg', 4.5], ['accent', 'select-bg', 4.5], ['select-text', 'select-bg', 7], ['border', 'surface', 3], ['border', 'bg', 3], ['ring', 'bg', 3], ['danger', 'surface', 4.5], ['danger', 'bg', 4.5], ['success', 'surface', 4.5], ['success', 'bg', 4.5], ['warning', 'surface', 4.5], ['warning', 'bg', 4.5]]

export function palette(hex, { neutral = 'tinted' } = {}) {
  if (!NEUTRAL[neutral]) throw new Error(`--neutral is one of ${Object.keys(NEUTRAL).join(', ')}`)
  const [L, C, H] = toLch(parse(hex)), [nC, nH] = NEUTRAL[neutral](H, C)
  const n = (l) => make(l, nC, nH)
  const build = (dark) => {
    const t = dark ? { bg: n(0.17), surface: n(0.215), 'surface-2': n(0.26), text: n(0.955) } : { bg: n(0.972), surface: [0, 0, 100], 'surface-2': n(0.952), text: n(0.2) }
    const grounds = [[t.bg, 4.5], [t.surface, 4.5], [t['surface-2'], 4.5]]
    t.muted = near(dark ? 0.72 : 0.5, nC, nH, grounds)
    t.border = near(dark ? 0.52 : 0.66, nC, nH, [[t.bg, 3], [t.surface, 3]])
    t.rule = n(dark ? 0.31 : 0.905)
    t['select-bg'] = make(dark ? 0.3 : 0.945, Math.min(C, dark ? 0.06 : 0.03), H)
    const on = [[t.bg, 4.5], [t.surface, 4.5], [t['select-bg'], 4.5]]
    t.accent = near(dark ? Math.max(L, 0.7) : L, C, H, on)
    t['accent-text'] = contrast([0, 0, 100], t.accent) >= 4.5 ? [0, 0, 100] : make(0.17, nC, nH)
    t.select = t.ring = t['chart-1'] = t.accent
    t['select-text'] = t.text
    t['chart-2'] = n(dark ? 0.45 : 0.78)
    for (const [id, l, c, h] of [['danger', 0.53, 0.19, 27], ['success', 0.5, 0.12, 155], ['warning', 0.52, 0.12, 65]]) t[id] = near(dark ? 0.76 : l, c, h, on.slice(0, 2))
    return t
  }
  const light = build(false), dark = build(true)
  const bad = [light, dark].flatMap((t, i) => PAIRS.filter(([a, b, min]) => contrast(t[a], t[b]) < min).map(([a, b]) => `${i ? 'dark' : 'light'}: ${a} on ${b}`))
  if (bad.length) throw new Error(`these pairs miss their contrast: ${bad.join('; ')}`)
  const given = triplet(parse(hex)), notes = []
  if (Math.abs(given[2] - light.accent[2]) > 1) notes.push(`On light screens the colour had to ${light.accent[2] < given[2] ? 'darken' : 'lighten'} to ${show(light.accent)} so that its text can be read. Keep the exact brand colour for the logo and large shapes.`)
  if (C > 0.05 && Math.min(Math.abs(H - 27), 360 - Math.abs(H - 27)) < 18) notes.push('The brand colour is close to the red of errors. Never let colour alone mark an error: add the icon and the words, and keep the accent off destructive buttons.')
  if (C < 0.03) notes.push('The brand colour is almost gray. Mark the selected row and the main button by weight and fill, not by hue.')
  return { light, dark, notes }
}

/** As CSS, ready to load after foundation.css. */
export function css({ light, dark }, name = 'brand') {
  const block = (sel, t) => `${sel} {\n${Object.entries(t).map(([k, v]) => `  --th-${k}: ${show(v)};`).join('\n')}\n}`
  return `/* ${name}: made by palette.mjs. Every text pair is 4.5:1 or better, every control edge 3:1. */\n${block(':root', light)}\n${block(':root.dark', dark)}\n`
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2), opt = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined)
  try {
    if (!argv[0] || argv[0].startsWith('--')) throw new Error('usage: palette.mjs "#0f766e" [--neutral tinted|pure|warm|cool] [--name brand] [--json]')
    const p = palette(argv[0], { neutral: opt('--neutral') })
    console.log(argv.includes('--json') ? JSON.stringify(p, null, 2) : css(p, opt('--name')))
    for (const n of p.notes) console.error(`note: ${n}`)
  } catch (e) { console.error(e.message); process.exitCode = 1 }
}

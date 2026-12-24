#!/usr/bin/env node
// Finds craft mistakes and generated-looking habits in CSS and markup without running the app. No dependencies.
// Usage: node lint.mjs [paths…] [--json] [--strict] [--allow rule,rule] [--rules]
import { readFileSync, readdirSync, statSync, realpathSync } from 'node:fs'
import { join, extname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

/** id: [level, what is wrong and what to do]. `error` breaks something for a user; `warn` is worth a look; `tell` is a habit that makes work look generated. */
export const RULES = {
  'transition-all': ['error', 'animates things nobody meant to move: name the properties'],
  'outline-gone': ['error', 'removes the focus outline and puts nothing in its place: keyboard users are lost'],
  'reduced-motion': ['error', 'the project animates but never asks prefers-reduced-motion'],
  'low-contrast': ['error', 'text under 4.5:1 on its own background (3:1 when large)'],
  'zoom-blocked': ['error', 'stops people from zooming in: remove user-scalable / maximum-scale'],
  'image-alt': ['error', 'an image without alt: describe it, or alt="" when it only decorates'],
  'nameless-button': ['error', 'a button with only an icon and no name: add aria-label'],
  'click-on-div': ['error', 'a click on something the keyboard cannot reach: use <button> or <a>'],
  'tiny-text': ['error', 'text under 11px'],
  'label-moves': ['warn', 'text that rides a transform on hover or press goes soft in Chrome: change tone or shadow, or move an icon inside'],
  'animates-layout': ['warn', 'width, height, margin or padding in a transition makes the page lay out every frame: use scale, translate or clip-path'],
  'ease-in': ['warn', 'starts slowly just when the user is watching: use ease-out or a spring'],
  'slow-motion': ['warn', 'a transition over 800ms keeps people waiting'],
  'from-nothing': ['warn', 'scale(0) looks like a pop-up ad: start at .93 to .98 with opacity'],
  'viewport-height': ['warn', '100vh is cut off by the bars of a phone browser: use 100dvh or 100svh'],
  'z-index-war': ['warn', 'z-index of 1000 or more: set a small scale of layers, or use <dialog> / popover'],
  'purple-gradient': ['tell', 'the purple-to-blue gradient is the best-known sign of a generated page: pick a colour from the subject'],
  'gradient-text': ['tell', 'gradient text: set the words in one solid colour and let size do the work'],
  'emoji-icon': ['tell', 'an emoji as an icon looks different on every system: use one icon set'],
  'eyebrow-labels': ['tell', 'small tracked capitals above headings, again and again: use sentence case, or drop them'],
  'side-stripe': ['tell', 'a thick coloured stripe on one side of a rounded card: use a tint, an icon or a plain border'],
  'glass-everywhere': ['tell', 'blur on many surfaces: keep it for one floating layer'],
  'stock-font': ['tell', 'the font every generated page uses: choose one for this subject, or use the system font on purpose'],
  'numbered-sections': ['tell', '01 / 02 / 03 on things that are not steps'],
  'fades-on-scroll': ['tell', 'section after section fading in on scroll delays reading: show the content'],
  'stock-copy': ['tell', 'filler words or placeholder people: say what the product does, with real content'],
}
const CSS = new Set(['.css', '.scss', '.less', '.pcss'])
const MARKUP = new Set(['.html', '.htm', '.jsx', '.tsx', '.vue', '.svelte', '.astro'])
const SKIP = /^(node_modules|dist|build|out|vendor|coverage|\..*)$/

const blank = (s) => s.replace(/[^\n]/g, ' ')
const ms = (v) => [...v.matchAll(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/g)].map((m) => m[1] * (m[2] === 's' ? 1000 : 1))

/** Every declaration block, nested ones too: { selector, at, body, start, decl(name) }. */
function blocks(css) {
  const out = [], stack = []
  let from = 0
  for (let i = 0, quote = '', paren = 0; i < css.length; i++) {
    const c = css[i]
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue }
    if (c === '"' || c === "'") quote = c
    else if (c === '(') paren++
    else if (c === ')') paren--
    else if (paren > 0) continue
    else if (c === '{') {
      const head = css.slice(from, i)
      stack.push({ selector: head.trim(), start: from + head.search(/\S|$/), own: '', at: stack.map((b) => b.selector).filter((s) => s.startsWith('@')).join(' ') })
      from = i + 1
    } else if (c === ';' || c === '}') {
      if (stack.length) stack.at(-1).own += css.slice(from, i) + ';'
      from = i + 1
      if (c === '}' && stack.length) out.push(stack.pop())
    }
  }
  for (const b of out) b.decl = Object.fromEntries(b.own.split(/;(?![^(]*\))/).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).replace(/!important/, '').trim()]).filter(([k]) => k))
  return out
}

function colour(v) {
  v = v?.trim().toLowerCase()
  let m = v?.match(/^#([\da-f]{3}|[\da-f]{6})$/)
  if (m) { const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) }
  m = v?.match(/^rgb\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*\)$/)
  if (m) return m.slice(1).map(Number)
  m = v?.match(/^hsl\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%\s*\)$/)
  if (m) { const [h, s, l] = [m[1] % 360, m[2] / 100, m[3] / 100]; const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))) }; return [f(0), f(8), f(4)] }
  return v === 'white' ? [255, 255, 255] : v === 'black' ? [0, 0, 0] : null
}
const light = (c) => { const [r, g, b] = c.map((x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const violet = ([r, g, b]) => { const max = Math.max(r, g, b), d = max - Math.min(r, g, b); if (d < 60) return false; const h = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; return h >= 232 && h <= 300 }
const px = (v) => { const m = v?.match(/^([\d.]+)(px|rem)$/); return m ? m[1] * (m[2] === 'rem' ? 16 : 1) : null }

function lintCss(css, hit) {
  const all = blocks(css)
  // Focus shown elsewhere counts: `x:focus { outline: none }` next to `x:focus-visible { … }`. A target of skip links needs none.
  const shown = (sel) => sel.split(',').every((s) => /^(main|h[1-6]|dialog|\[tabindex=.?-1.?\])\b/.test(s.trim()) || all.some((o) => o.selector.includes(`${s.trim().replace(/:focus(-visible)?.*$/, '')}:focus-visible`) && !/^(none|0(px)?)$/.test(o.decl.outline ?? '')))
  for (const b of all) {
    const d = b.decl, at = b.start, sel = b.selector
    if (/^@(?!media|supports|container|layer|starting)/.test(sel) || /@keyframes/.test(b.at)) {
      if (/^(from|0%)/.test(sel) && (/scale\(\s*0\s*\)/.test(d.transform ?? '') || d.scale === '0')) hit('from-nothing', at)
      if (/^@font-face/.test(sel)) continue
      if (/@keyframes/.test(b.at)) continue
    }
    const motion = [d.transition, d['transition-property']].filter(Boolean).join(',')
    if (/\ball\b/.test(motion)) hit('transition-all', at)
    if (/(^|[\s,])(width|height|max-height|margin[\w-]*|padding[\w-]*)(?=[\s,]|$)/.test(motion)) hit('animates-layout', at)
    if (/\bease-in\b(?!-out)/.test([d.transition, d['transition-timing-function']].join(' '))) hit('ease-in', at)
    if (!/\blinear\b(?!\()/.test(d.transition ?? '') && ms([d.transition, d['transition-duration']].join(' ')).some((t) => t > 800)) hit('slow-motion', at)
    if (/^(none|0(px)?)\b/.test(d.outline ?? '') && /:focus(?!-within)/.test(sel) && !/:not\(\s*:focus-visible/.test(sel) && !shown(sel) && !['box-shadow', 'border', 'border-color', 'background', 'background-color', 'text-decoration'].some((k) => d[k])) hit('outline-gone', at)
    const size = px(d['font-size'])
    if (size !== null && size > 0 && size < 11) hit('tiny-text', at)
    const fg = colour(d.color), bg = colour(d['background-color'] ?? d.background)
    if (fg && bg && !/:disabled|\[disabled|aria-disabled/.test(sel)) { const c = contrast(fg, bg); if (c < (size >= 24 ? 3 : 4.5)) hit('low-contrast', at, `${c.toFixed(1)}:1`) }
    if (/:(hover|active)\b/.test(sel) && sel.split(',').some((s) => /(^|[\s>+~.])(a|button|btn|card|link|tab|chip)[\w-]*[^\s>+~]*:(hover|active)[^\s>+~]*$/.test(s.trim())) && ((d.transform && d.transform !== 'none') || (d.translate && d.translate !== 'none') || (d.scale && !/^(none|1)$/.test(d.scale)))) hit('label-moves', at)
    if (/^100vh$/.test(d.height ?? '') || (/^100vh$/.test(d['min-height'] ?? '') && !/dvh|svh/.test(b.own))) hit('viewport-height', at)
    if (+d['z-index'] >= 1000) hit('z-index-war', at)
    const paint = `${d.background ?? ''} ${d['background-image'] ?? ''}`
    if (/gradient\(/.test(paint) && [...paint.matchAll(/#[\da-f]{6}\b|#[\da-f]{3}\b|rgb\([^)]*\)|hsl\([^)]*\)/gi)].map((m) => colour(m[0])).filter((c) => c && violet(c)).length >= 1) hit('purple-gradient', at)
    if (/gradient\(/.test(paint) && /\btext\b/.test(`${d['background-clip'] ?? ''} ${d['-webkit-background-clip'] ?? ''} ${d.background ?? ''}`)) hit('gradient-text', at)
    if (d['text-transform'] === 'uppercase' && parseFloat(d['letter-spacing']) > 0 && (size === null || size < 14) && !/\bth\b/.test(sel)) hit('eyebrow-labels', at)
    const stripe = Object.entries(d).find(([k, v]) => /^border-(left|inline-start)$/.test(k) && /^([3-9]|\d\d)px solid/.test(v))
    if (stripe && d['border-radius'] && !/^0/.test(d['border-radius'])) hit('side-stripe', at)
    if (/blur\(/.test(d['backdrop-filter'] ?? '')) hit('glass-everywhere', at)
    for (const v of Object.entries(d).filter(([k]) => k === 'font-family' || /^--.*font/.test(k)).map(([, v]) => v)) if (STOCK.test(v)) hit('stock-font', at)
  }
}
const STOCK = /^["']?(Inter|Geist|Plus Jakarta Sans|Space Grotesk|Poppins|Fraunces|Instrument Serif)\b/i
const FILLER = /\b(lorem ipsum|john doe|jane doe|acme( inc| corp)?|seamless(ly)?|supercharge|unleash|revolutioni[sz]e|next[- ]gen(eration)?|game[- ]chang(er|ing)|effortless(ly)?|elevate your|empower(s|ing)? (your|teams)|cutting[- ]edge|all[- ]in[- ]one platform)\b/i

/** Tags with their attributes; survives `=>` and quoted `>` inside JSX attributes. */
const TAG = /<([A-Za-z][\w.-]*)((?:=>|"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}|[^>"'{])*)>/g
function lintMarkup(src, hit) {
  const text = src.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, blank)
  for (const m of text.matchAll(TAG)) {
    const [, tag, attrs] = m, at = m.index
    const cls = attrs.match(/\b(?:class|className)=(?:"([^"]*)"|'([^']*)'|\{([\s\S]*?)\}(?=\s|$|\/))/)?.slice(1).find(Boolean) ?? ''
    if (tag === 'img' && !/(^|[\s:])alt\b/.test(attrs) && !/\{\s*\.\.\./.test(attrs)) hit('image-alt', at)
    if (tag === 'meta' && /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(attrs)) hit('zoom-blocked', at)
    if (/^(div|span|li|p|td|tr|img)$/.test(tag) && /(\bonClick=|@click|on:click|\bonclick=|v-on:click)/.test(attrs) && !/\brole=/.test(attrs) && !/aria-hidden|\binset-0\b|backdrop|scrim|overlay/i.test(attrs)) hit('click-on-div', at)
    if (tag === 'button' && !/aria-label|\btitle=|\{\s*\.\.\.|v-bind=/.test(attrs) && !/\/$/.test(attrs)) {
      const end = text.indexOf('</button>', at), inner = end < 0 ? 'x' : text.slice(at + m[0].length, end)
      const icons = inner.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<(?:[A-Z]\w*|i|img)\b(?:[^<>]|=>)*?\/>|<i\b[^>]*>\s*<\/i>/g, (x) => (/\balt=["'{][^"'}]/.test(x) ? 'x' : ''))
      if (inner.trim() && !icons.trim()) hit('nameless-button', at)
    }
    if (cls) {
      const has = (re) => re.test(cls)
      if (has(/(^|\s)transition-all\b/)) hit('transition-all', at)
      if (has(/(^|\s)(focus:|focus-visible:)?outline-(none|hidden)\b/) && !has(/focus(-visible|-within)?:(ring|border|bg|shadow|outline-(?!none|hidden))/)) hit('outline-gone', at)
      if (/^(a|button|Link|Button)$/.test(tag) && has(/\b(hover|active):-?(scale|translate|rotate)-/)) hit('label-moves', at)
      if (has(/(^|\s)(min-)?h-screen\b/)) hit('viewport-height', at)
      if (has(/\btext-\[(\d|10)px\]/)) hit('tiny-text', at)
      if (has(/\bz-\[?\d{4,}\]?/)) hit('z-index-war', at)
      if (has(/\b(from|via|to)-(purple|violet|indigo|fuchsia)-\d/)) hit('purple-gradient', at)
      if (has(/\bbg-clip-text\b/) && has(/\btext-transparent\b/)) hit('gradient-text', at)
      if (has(/\buppercase\b/) && has(/\btracking-(wide|wider|widest|\[)/)) hit('eyebrow-labels', at)
      if (has(/\bborder-(l|s)-(4|8|\[)/) && has(/\brounded/)) hit('side-stripe', at)
      if (has(/\bbackdrop-blur/)) hit('glass-everywhere', at)
    }
    if (/\bwhileInView=|\bdata-aos=/.test(attrs)) hit('fades-on-scroll', at)
  }
  // What a person reads: the text between tags.
  for (const m of text.matchAll(/>([^<>{}]+)</g)) {
    const at = m.index + 1 + m[1].search(/\S|$/)
    if (/^\s*(\p{Extended_Pictographic}|\p{Regional_Indicator}{2})/u.test(m[1]) && !/^\s*[©®™↔↕↩↪▶◀]/u.test(m[1])) hit('emoji-icon', at)
    if (/^\s*0[1-9]\s*[./]?\s*$/.test(m[1])) hit('numbered-sections', at)
    const f = m[1].match(FILLER)
    if (f) hit('stock-copy', at, f[0])
  }
}

/** A habit is a tell when it repeats; once can be a decision. */
const FROM = { 'eyebrow-labels': 3, 'glass-everywhere': 4, 'numbered-sections': 3, 'fades-on-scroll': 3 }

/** @param {{ path: string, text: string }[]} files  @returns {{ rule, level, path, line, note?, message }[]} */
export function lint(files, { allow = [] } = {}) {
  const found = []
  let moves = null, calm = false
  for (const { path, text } of files) {
    const lines = text.split('\n')
    const ignored = (rule, line) => [lines[line - 1], lines[line - 2]].some((l) => l?.match(/design-review-ignore:?\s+([\w-]+(?:\s*,\s*[\w-]+)*)/)?.[1].split(/\s*,\s*/).includes(rule))
    const hit = (rule, index, note) => {
      const line = text.slice(0, index).split('\n').length
      if (!allow.includes(rule) && !ignored(rule, line)) found.push({ rule, level: RULES[rule][0], path, line, ...(note && { note }), message: RULES[rule][1] })
    }
    const bare = text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, blank)
    if (/prefers-reduced-motion|useReducedMotion|motion-(safe|reduce):|reducedMotion=/.test(bare)) calm = true
    const isCss = CSS.has(extname(path))
    if (isCss) lintCss(bare, hit)
    else {
      for (const m of bare.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) lintCss(blank(bare.slice(0, m.index + m[0].indexOf('>') + 1)) + m[1], hit)
      lintMarkup(bare, hit)
    }
    const m = bare.match(isCss ? /@keyframes|(?<![\w-])animation\s*:/ : /@keyframes|\banimate-(spin|pulse|bounce|\[)|<motion\./)
    if (m && !moves) moves = () => hit('reduced-motion', m.index)
  }
  if (moves && !calm) moves()
  const count = (r) => found.filter((f) => f.rule === r).length
  const rank = { error: 0, warn: 1, tell: 2 }
  return found.filter((f) => count(f.rule) >= (FROM[f.rule] ?? 1)).sort((a, b) => rank[a.level] - rank[b.level] || a.path.localeCompare(b.path) || a.line - b.line)
}

/** Reads the files below the given paths, leaving out dependencies, builds and anything over 1 MB. */
export function collect(paths) {
  const out = []
  const walk = (p, named) => {
    const s = statSync(p)
    if (s.isDirectory()) for (const f of readdirSync(p)) { if (!SKIP.test(f)) walk(join(p, f)) }
    else if ((CSS.has(extname(p)) || MARKUP.has(extname(p))) && (named || (s.size < 1e6 && !/\.min\./.test(p)))) out.push({ path: relative(process.cwd(), p) || p, text: readFileSync(p, 'utf8') })
  }
  for (const p of paths) walk(p, true)
  return out
}

function main(argv) {
  if (argv.includes('--rules')) { for (const [id, [level, text]] of Object.entries(RULES)) console.log(`${level.padEnd(6)}${id.padEnd(20)}${text}`); return 0 }
  const allow = argv.includes('--allow') ? (argv[argv.indexOf('--allow') + 1] ?? '').split(',') : []
  const bad = allow.filter((r) => !RULES[r])
  if (bad.length) { console.error(`unknown rule: ${bad.join(', ')} (see --rules)`); return 2 }
  const paths = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--allow')
  let files
  try { files = collect(paths.length ? paths : ['.']) } catch (e) { console.error(e.message); return 2 }
  if (!files.length) { console.error('no CSS or markup files found'); return 2 }
  const found = lint(files, { allow })
  const n = (l) => found.filter((f) => f.level === l).length
  if (argv.includes('--json')) console.log(JSON.stringify({ files: files.length, errors: n('error'), warnings: n('warn'), tells: n('tell'), found }, null, 2))
  else {
    for (const f of found) console.log(`${f.path}:${f.line}  ${f.level}  ${f.rule}${f.note ? ` (${f.note})` : ''}\n    ${f.message}`)
    console.log(`${found.length ? '\n' : ''}${files.length} files: ${n('error')} errors, ${n('warn')} warnings, ${n('tell')} tells`)
  }
  return n('error') || (argv.includes('--strict') && found.length) ? 1 : 0
}
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2))

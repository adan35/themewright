#!/usr/bin/env node
// ThemeWright visual + accessibility verification harness (needs Playwright; axe-core optional).
// For each theme x appearance x width it loads the app, screenshots it, and checks:
// horizontal overflow, theme applied, text contrast (worst case over translucent/gradient layers),
// text that is hard to read on the picture itself (at full width also hovered and pressed), target size, focus visibility (keyboard), running infinite animations under reduced motion,
// and axe-core WCAG A/AA rules when axe-core is installed. Results are evidence, not proof.
import { parseArgs } from 'node:util'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { readable, force } from '../lib/readable.mjs'

const { values: o } = parseArgs({
  options: {
    url: { type: 'string' }, themes: { type: 'string', default: 'none' }, appearances: { type: 'string', default: 'light,dark' },
    widths: { type: 'string', default: '360,390,768,1024,1440,1920' }, routes: { type: 'string', default: '/' },
    out: { type: 'string', default: '.themewright/evidence' }, 'storage-key': { type: 'string', default: 'themewright.theme' },
    attr: { type: 'string', default: 'data-tw-theme' }, dark: { type: 'string', default: 'media' },
    'full-page': { type: 'boolean', default: false }, storage: { type: 'string', multiple: true, default: [] }, tag: { type: 'string', default: '' },
    'max-row-h': { type: 'string' }, 'max-first-row-y': { type: 'string' }, 'list-min-width': { type: 'string', default: '1024' }, 'focus-steps': { type: 'string', default: '15' }, help: { type: 'boolean' },
  },
})
if (o.help || !o.url) {
  console.log('Usage: verify.mjs --url http://localhost:5173 --themes glass,aurora[,none] [--appearances light,dark] [--widths 360,...] [--routes /,/settings] [--out dir] [--dark media|class:dark] [--storage-key k] [--attr data-tw-theme]\n  Density / list checks: --storage myapp.density=compact (repeatable; extra localStorage set before load) --tag compact --max-row-h 26 --max-first-row-y 200 [--list-min-width 1024]')
  process.exit(o.help ? 0 : 1)
}

const req = createRequire(join(process.cwd(), 'noop.js'))
const reqHere = createRequire(import.meta.url)
const tryLoad = (name) => {
  for (const r of [req, reqHere]) try { return r(name) } catch {}
  return null
}
const pw = tryLoad('playwright') ?? tryLoad('@playwright/test')
if (!pw) {
  console.error('verify.mjs needs Playwright: npm i -D playwright && npx playwright install chromium')
  process.exit(3)
}
let axeSource = null
for (const r of [req, reqHere]) try { axeSource = readFileSync(r.resolve('axe-core/axe.min.js'), 'utf8'); break } catch {}

const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean)
const themes = list(o.themes)
const appearances = list(o.appearances)
const widths = list(o.widths).map(Number)
const routes = list(o.routes)
const extraStorage = o.storage.map((p) => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)] })
const outDir = resolve(o.out)
mkdirSync(outDir, { recursive: true })

// Runs in the page. Returns check results for the current viewport.
function pageChecks({ attr, expect }) {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/)
    if (!m) return null
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
    return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }
  }
  const over = (top, base) => ({ r: top.r * top.a + base.r * (1 - top.a), g: top.g * top.a + base.g * (1 - top.a), b: top.b * top.a + base.b * (1 - top.a), a: 1 })
  const lum = ({ r, g, b }) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }
  const colorsIn = (img) => (img.match(/rgba?\([^)]+\)/g) ?? []).map(parse).filter(Boolean)
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 && !el.closest('[aria-hidden="true"],[inert]')
  }
  // Candidate backgrounds behind `el`: the stack of translucent layers composited over every
  // colour of the first gradient/pseudo layer found (worst case), else over the opaque base.
  // Rect of a fixed pseudo-element from its computed box (px values), or null when unknown.
  const pseudoRect = (ps) => {
    const n = (v) => (v.endsWith('px') ? parseFloat(v) : null)
    const [l, t, r, b, w, h] = [ps.left, ps.top, ps.right, ps.bottom, ps.width, ps.height].map(n)
    const left = l ?? (r !== null && w !== null ? innerWidth - r - w : null)
    const top = t ?? (b !== null && h !== null ? innerHeight - b - h : null)
    const width = w ?? (l !== null && r !== null ? innerWidth - l - r : null)
    const height = h ?? (t !== null && b !== null ? innerHeight - t - b : null)
    return [left, top, width, height].some((v) => v === null) ? null : { left, top, right: left + width, bottom: top + height }
  }
  const overlaps = (a, b) => !b || (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
  // Candidate backgrounds behind `el` (worst case): translucent layers composited over the first
  // opaque layer, and over every stop of gradients / overlapping fixed decorative layers on the way.
  const backgrounds = (el) => {
    const box = el.getBoundingClientRect()
    const stack = []
    const extra = []
    let bases = null
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n)
      const clipText = s.backgroundClip === 'text' || s.webkitBackgroundClip === 'text'
      const grad = clipText ? [] : colorsIn(s.backgroundImage)
      if (/url\(/.test(s.backgroundImage) && !grad.length && !clipText) return null
      for (const pseudo of ['::before', '::after']) {
        const ps = getComputedStyle(n, pseudo)
        if (ps.content !== 'none' && ps.position === 'fixed' && overlaps(box, pseudoRect(ps))) extra.push(...colorsIn(ps.backgroundImage), ...[parse(ps.backgroundColor)].filter((x) => x && x.a > 0))
      }
      // An opaque gradient hides everything below it: its stops are the bases.
      if (grad.length && grad.every((g) => g.a >= 1)) { bases = grad; break }
      extra.push(...grad)
      const c = parse(s.backgroundColor)
      if (c && c.a >= 1) { bases = [c]; break }
      if (c && c.a > 0) stack.push(c)
    }
    bases ??= [{ r: 255, g: 255, b: 255, a: 1 }]
    const all = [...bases, ...bases.flatMap((b) => extra.map((e) => over(e, b)))]
    return all.map((b) => stack.reduceRight((acc, layer) => over(layer, acc), b))
  }

  const res = { applied: document.documentElement.getAttribute(attr) ?? 'none', expected: expect }
  res.overflowX = Math.max(0, document.documentElement.scrollWidth - window.innerWidth)

  const contrastFails = []
  let checked = 0
  let skipped = 0
  for (const el of document.querySelectorAll('body *')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) continue
    if (!visible(el) || el.closest('svg') || el.matches('option')) continue
    const s = getComputedStyle(el)
    const clip = s.backgroundClip === 'text' || s.webkitBackgroundClip === 'text'
    const fgs = clip ? colorsIn(s.backgroundImage) : [parse(s.color)].filter(Boolean)
    const bgs = clip ? el.parentElement && backgrounds(el.parentElement) : backgrounds(el)
    if (!fgs.length || !bgs) { skipped++; continue }
    if (el.disabled || el.closest('[disabled],[aria-disabled="true"]')) continue
    checked++
    const worst = Math.min(...fgs.flatMap((fg) => bgs.map((bg) => ratio(fg.a < 1 ? over(fg, bg) : fg, bg))))
    const size = parseFloat(s.fontSize)
    const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700)
    const need = large ? 3 : 4.5
    if (worst < need - 0.05) contrastFails.push({ text: el.textContent.trim().slice(0, 40), ratio: Number(worst.toFixed(2)), need, selector: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') })
  }
  res.contrast = { checked, skipped, fails: contrastFails.slice(0, 25), failCount: contrastFails.length }

  const small = []
  const touchWarn = []
  for (const el of document.querySelectorAll('button, input:not([type=hidden]), select, textarea, a[href], [role=button], [role=tab], [role=switch], [role=checkbox], [role=radio], summary')) {
    if (!visible(el)) continue
    if (el.matches('a') && el.closest('p, li > p')) continue // inline links are exempt
    const r = (el.matches('input[type=checkbox], input[type=radio]') && el.labels?.[0]) ? el.labels[0].getBoundingClientRect() : el.getBoundingClientRect()
    const m = Math.min(r.width, r.height)
    const label = (el.getAttribute('aria-label') || el.textContent || el.name || el.id || el.tagName).trim().slice(0, 30)
    if (m < 24) small.push({ label, size: Math.round(m) })
    else if (m < 44 && window.innerWidth <= 768) touchWarn.push({ label, size: Math.round(m) })
  }
  res.targets = { under24: small.slice(0, 20), under24Count: small.length, under44OnTouchCount: touchWarn.length }
  // Lists: where the first data row starts and how tall rows are (the space above a list is a budget).
  const firstRow = [...document.querySelectorAll('table tbody tr')].find((tr) => tr.offsetParent && tr.closest('table').querySelector('thead') && !tr.closest('details'))
  if (firstRow) {
    const th = firstRow.closest('table').querySelector('thead th')
    res.list = { firstRowY: Math.round(firstRow.getBoundingClientRect().top + window.scrollY), rowH: Math.round(firstRow.getBoundingClientRect().height), headH: th ? Math.round(th.getBoundingClientRect().height) : null }
  }
  res.runningInfiniteAnimations = document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity).length
  return res
}

async function focusCheck(page, steps) {
  const missing = []
  let seen = 0
  await page.evaluate(() => document.activeElement?.blur())
  for (let i = 0; i < steps; i++) {
    await page.keyboard.press('Tab')
    const r = await page.evaluate(() => {
      const el = document.activeElement
      if (!el || el === document.body) return null
      const s = getComputedStyle(el)
      const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0
      const ring = s.boxShadow && s.boxShadow !== 'none'
      return { label: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30), visible: outline || ring }
    })
    if (!r) continue
    seen++
    if (!r.visible) missing.push(r.label)
  }
  return { tabbed: seen, withoutVisibleFocus: [...new Set(missing)] }
}

const browser = await pw.chromium.launch()
const report = { url: o.url, startedAt: new Date().toISOString(), axe: Boolean(axeSource), results: [] }
for (const theme of themes) {
  for (const appearance of appearances) {
    for (const reduced of [false, true]) {
      const context = await browser.newContext({ colorScheme: appearance === 'dark' && o.dark === 'media' ? 'dark' : 'light', reducedMotion: reduced ? 'reduce' : 'no-preference' })
      await context.addInitScript(([key, value, extra]) => {
        try {
          value === 'none' ? localStorage.removeItem(key) : localStorage.setItem(key, value)
          for (const [k, v] of extra) localStorage.setItem(k, v)
        } catch {}
      }, [o['storage-key'], theme, extraStorage])
      const page = await context.newPage()
      for (const route of routes) {
        for (const width of reduced ? [1440] : widths) {
          await page.setViewportSize({ width, height: width < 768 ? 800 : 900 })
          await page.goto(new URL(route, o.url).href, { waitUntil: 'networkidle' })
          if (appearance === 'dark' && o.dark.startsWith('class:')) await page.evaluate((c) => document.documentElement.classList.add(c), o.dark.slice(6))
          await page.waitForTimeout(150)
          const tag = `${theme}${o.tag ? `-${o.tag}` : ''}-${appearance}-${width}${reduced ? '-reduced' : ''}${route === '/' ? '' : route.replace(/\W+/g, '_')}`
          const shot = join(outDir, `${tag}.png`)
          await page.screenshot({ path: shot, fullPage: o['full-page'] })
          const checks = await page.evaluate(pageChecks, { attr: o.attr, expect: theme })
          // By pixels: also sees text on a sibling, a pseudo-element or a gliding pill; at full width with every control hovered and pressed too.
          checks.readable = await readable(page, { fullPage: o['full-page'] })
          if (width === 1440 && !reduced) for (const s of [['hover'], ['hover', 'active']]) {
            const undo = await force(page, s)
            checks.readable.fails.push(...(await readable(page, { fullPage: o['full-page'] })).fails.map((f) => ({ ...f, state: s.at(-1) })))
            await undo()
          }
          if (width === 1440 && !reduced) checks.focus = await focusCheck(page, Number(o['focus-steps']))
          if (axeSource && width === 1440 && !reduced) {
            await page.addScriptTag({ content: axeSource })
            const axe = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })))
            checks.axe = axe
          }
          report.results.push({ theme, appearance, width, reduced, route, screenshot: shot, ...checks })
        }
      }
      if (!reduced && appearance === appearances[0]) {
        const fc = await browser.newContext({ forcedColors: 'active', reducedMotion: 'reduce' })
        await fc.addInitScript(([key, value]) => { try { value === 'none' ? localStorage.removeItem(key) : localStorage.setItem(key, value) } catch {} }, [o['storage-key'], theme])
        const p2 = await fc.newPage()
        await p2.setViewportSize({ width: 1440, height: 900 })
        await p2.goto(new URL(routes[0], o.url).href, { waitUntil: 'networkidle' })
        await p2.screenshot({ path: join(outDir, `${theme}-forced-colors-1440.png`) })
        await fc.close()
      }
      await context.close()
    }
  }
}
await browser.close()

// Verdicts
const problems = []
for (const r of report.results) {
  const where = `${r.theme}/${r.appearance}/${r.width}${r.reduced ? '/reduced' : ''}`
  if (r.expected !== 'none' && r.applied !== r.expected) problems.push(`${where}: theme not applied (saw ${r.applied})`)
  if (r.overflowX > 1) problems.push(`${where}: horizontal overflow ${r.overflowX}px`)
  if (r.contrast.failCount) problems.push(`${where}: ${r.contrast.failCount} text contrast failure(s), e.g. "${r.contrast.fails[0].text}" ${r.contrast.fails[0].ratio}:1`)
  if (r.readable.fails.length) { const f = r.readable.fails[0]; problems.push(`${where}: ${r.readable.fails.length} text(s) hard to read on the picture, e.g. "${f.text}" ${f.ratio}:1 (${f.where}${f.state ? `, ${f.state}` : ''})`) }
  if (r.targets.under24Count) problems.push(`${where}: ${r.targets.under24Count} target(s) under 24px, e.g. ${r.targets.under24[0].label}`)
  if (!r.list && r.width >= Number(o['list-min-width']) && (o['max-row-h'] || o['max-first-row-y'])) problems.push(`${where}: no <table> with headings found to measure (list gates were set)`)
  if (r.list && r.width >= Number(o['list-min-width'])) {
    if (o['max-row-h'] && r.list.rowH > Number(o['max-row-h'])) problems.push(`${where}: list rows are ${r.list.rowH}px (limit ${o['max-row-h']})`)
    if (o['max-first-row-y'] && r.list.firstRowY > Number(o['max-first-row-y'])) problems.push(`${where}: first list row starts at ${r.list.firstRowY}px (limit ${o['max-first-row-y']})`)
  }
  if (r.reduced && r.runningInfiniteAnimations) problems.push(`${where}: ${r.runningInfiniteAnimations} infinite animation(s) still running under reduced motion`)
  if (r.focus?.withoutVisibleFocus.length) problems.push(`${where}: no visible focus on ${r.focus.withoutVisibleFocus.join(', ')}`)
  for (const v of r.axe ?? []) if (['serious', 'critical'].includes(v.impact)) problems.push(`${where}: axe ${v.id} (${v.impact}, ${v.nodes} node(s))`)
}
report.problems = problems
report.finishedAt = new Date().toISOString()
writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2))
const md = [
  `# ThemeWright verification`, ``, `URL: ${o.url}  ·  axe-core: ${axeSource ? 'yes' : 'not installed'}  ·  ${report.results.length} page checks`, ``,
  `| theme | appearance | width | motion | overflow | contrast fails / checked | targets <24 | focus missing | infinite anims | first row y / row h |`, `|---|---|---|---|---|---|---|---|---|---|`,
  ...report.results.map((r) => `| ${r.theme} | ${r.appearance} | ${r.width} | ${r.reduced ? 'reduced' : 'normal'} | ${r.overflowX}px | ${r.contrast.failCount} / ${r.contrast.checked} | ${r.targets.under24Count} | ${r.focus ? r.focus.withoutVisibleFocus.length : '-'} | ${r.runningInfiniteAnimations} | ${r.list ? `${r.list.firstRowY} / ${r.list.rowH}` : '-'} |`),
  ``, problems.length ? `## Problems (${problems.length})\n${problems.map((p) => `- ${p}`).join('\n')}` : '## No problems found by these automated checks', ``,
  `Automated checks are evidence, not proof of accessibility compliance. Look at the screenshots.`,
].join('\n')
writeFileSync(join(outDir, 'report.md'), md + '\n')
console.log(`${report.results.length} checks, ${problems.length} problem(s). Report: ${join(outDir, 'report.md')}`)
for (const p of problems) console.log(`  ✗ ${p}`)
process.exit(problems.length ? 1 : 0)

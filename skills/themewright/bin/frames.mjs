#!/usr/bin/env node
// Label sharpness across frames: the live check for "text never rides a moving layer" (quality-contract.md, Motion).
//
// A control moved by a transform, or drawn through a filter, is put on a compositor layer, where Chrome gives up
// sub-pixel text rendering and resamples the label. On a 100%-scaled screen every label in a Chonkpop button went
// soft for as long as the pointer stayed on it (reported on a till, 2026-12-20). verify.mjs cannot see that: it runs
// headless, never hovers, and screenshots at rest. This tool hovers and presses real controls in a HEADED Chromium
// at 100%, 125% and 150% scaling, captures the label in every frame it can while the state changes and after it has
// settled, and fails when the label's edge sharpness drops below 85% of its frame at rest in any frame.
//
// It must be headed: headless does not reproduce the blur. Needs Playwright. Results are evidence, not proof.
// Controls are pressed with the mouse, but the click is swallowed, so nothing is submitted, deleted or opened.
//
//   node <skill>/bin/frames.mjs --url http://localhost:5173 --themes chonkpop --storage-key myapp.theme
//   node <skill>/bin/frames.mjs --url http://localhost:5173 --css src/styles/chonkpop.css     (plus a static scan)
//   node <skill>/bin/frames.mjs --dir ./dist --themes chonkpop                               (a static build)
import { parseArgs } from 'node:util'
import { mkdirSync, writeFileSync, readFileSync, readdirSync, mkdtempSync, rmSync, existsSync, statSync } from 'node:fs'
import { join, resolve, extname } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'node:http'
import { inflateSync } from 'node:zlib'
import { createRequire } from 'node:module'
import { movingRules } from '../lib/motion.mjs'

const startedAt = new Date().toISOString()
const { values: o } = parseArgs({
  options: {
    url: { type: 'string' }, dir: { type: 'string' },
    themes: { type: 'string', default: 'none' }, appearances: { type: 'string', default: 'light,dark' }, routes: { type: 'string', default: '/' },
    scales: { type: 'string', default: '1,1.25,1.5' }, min: { type: 'string', default: '0.85' }, frames: { type: 'string', default: '10' }, slow: { type: 'string', default: '0.25' },
    width: { type: 'string', default: '1440' }, height: { type: 'string', default: '900' }, channel: { type: 'string' }, include: { type: 'string' },
    css: { type: 'string', multiple: true, default: [] }, 'css-dir': { type: 'string' },
    out: { type: 'string', default: '.themewright/frames' }, 'storage-key': { type: 'string', default: 'themewright.theme' }, attr: { type: 'string', default: 'data-tw-theme' },
    dark: { type: 'string', default: 'media' }, storage: { type: 'string', multiple: true, default: [] }, tag: { type: 'string', default: '' },
    toggle: { type: 'boolean', default: false }, 'keep-frames': { type: 'boolean', default: false }, verbose: { type: 'boolean', default: false }, help: { type: 'boolean' },
  },
})
if (o.help || (!o.url && !o.dir && !o.css.length && !o['css-dir'])) {
  console.log(`Label sharpness across frames in a headed Chromium (needs Playwright; headless does not reproduce the blur).
Usage: frames.mjs (--url <base> | --dir <static build>) [--themes chonkpop[,none]] [--appearances light,dark] [--routes /,/settings]
  [--scales 1,1.25,1.5] [--min 0.85] [--frames 10] [--slow 0.25] [--include <selector>] [--toggle] [--verbose]
  [--width 1440 --height 900] [--out dir] [--dark media|class:dark] [--storage-key k] [--attr data-tw-theme] [--storage k=v] [--tag name]
  [--channel chrome] [--keep-frames]
  Static scan only: frames.mjs --css a.css[,b.css] | --css-dir src/styles
  --scales  device scale factors, launched with --force-device-scale-factor (1 = 100%)
  --min     a label fails when its edge sharpness in any frame is below this share of its frame at rest
  --frames  frames captured at most per state while it changes; --slow 0.25 plays transitions at quarter speed so the
            frames land inside the move (the blur is in those frames: once the move ends, Chrome draws the text again)
  --toggle  also click aria-pressed toggles to measure them in their other state (nothing else is clicked)
  --verbose print the sharpness of every frame`)
  process.exit(o.help ? 0 : 1)
}

const list = (s) => String(s).split(',').map((x) => x.trim()).filter(Boolean)
const themes = list(o.themes), appearances = list(o.appearances), routes = list(o.routes), scales = list(o.scales).map(Number)
const min = Number(o.min), maxFrames = Number(o.frames), slow = Number(o.slow), pad = 2
const outDir = resolve(o.out)
const pct = (x) => `${Math.round(x * 100)}%`
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'control'

const pw = o.url || o.dir ? (() => { for (const r of [createRequire(join(process.cwd(), 'noop.js')), createRequire(import.meta.url)]) try { return r('playwright') ?? r('@playwright/test') } catch {} return null })() : null
if ((o.url || o.dir) && !pw) { console.error('frames.mjs needs Playwright: npm i -D playwright && npx playwright install chromium'); process.exit(3) }

// ---------------------------------------------------------------- static scan: the same rule as test/chonkpop.test.mjs
const staticProblems = []
const scanned = [...o.css.flatMap(list), ...(o['css-dir'] ? readdirSync(o['css-dir']).filter((f) => f.endsWith('.css')).map((f) => join(o['css-dir'], f)) : [])]
for (const file of scanned) {
  for (const m of movingRules(readFileSync(file, 'utf8'))) staticProblems.push(`${file}: ${m.scope ? `${m.scope} / ` : ''}${m.selector} moves (${m.why})`)
}

// ---------------------------------------------------------------- pixels
/** Decodes an 8-bit non-interlaced RGB/RGBA PNG, as Chromium writes screenshots. */
function decodePng(buf) {
  let pos = 8, width = 0, height = 0, colourType = 0, interlace = 0
  const idat = []
  while (pos < buf.length) {
    const length = buf.readUInt32BE(pos), type = buf.toString('latin1', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + length)
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); colourType = data[9]; interlace = data[12] }
    else if (type === 'IDAT') idat.push(data)
    else if (type === 'IEND') break
    pos += 12 + length
  }
  const ch = { 2: 3, 6: 4 }[colourType]
  if (!ch || interlace) throw new Error(`unsupported PNG (colour type ${colourType}, interlace ${interlace})`)
  const raw = inflateSync(Buffer.concat(idat)), stride = width * ch, out = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    const prev = y ? out.subarray((y - 1) * stride, y * stride) : null, cur = out.subarray(y * stride, (y + 1) * stride)
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? cur[i - ch] : 0, b = prev ? prev[i] : 0, c = prev && i >= ch ? prev[i - ch] : 0
      let v = line[i]
      if (filter === 1) v += a
      else if (filter === 2) v += b
      else if (filter === 3) v += (a + b) >> 1
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c }
      else if (filter !== 0) throw new Error(`bad PNG filter ${filter}`)
      cur[i] = v & 255
    }
  }
  const rgba = new Uint8Array(width * height * 4)
  for (let i = 0, j = 0; i < width * height; i++, j += ch) { rgba.set(out.subarray(j, j + 3), i * 4); rgba[i * 4 + 3] = ch === 4 ? out[j + 3] : 255 }
  return { width, height, data: rgba }
}

/** Squared gradient energy of a crop, summed over red, green and blue: the loss of sub-pixel text rendering shows there. */
function gradientEnergy({ width, height, data }) {
  let g = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      for (let c = 0; c < 3; c++) {
        if (x + 1 < width) g += (data[i + 4 + c] - data[i + c]) ** 2
        if (y + 1 < height) g += (data[i + width * 4 + c] - data[i + c]) ** 2
      }
    }
  }
  return g
}

/** Squared colour contrast of a crop, read from its own pixels: the median is what is behind the label, the far
 *  percentile is the label. For a label the page cannot describe (a gradient or an image behind it). */
function pixelContrast({ width, height, data }) {
  const n = width * height
  let c = 0
  for (let ch = 0; ch < 3; ch++) {
    const sorted = new Uint8Array(n)
    for (let i = 0; i < n; i++) sorted[i] = data[i * 4 + ch]
    sorted.sort()
    const bg = sorted[n >> 1], lo = sorted[Math.floor(n * 0.01)], hi = sorted[Math.min(n - 1, Math.floor(n * 0.99))]
    c += ((hi - bg >= bg - lo ? hi : lo) - bg) ** 2
  }
  return c / 3
}

// ---------------------------------------------------------------- in the page
// These functions are serialised and run in the page: they see nothing defined in this file, so the one helper they
// share is installed on window first. It returns the boxes of the text nodes meant to be read inside a control
// (never what is in an icon) and the element that gives them their colour.
const INSTALL_LABEL = () => {
  window.__twLabel = (root) => {
    const parts = []
    let text = '', colourOf = null
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.textContent.trim()
      if (!t || n.parentElement.closest('svg, script, style, [aria-hidden="true"], .sr-only')) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      for (const r of range.getClientRects()) if (r.width >= 2 && r.height >= 2) parts.push(r)
      text += t + ' '
      colourOf ??= n.parentElement
    }
    return parts.length ? { left: Math.min(...parts.map((r) => r.left)), top: Math.min(...parts.map((r) => r.top)), right: Math.max(...parts.map((r) => r.right)), bottom: Math.max(...parts.map((r) => r.bottom)), text: text.replace(/\s+/g, ' ').trim(), colourOf } : null
  }
}

// Every control on the page that has a label. Icon-only controls have nothing to read and are skipped.
const DISCOVER = (include) => {
  const out = []
  const selector = include || 'button, a[href], [role="button"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], summary'
  for (const el of document.querySelectorAll(selector)) {
    if (el.disabled || ['aria-disabled', 'aria-busy'].some((a) => el.getAttribute(a) === 'true') || el.closest('[disabled], [inert], [aria-hidden="true"], dialog:not([open]), [hidden]')) continue
    const s = getComputedStyle(el), box = el.getBoundingClientRect()
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.1 || box.width < 8 || box.height < 8) continue
    const label = window.__twLabel(el)
    if (!label) continue
    el.setAttribute('data-tw-frame', String(out.length))
    out.push({
      id: out.length, text: label.text.slice(0, 40),
      name: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : ''),
      toggle: el.hasAttribute('aria-pressed') && el.getAttribute('role') !== 'tab',
      selected: ['aria-pressed', 'aria-selected'].some((a) => el.getAttribute(a) === 'true') || el.getAttribute('aria-current') === 'page',
    })
  }
  return out
}

// Where the control is now, the crop of its label, and where the pointer can wait away from it.
const GEOMETRY = ({ id, pad }) => {
  const el = document.querySelector(`[data-tw-frame="${id}"]`)
  const box = el.getBoundingClientRect()
  if (box.bottom <= 0 || box.top >= innerHeight || box.right <= 0 || box.left >= innerWidth) return { skip: 'outside the viewport' }
  const label = window.__twLabel(el)
  if (!label) return { skip: 'no text to read' }
  const cx = box.left + box.width / 2, cy = box.top + box.height / 2
  const hit = document.elementFromPoint(cx, cy)
  if (!hit || (hit !== el && !el.contains(hit))) return { skip: `covered by ${hit ? hit.tagName.toLowerCase() + (typeof hit.className === 'string' && hit.className ? `.${hit.className.trim().split(/\s+/)[0]}` : '') : 'nothing'}` }
  const s = getComputedStyle(el)
  // The label and a little around it, kept inside the face of the control (past its border) so its frame and shadow stay out.
  const inside = { left: box.left + parseFloat(s.borderLeftWidth), top: box.top + parseFloat(s.borderTopWidth), right: box.right - parseFloat(s.borderRightWidth), bottom: box.bottom - parseFloat(s.borderBottomWidth) }
  const crop = { left: Math.max(label.left - pad, inside.left, 0), top: Math.max(label.top - pad, inside.top, 0), right: Math.min(label.right + pad, inside.right, innerWidth), bottom: Math.min(label.bottom + pad, inside.bottom, innerHeight) }
  if (crop.right - crop.left < 6 || crop.bottom - crop.top < 6) return { skip: 'label too small to measure' }
  label.colourOf.setAttribute('data-tw-colour-of', '')
  // The pointer works in viewport coordinates; a screenshot clip is taken from the top of the document.
  return { cx, cy, crop: { left: crop.left + scrollX, top: crop.top + scrollY, right: crop.right + scrollX, bottom: crop.bottom + scrollY }, text: label.text.slice(0, 40), rest: box.left < 40 && box.top < 40 ? { x: innerWidth - 2, y: innerHeight - 2 } : { x: 1, y: 1 } }
}

// What could move or blur the control itself: compared between rest and the settled states. (Opacity is left out: a
// label that merely changes opacity is not blurred, and one that fades shows up in the frames.)
const MOTION = (id) => {
  const s = getComputedStyle(document.querySelector(`[data-tw-frame="${id}"]`))
  return { transform: s.transform, translate: s.translate, rotate: s.rotate, scale: s.scale, filter: s.filter }
}

// The colour of the label and of what is behind it, as drawn now (hover and press may change either). The label's
// sharpness is divided by their squared contrast, so a label that changes colour is compared with its own rest frame.
const COLOURS = (id) => {
  const control = document.querySelector(`[data-tw-frame="${id}"]`)
  const parse = (c) => {
    const m = c.match(/^rgba?\(([^)]+)\)/)
    if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 } }
    const s = c.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/)
    return s ? { r: s[1] * 255, g: s[2] * 255, b: s[3] * 255, a: Number(s[4] ?? 1) } : null
  }
  const textEl = control.matches('[data-tw-colour-of]') ? control : control.querySelector('[data-tw-colour-of]')
  const layers = []
  for (let n = textEl; n; n = n.parentElement) {
    const s = getComputedStyle(n)
    if (s.backgroundImage !== 'none' || Number(s.opacity) < 0.99) return { contrast: null }
    const c = parse(s.backgroundColor)
    if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break }
  }
  let bg = { r: 255, g: 255, b: 255 }
  for (const c of layers.reverse()) bg = { r: c.r * c.a + bg.r * (1 - c.a), g: c.g * c.a + bg.g * (1 - c.a), b: c.b * c.a + bg.b * (1 - c.a) }
  let fg = textEl && parse(getComputedStyle(textEl).color)
  if (!fg) return { contrast: null }
  if (fg.a < 1) fg = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) }
  return { contrast: ((fg.r - bg.r) ** 2 + (fg.g - bg.g) ** 2 + (fg.b - bg.b) ** 2) / 3 }
}

const NO_RUNNING = () => !document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity)

// ---------------------------------------------------------------- live run
const dir = o.dir ? resolve(o.dir) : null
const server = dir ? await new Promise((res) => {
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
  const s = createServer((rq, rs) => {
    const path = join(dir, decodeURIComponent(new URL(rq.url, 'http://x').pathname).replace(/\/$/, '/index.html'))
    if (!path.startsWith(dir) || !existsSync(path) || !statSync(path).isFile()) { rs.writeHead(404).end(); return }
    rs.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(path))
  }).listen(0, '127.0.0.1', () => res({ s, url: `http://127.0.0.1:${s.address().port}/` }))
}) : { s: null, url: o.url }

const results = []
const liveProblems = []
if (o.url || o.dir) {
  for (const scale of scales) {
    const profile = mkdtempSync(join(tmpdir(), 'tw-frames-'))
    let context
    try {
      context = await pw.chromium.launchPersistentContext(profile, {
        headless: false, channel: o.channel || undefined, viewport: null,
        args: [`--force-device-scale-factor=${scale}`, `--window-size=${o.width},${o.height}`, '--window-position=0,0', '--disable-features=CalculateNativeWinOcclusion'],
      })
    } catch (e) {
      rmSync(profile, { recursive: true, force: true })
      console.error(`Could not launch a headed Chromium (this check does not work headless): ${e.message.split('\n')[0]}`)
      server.s?.close()
      process.exit(3)
    }
    try {
      for (const theme of themes) for (const appearance of appearances) for (const route of routes) {
        const page = await context.newPage()
        await page.addInitScript(([key, value, extra]) => { try { value === 'none' ? localStorage.removeItem(key) : localStorage.setItem(key, value); for (const [k, v] of extra) localStorage.setItem(k, v) } catch {} }, [o['storage-key'], theme, o.storage.map((p) => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)] })])
        await page.goto(new URL(route, server.url).href, { waitUntil: 'networkidle' })
        if (appearance === 'dark' && o.dark.startsWith('class:')) await page.evaluate((c) => document.documentElement.classList.add(c), o.dark.slice(6))
        await page.evaluate(() => document.fonts?.ready.then(() => true))
        await page.evaluate(INSTALL_LABEL)
        await page.waitForTimeout(200)
        const tag = [theme, o.tag, appearance, `${Math.round(scale * 100)}pct`, route === '/' ? '' : route.replace(/\W+/g, '_')].filter(Boolean).join('-')
        const where = `${Math.round(scale * 100)}% ${theme}/${appearance}${route === '/' ? '' : ` ${route}`}`
        const dpr = await page.evaluate(() => devicePixelRatio)
        if (Math.abs(dpr - scale) > 0.01) liveProblems.push(`${where}: could not set the scaling, devicePixelRatio is ${dpr}`)
        const applied = await page.evaluate((a) => document.documentElement.getAttribute(a) ?? 'none', o.attr)
        if (theme !== 'none' && applied !== theme) liveProblems.push(`${where}: theme not applied (saw ${applied})`)
        const cdp = await context.newCDPSession(page)
        // Transitions play at --slow, so the frames land inside the move; each capture freezes the page for an instant.
        await cdp.send('Animation.enable')
        await cdp.send('Animation.setPlaybackRate', { playbackRate: slow })
        const settle = () => page.waitForFunction(NO_RUNNING, null, { timeout: 6000 }).catch(() => {})
        const el = (fn, arg) => page.evaluate(fn, arg)
        // One frame of the label crop, with the colours it was drawn in. The page is frozen for the capture, so the
        // colours read are those of the frame taken (halfway through a colour transition they would not match).
        const grab = async (crop) => {
          const rate = (playbackRate) => cdp.send('Animation.setPlaybackRate', { playbackRate })
          await rate(0)
          let frame
          try {
            const { contrast } = await el(COLOURS, crop.id)
            const clip = { x: crop.left, y: crop.top, width: crop.right - crop.left, height: crop.bottom - crop.top, scale: 1 }
            if (!Object.values(clip).every(Number.isFinite) || clip.width <= 0 || clip.height <= 0) throw new Error(`cannot capture the label of control ${crop.id}: crop ${JSON.stringify(clip)}`)
            const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: false })
            const png = Buffer.from(data, 'base64'), img = decodePng(png)
            frame = { png, img, g: gradientEnergy(img), contrast }
          } finally { await rate(slow) }
          return frame
        }

        const measure = async (control, state) => {
          await page.evaluate((i) => document.querySelector(`[data-tw-frame="${i}"]`).scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }), control.id)
          await settle()
          const geo = await el(GEOMETRY, { id: control.id, pad })
          const row = { scale, theme, appearance, route, control: { ...control, text: geo.text ?? control.text }, state, name: `${String(control.id).padStart(2, '0')}-${slug(geo.text || control.text || control.name)}-${state}` }
          if (geo.skip) return { ...row, skipped: geo.skip }
          const crop = { id: control.id, ...geo.crop }
          // Edge sharpness: gradient energy per unit of colour contrast, as a share of rest. The page gives the contrast
          // when it can (label colour against what is behind it); over a gradient or image the crop's own pixels do.
          const sharp = (f) => f.g / (f.contrast ?? pixelContrast(f.img))
          // Frames come as fast as they can while the state changes (transitions play at --slow), then again once settled.
          const burst = async () => { const frames = []; const t0 = Date.now(); do frames.push(await grab(crop)); while (frames.length < maxFrames && Date.now() - t0 < 900); return frames }
          await page.mouse.move(geo.rest.x, geo.rest.y)
          await settle()
          const rest = [await grab(crop), await grab(crop), await grab(crop)]
          const restSharp = rest.map(sharp).reduce((a, b) => a + b, 0) / rest.length
          const drift = (Math.max(...rest.map(sharp)) - Math.min(...rest.map(sharp))) / restSharp
          // Something animates behind the label (a shimmer, a caret): rest is not one picture, so there is nothing to compare with.
          if (drift > 0.05) return { ...row, skipped: `rest frames differ by ${pct(drift)} (something animates behind the label)` }
          const motionRest = await el(MOTION, control.id)
          await page.mouse.move(geo.cx, geo.cy)
          const hovering = await burst()
          await settle()
          const hoverStill = [await grab(crop), await grab(crop)]
          const motionHover = await el(MOTION, control.id)
          await page.mouse.down()
          const pressing = await burst()
          await settle()
          const pressStill = [await grab(crop), await grab(crop)]
          const motionPress = await el(MOTION, control.id)
          // Let go without a click: one that reaches the page would submit, open or delete something.
          await page.evaluate(() => { window.__twSwallow = (e) => { e.preventDefault(); e.stopImmediatePropagation() }; window.addEventListener('click', window.__twSwallow, true) })
          await page.mouse.up()
          await page.evaluate(() => window.removeEventListener('click', window.__twSwallow, true))
          const lowest = (groups) => groups.flatMap(([phase, frames]) => frames.map((f) => ({ png: f.png, phase, ratio: sharp(f) / restSharp }))).reduce((a, b) => (b.ratio < a.ratio ? b : a))
          if (o.verbose) for (const [phase, frames] of [['rest', rest], ['hovering', hovering], ['hovered', hoverStill], ['pressing', pressing], ['pressed', pressStill]]) for (const [i, f] of frames.entries()) console.log(`    ${row.name} ${phase.padEnd(9)} #${i} sharpness ${pct(sharp(f) / restSharp)} (gradient ${f.g}, contrast ${Math.round(f.contrast ?? 0)})`)
          const hover = lowest([['hovering', hovering], ['hovered', hoverStill]]), press = lowest([['pressing', pressing], ['pressed', pressStill]])
          const changes = (m) => Object.keys(m).filter((k) => m[k] !== motionRest[k])
          const hoverMoves = changes(motionHover), pressMoves = changes(motionPress)
          const failed = hover.ratio < min || press.ratio < min || hoverMoves.length || pressMoves.length
          const r = { ...row, restSharp, hover: hover.ratio, press: press.ratio, hoverPhase: hover.phase, pressPhase: press.phase, hoverMoves, pressMoves }
          if (failed || o['keep-frames']) {
            const frames = join(outDir, tag)
            mkdirSync(frames, { recursive: true })
            writeFileSync(join(frames, `${row.name}-rest.png`), rest[0].png)
            writeFileSync(join(frames, `${row.name}-hover-lowest.png`), hover.png)
            writeFileSync(join(frames, `${row.name}-press-lowest.png`), press.png)
            r.frames = frames
          }
          const what = `"${row.control.text}" (${control.name})${state === 'flipped' ? ', toggled' : ''}`
          if (hover.ratio < min) liveProblems.push(`${where}: ${what} label sharpness drops to ${pct(hover.ratio)} of rest while ${hover.phase}`)
          if (press.ratio < min) liveProblems.push(`${where}: ${what} label sharpness drops to ${pct(press.ratio)} of rest while ${press.phase}`)
          for (const k of hoverMoves) liveProblems.push(`${where}: ${what} ${k} changes on hover (${motionRest[k]} → ${motionHover[k]})`)
          for (const k of pressMoves) liveProblems.push(`${where}: ${what} ${k} changes on press (${motionRest[k]} → ${motionPress[k]})`)
          return r
        }

        const controls = await el(DISCOVER, o.include || null)
        for (const control of controls) {
          const first = await measure(control, 'found')
          results.push(first)
          // A toggle is also read in its other state: selected and pressed together is where Chonkpop lost its label.
          if (control.toggle && o.toggle && !first.skipped) {
            await el((i) => document.querySelector(`[data-tw-frame="${i}"]`).click(), control.id)
            await settle()
            results.push(await measure({ ...control, selected: !control.selected }, 'flipped'))
            await el((i) => document.querySelector(`[data-tw-frame="${i}"]`).click(), control.id)
            await settle()
          }
        }
        await page.close()
        console.log(`${where}: ${controls.length} control(s) with a label`)
      }
    } finally {
      await context.close()
      rmSync(profile, { recursive: true, force: true })
    }
  }
  server.s?.close()
}

// ---------------------------------------------------------------- report
const problems = [...staticProblems, ...liveProblems]
const judged = results.filter((r) => !r.skipped)
mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'report.json'), JSON.stringify({ url: server.url, headed: Boolean(o.url || o.dir), min, slow, scales, startedAt, staticScan: staticProblems, results, problems }, null, 2))
const ok = (r) => r.hover >= min && r.press >= min && !r.hoverMoves.length && !r.pressMoves.length
const cells = (r) => {
  if (r.skipped) return ['-', '-', '-', '-', `skipped: ${r.skipped}`]
  const changes = [...r.hoverMoves.map((k) => `${k} on hover`), ...r.pressMoves.map((k) => `${k} on press`)].join(', ')
  return [Math.round(r.restSharp), pct(r.hover), pct(r.press), changes || 'none', ok(r) ? 'ok' : 'FAIL']
}
const live = Boolean(o.url || o.dir)
const md = [
  `# Label sharpness across frames`, ``,
  live ? `URL: ${server.url}  ·  headed Chromium  ·  scales ${scales.map((s) => `${Math.round(s * 100)}%`).join(', ')}  ·  transitions at ${slow}× speed  ·  fail below ${pct(min)} of rest  ·  ${judged.length} judged, ${results.length - judged.length} skipped` : `Static scan of ${scanned.length} stylesheet(s): fails on any rule that moves something that may hold text`, ``,
  ...(live ? [`| where | control | label | state | rest | hover min | press min | what changes | verdict |`, `|---|---|---|---|---|---|---|---|---|`, ...results.map((r) => `| ${Math.round(r.scale * 100)}% ${r.theme}/${r.appearance} | ${r.control.name}${r.control.selected ? ' (selected)' : ''} | ${r.control.text} | ${r.state} | ${cells(r).join(' | ')} |`), ``] : []),
  problems.length ? `## Problems (${problems.length})\n${problems.map((p) => `- ${p}`).join('\n')}` : '## No problems found by this check', ``,
  live ? `Edge sharpness is the squared gradient energy of the label crop over the red, green and blue channels, divided by the squared colour contrast of the label (from the page, or from the crop's own pixels over a gradient or image), as a share of its frame at rest. Chrome drops sub-pixel text rendering on a layer that moves or is filtered, and the loss shows in those channels; headless does not reproduce it. Evidence, not proof: look at the saved frames.` : `Allowed to move: the switch knob, a tick or other \`::before\` / \`::after\` decoration, an icon, an image, and a floating layer as it opens. \`lib/motion.mjs\` has the exact list.`,
].join('\n')
writeFileSync(join(outDir, 'report.md'), md + '\n')
console.log(live ? `\n${judged.length} control(s) judged at ${scales.length} scale(s), ${problems.length} problem(s). Report: ${join(outDir, 'report.md')}` : `\nStatic scan of ${scanned.length} stylesheet(s): ${staticProblems.length} problem(s). Report: ${join(outDir, 'report.md')}`)
process.exit(problems.length ? 1 : 0)

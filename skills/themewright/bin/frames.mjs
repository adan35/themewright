#!/usr/bin/env node
// Label sharpness across frames: the live check for "text never rides a moving layer" (quality-contract.md, Motion).
//
// A control moved by a transform, or drawn through a filter, is put on a compositor layer, where Chrome gives up
// sub-pixel text rendering and resamples the label. On a 100%-scaled screen every label in a Chonkpop button went
// soft for as long as the pointer stayed on it (reported on a till, 2026-12-20). verify.mjs cannot see that: it runs
// headless, never hovers, and screenshots at rest. This tool hovers and presses real controls in a HEADED Chromium
// at 100%, 125% and 150% scaling and captures the label in every frame it can while the state changes and after it
// has settled. Each frame is read against the same state with nothing moving (the control and its ancestors as they
// are at rest, in the state's own colours): the label fails when its edge sharpness drops below 85% of that in any
// frame, or when a transform, a filter or an opacity appears on it or on a parent on hover or press.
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
import { inflateSync, deflateSync } from 'node:zlib'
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
  --min     a label fails when its edge sharpness in any hovered or pressed frame is below this share of the same
            state with nothing moving (the control at rest, in the state's own colours)
  --frames  frames captured at most per state while it changes; --slow 0.25 plays transitions at quarter speed so the
            frames land inside the move (a label on a moving layer stays grayscale after the move too, for as long as
            the pointer is there: the settled frames are taken as well)
  --toggle  also click aria-pressed toggles to measure them in their other state (nothing else is clicked)
  --verbose print the sharpness of every frame`)
  process.exit(o.help ? 0 : 1)
}

const list = (s) => String(s).split(',').map((x) => x.trim()).filter(Boolean)
const themes = list(o.themes), appearances = list(o.appearances), routes = list(o.routes), scales = list(o.scales).map(Number)
const min = Number(o.min), maxFrames = Number(o.frames), slow = Number(o.slow), pad = 2
const outDir = resolve(o.out)
const pct = (x) => (x === null || x === undefined ? 'n/a' : `${Math.round(x * 100)}%`)
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'control'

const pw = o.url || o.dir ? (() => { for (const r of [createRequire(join(process.cwd(), 'noop.js')), createRequire(import.meta.url)]) try { return r('playwright') ?? r('@playwright/test') } catch {} return null })() : null
if ((o.url || o.dir) && !pw) { console.error('frames.mjs needs Playwright: npm i -D playwright && npx playwright install chromium'); process.exit(3) }

// ---------------------------------------------------------------- static scan: the same rule as test/chonkpop.test.mjs
const staticProblems = []
const scanned = [...o.css.flatMap(list), ...(o['css-dir'] ? readdirSync(o['css-dir']).filter((f) => f.endsWith('.css')).map((f) => join(o['css-dir'], f)) : [])]
for (const file of scanned) if (!existsSync(file)) { console.error(`frames.mjs: no stylesheet at ${file}`); process.exit(3) }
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

/** A rectangle cut out of an image (in its own pixels). */
function cut({ width, height, data }, x, y, w, h) {
  x = Math.max(0, x); y = Math.max(0, y); w = Math.min(w, width - x); h = Math.min(h, height - y)
  if (w <= 0 || h <= 0) return null
  const out = new Uint8Array(w * h * 4)
  for (let row = 0; row < h; row++) out.set(data.subarray(((y + row) * width + x) * 4, ((y + row) * width + x + w) * 4), row * w * 4)
  return { width: w, height: h, data: out }
}

/** An RGBA image as a PNG: for the frames that are kept as evidence. */
function encodePng({ width, height, data }) {
  const crc32 = (buf) => { let h = 0xffffffff; for (const b of buf) { h ^= b; for (let k = 0; k < 8; k++) h = (h >>> 1) ^ (0xedb88320 & -(h & 1)) } return (h ^ 0xffffffff) >>> 0 }
  const chunk = (type, body) => { const len = Buffer.alloc(4); len.writeUInt32BE(body.length); const td = Buffer.concat([Buffer.from(type, 'latin1'), body]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]) }
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) { raw[y * (width * 4 + 1)] = 0; Buffer.from(data.buffer, data.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1) }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

// ---------------------------------------------------------------- in the page
// These functions are serialised and run in the page: they see nothing defined in this file, so what they share is
// installed on window first: the boxes of the text nodes meant to be read inside a control (never what is in an
// icon), and the properties that can give a label a layer of its own.
const INSTALL_LABEL = () => {
  window.__twLabel = (root) => {
    const parts = []
    let text = ''
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.textContent.trim()
      if (!t || n.parentElement.closest('svg, script, style, [aria-hidden="true"], .sr-only')) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      for (const r of range.getClientRects()) if (r.width >= 2 && r.height >= 2) parts.push(r)
      text += t + ' '
    }
    return parts.length ? { left: Math.min(...parts.map((r) => r.left)), top: Math.min(...parts.map((r) => r.top)), right: Math.max(...parts.map((r) => r.right)), bottom: Math.max(...parts.map((r) => r.bottom)), text: text.replace(/\s+/g, ' ').trim() } : null
  }
  // [key in a computed style, property in CSS]
  window.__twLayer = [['transform', 'transform'], ['translate', 'translate'], ['rotate', 'rotate'], ['scale', 'scale'], ['filter', 'filter'], ['opacity', 'opacity'], ['backdropFilter', 'backdrop-filter'], ['clipPath', 'clip-path'], ['perspective', 'perspective']]
  // A label's edge energy depends on its colour (Chrome draws low-contrast text a little bolder), so every frame of a
  // state has to be drawn in that state's final colours: in the frame that starts the state's transitions, those of
  // colour end at once. What may move keeps its transition, slowed.
  window.__twFinishColours = () => {
    for (const a of document.getAnimations()) if (a instanceof CSSTransition && /color$|^background|^fill$|^stroke$|shadow$/.test(a.transitionProperty)) { try { a.finish() } catch {} }
    return document.getAnimations().length
  }
  window.__twBegin = () => new Promise((done) => requestAnimationFrame(() => done(window.__twFinishColours())))
  // Two animation frames: what was restyled has been painted by then.
  window.__twPainted = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))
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
  // The pointer works in viewport coordinates; a screenshot clip is taken from the top of the document.
  return { cx, cy, crop: { left: crop.left + scrollX, top: crop.top + scrollY, right: crop.right + scrollX, bottom: crop.bottom + scrollY, labelLeft: label.left + scrollX, labelTop: label.top + scrollY }, text: label.text.slice(0, 40), rest: box.left < 40 && box.top < 40 ? { x: innerWidth - 2, y: innerHeight - 2 } : { x: 1, y: 1 } }
}

// What could carry the label onto a layer of its own, on the control and on each ancestor above it, as drawn now.
// Opacity is in (text that fades is resampled like text that moves), and so are a parent's: a card that lifts under a
// button takes the label with it.
const SNAPSHOT = (id) => {
  const out = []
  for (let n = document.querySelector(`[data-tw-frame="${id}"]`); n && n !== document.documentElement; n = n.parentElement) {
    const s = getComputedStyle(n)
    out.push({ name: n.tagName.toLowerCase() + (typeof n.className === 'string' && n.className.trim() ? `.${n.className.trim().split(/\s+/)[0]}` : ''), ...Object.fromEntries(window.__twLayer.map(([p]) => [p, s[p]])) })
  }
  return out
}

// The state as it is, minus the motion: on the control and its ancestors, every layer property that differs from
// rest is put back to its rest value, with no transition. Captured while hovered or pressed, that is the same label,
// in the same colours and in the same place, with nothing moving: what the state's frames are read against.
const STILL = ({ id, rest }) => {
  let css = '', i = 0
  for (let n = document.querySelector(`[data-tw-frame="${id}"]`); n && n !== document.documentElement; n = n.parentElement, i++) {
    const s = getComputedStyle(n)
    const back = window.__twLayer.filter(([p]) => s[p] !== (rest[i] ?? s)[p])
    if (!back.length) continue
    n.setAttribute('data-tw-still', String(i))
    css += `[data-tw-still="${i}"] { ${back.map(([p, name]) => `${name}: ${rest[i][p]} !important`).join('; ')}; transition: none !important; }\n`
  }
  const tag = document.createElement('style')
  tag.id = 'tw-still'
  tag.textContent = css
  document.head.append(tag)
  return css
}
const UNSTILL = () => { document.getElementById('tw-still')?.remove(); for (const n of document.querySelectorAll('[data-tw-still]')) n.removeAttribute('data-tw-still') }

// Where the control and its label are, in document coordinates, next to the crop: why a crop that came back empty
// is empty. `inside` when the label is verifiably still in the crop (then the capture is what failed).
const WHERE = ({ id, crop }) => {
  const el = document.querySelector(`[data-tw-frame="${id}"]`), box = el.getBoundingClientRect(), label = window.__twLabel(el)
  const at = (x, y) => `${Math.round(x)},${Math.round(y)}`
  if (box.top < 0 || box.bottom > innerHeight || box.left < 0 || box.right > innerWidth) return { inside: false, where: `the control is outside the viewport while scrolled to ${at(scrollX, scrollY)} (it is at ${at(box.left, box.top)} in a ${innerWidth}x${innerHeight} viewport)` }
  if (!label) return { inside: false, where: 'the control has no text now' }
  const l = { left: label.left + scrollX, top: label.top + scrollY, right: label.right + scrollX, bottom: label.bottom + scrollY }
  const inside = l.right > crop.left && l.left < crop.right && l.bottom > crop.top && l.top < crop.bottom
  return { inside, where: inside ? `the label is inside the crop (label at ${at(l.left, l.top)}, crop at ${at(crop.left, crop.top)})` : `the label is at ${at(l.left, l.top)} and the crop at ${at(crop.left, crop.top)}: the layout moved` }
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
        // A state begins: one animation frame later its colours are final (see __twBegin).
        const begin = () => el(() => window.__twBegin())
        // Two animation frames, but never longer than 400ms (a window that is not on screen runs them slowly).
        const painted = () => Promise.race([el(() => window.__twPainted()), page.waitForTimeout(400)])
        // One frame of the label crop. The page is frozen for the capture, so the frame is one instant of the state.
        // Now and then, at 150%, Chromium hands a clipped readback back before it has painted the region (one flat
        // colour): such a frame is taken again after two painted frames, then once more as part of the whole viewport,
        // and if it stays empty it is flagged rather than read as a label without edges.
        // A button that sinks a few pixels by layout takes its label with it: the crop follows (up to 8px, in whole
        // device pixels), or the button's own frame would slide into it and be read as a change in sharpness.
        const grab = async (atRest, floor = 0) => {
          const rate = (playbackRate) => cdp.send('Animation.setPlaybackRate', { playbackRate })
          await rate(0)
          const [dx, dy] = await el(({ id, labelLeft, labelTop }) => {
            const l = window.__twLabel(document.querySelector(`[data-tw-frame="${id}"]`))
            const d = l ? [l.left + scrollX - labelLeft, l.top + scrollY - labelTop] : [0, 0]
            return d.some((v) => Math.abs(v) > 8) ? [0, 0] : d.map((v) => Math.round(v * devicePixelRatio) / devicePixelRatio)
          }, atRest)
          const crop = { ...atRest, left: atRest.left + dx, right: atRest.right + dx, top: atRest.top + dy, bottom: atRest.bottom + dy }
          const clip = { x: crop.left, y: crop.top, width: crop.right - crop.left, height: crop.bottom - crop.top, scale: 1 }
          if (!Object.values(clip).every(Number.isFinite) || clip.width <= 0 || clip.height <= 0) throw new Error(`cannot capture the label of control ${crop.id}: crop ${JSON.stringify(clip)}`)
          const whole = async () => {
            await rate(0)
            try {
              const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
              const [sx, sy] = await page.evaluate(() => [scrollX, scrollY])
              const img = cut(decodePng(Buffer.from(data, 'base64')), Math.round((crop.left - sx) * scale), Math.round((crop.top - sy) * scale), Math.round((crop.right - crop.left) * scale), Math.round((crop.bottom - crop.top) * scale))
              return img && { png: encodePng(img), img, g: gradientEnergy(img), empty: false }
            } catch { return null } finally { await rate(slow) }
          }
          for (let attempt = 0; ; attempt++) {
            await rate(0)
            let frame
            try {
              const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: false })
              const png = Buffer.from(data, 'base64'), img = decodePng(png)
              frame = { png, img, g: gradientEnergy(img), empty: false }
            } finally { await rate(slow) }
            if (frame.g >= floor) return frame
            if (attempt < 2) { await painted(); continue }
            const again = await whole()
            return again && again.g >= floor ? again : { ...frame, empty: true }
          }
        }

        // Newer Chromium (seen on 159) drops :hover and :active when a screenshot is taken, so every frame after the
        // first would show the control at rest and any theme would pass. The state is pinned while it is measured.
        await cdp.send('DOM.enable')
        await cdp.send('CSS.enable')
        const pin = async (id, ...forcedPseudoClasses) => {
          const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
          const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-tw-frame="${id}"]` })
          await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses })
        }
        const holds = (id, state) => el(([i, s]) => document.querySelector(`[data-tw-frame="${i}"]`).matches(s), [id, state])

        const measure = async (control, state) => {
          await page.evaluate((i) => document.querySelector(`[data-tw-frame="${i}"]`).scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }), control.id)
          await settle()
          const geo = await el(GEOMETRY, { id: control.id, pad })
          const row = { scale, theme, appearance, route, control: { ...control, text: geo.text ?? control.text }, state, name: `${String(control.id).padStart(2, '0')}-${slug(geo.text || control.text || control.name)}-${state}` }
          if (geo.skip) return { ...row, skipped: geo.skip }
          const crop = { id: control.id, ...geo.crop }
          const take = async (n, floor) => { const out = []; for (let i = 0; i < n; i++) out.push(await grab(crop, floor)); return out }
          // How far a set of frames of one still picture disagree: near zero when nothing moves behind the label.
          const spread = (frames) => { const mean = frames.reduce((a, f) => a + f.g, 0) / frames.length; return (Math.max(...frames.map((f) => f.g)) - Math.min(...frames.map((f) => f.g))) / Math.max(mean, 1) }
          // Frames come as fast as they can while the state changes (transitions play at --slow), then again once settled.
          const burst = async (floor) => { const frames = []; const t0 = Date.now(); do frames.push(await grab(crop, floor)); while (frames.length < maxFrames && Date.now() - t0 < 900); return frames }
          // Let go without a click: one that reaches the page would submit, open or delete something.
          const release = async () => {
            await pin(control.id)
            await page.evaluate(() => { window.__twSwallow = (e) => { e.preventDefault(); e.stopImmediatePropagation() }; window.addEventListener('click', window.__twSwallow, true) })
            await page.mouse.up()
            await page.evaluate(() => window.removeEventListener('click', window.__twSwallow, true))
          }
          await page.mouse.move(geo.rest.x, geo.rest.y)
          await settle()
          let rest = await take(3)
          // Frames of rest that disagree: either one came back before it was painted in full, or something animates.
          if (spread(rest) > 0.05) { await painted(); rest = await take(3) }
          const restG = rest.reduce((a, f) => a + f.g, 0) / rest.length
          if (!restG) return { ...row, skipped: 'nothing is drawn in the label crop at rest' }
          const floor = 0.02 * restG
          if (spread(rest) > 0.05) return { ...row, skipped: `rest frames differ by ${pct(spread(rest))} (something animates behind the label)` }
          const motionRest = await el(SNAPSHOT, control.id)
          // Pass 1, the frames, in the order a pointer makes the states: hover, then press. Nothing is forced here, so
          // the label is drawn as it would be for a user (which layer Chrome keeps it on depends on that history).
          await page.mouse.move(geo.cx, geo.cy)
          await pin(control.id, 'hover')
          await begin()
          const hovering = await burst(floor)
          await settle()
          const hovered = await take(2, floor)
          const motionHover = await el(SNAPSHOT, control.id)
          const heldHover = await holds(control.id, ':hover')
          await page.mouse.down()
          await pin(control.id, 'hover', 'active')
          await begin()
          const pressing = await burst(floor)
          await settle()
          const pressed = await take(2, floor)
          const motionPress = await el(SNAPSHOT, control.id)
          const heldPress = await holds(control.id, ':hover:active')
          await release()
          if (!heldHover || !heldPress) throw new Error(`${where}: ${control.name} lost its ${heldHover ? 'pressed' : 'hovered'} state while it was captured, so nothing was measured`)
          await page.mouse.move(geo.cx, geo.cy)
          await pin(control.id, 'hover')
          // Pass 2, the references: each state again, settled, with nothing moving. On the control and its ancestors
          // every layer property is put back to its rest value, so this is the same label, in the same colours and in
          // the same place, drawn the way text is drawn when nothing rides a layer. The frames are read against it.
          // Three frames are taken and the two that agree are the reference (one may have come back before it was
          // painted in full); when none agree, something animates behind the label and the sharpness is not judged.
          const reference = async (verb) => {
            await settle()
            await el(STILL, { id: control.id, rest: motionRest })
            await settle()
            await painted()
            const [a, b, c] = await take(3, floor)
            const place = await el(WHERE, { id: control.id, crop })
            await el(UNSTILL)
            await settle()
            const pairs = [[a, b], [a, c], [b, c]].map(([x, y]) => ({ png: x.png, g: (x.g + y.g) / 2, drift: Math.abs(x.g - y.g) / Math.max((x.g + y.g) / 2, 1) })).sort((p, q) => p.drift - q.drift)
            const ref = { ...pairs[0], empty: a.empty && b.empty && c.empty }
            if (o.verbose) console.log(`    ${row.name} while ${verb}: ${place.where}`)
            // Nothing in the crop. If the label is verifiably still inside it, the capture is what failed (Chromium did
            // not paint it): that is not evidence about the theme, so the state is not judged. A control that has left
            // the viewport, or whose label has moved away, is. Either way a picture of the viewport is kept.
            if (ref.empty) {
              const dir = join(outDir, tag)
              mkdirSync(dir, { recursive: true })
              const shot = join(dir, `${row.name}-${verb}-viewport.png`)
              writeFileSync(shot, Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
              ref.gone = !place.inside
              ref.why = place.inside ? `the capture came back empty while ${verb} although the label is in its crop, so the sharpness is not judged (${shot})` : `${place.where} (${shot})`
            }
            return ref
          }
          const hoverRef = await reference('hovered')
          await page.mouse.down()
          await pin(control.id, 'hover', 'active')
          await begin()
          const pressRef = await reference('pressed')
          await release()
          // Edge sharpness: the squared gradient energy of the label crop, as a share of the same state with nothing
          // moving. Where that state cannot be captured, the sharpness is not judged and the row says why.
          const read = (ref, groups, verb) => {
            const all = groups.flatMap(([phase, frames]) => frames.map((f) => ({ png: f.png, phase, empty: f.empty, ratio: ref.g && !ref.empty && ref.drift <= 0.05 && !f.empty ? f.g / ref.g : null })))
            const lowest = all.reduce((a, b) => (b.ratio !== null && (a.ratio === null || b.ratio < a.ratio) ? b : a))
            const blanks = all.filter((f) => f.empty).length
            // A frame that came back empty is evidence only when they all did: then the label is in none of them.
            if (ref.g && !ref.empty && ref.drift <= 0.05 && blanks === all.length) return { ...lowest, gone: true, why: `the label is in none of its frames while ${verb} (hidden, or moved out of the crop)` }
            if (ref.empty || ref.drift > 0.05) return { ...lowest, gone: Boolean(ref.gone), why: ref.why ?? `something animates behind the label while ${verb}, so its sharpness is not judged` }
            return { ...lowest, blanks }
          }
          const hover = read(hoverRef, [['hovering', hovering], ['hovered', hovered]], 'hovered'), press = read(pressRef, [['pressing', pressing], ['pressed', pressed]], 'pressed')
          const changes = (now) => now.flatMap((cur, i) => Object.keys(cur).filter((k) => k !== 'name' && cur[k] !== motionRest[i]?.[k]).map((k) => ({ k: k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), where: i ? `a parent's (${cur.name}) ` : '', from: motionRest[i]?.[k], to: cur[k] })))
          // A transform or a filter on something that holds text is the rule itself. The other layer effects (a backdrop
          // filter, a clip path, a perspective) are reported, and the sharpness reading says whether they cost anything.
          const RULE = ['transform', 'translate', 'rotate', 'scale', 'filter', 'opacity']
          const hoverChanges = changes(motionHover), pressChanges = changes(motionPress)
          const moves = (list, verb) => list.filter((c) => RULE.includes(c.k)).map((c) => `${c.where}${c.k} changes on ${verb} (${c.from} → ${c.to})`)
          const notes = (list, verb) => list.filter((c) => !RULE.includes(c.k)).map((c) => `${c.where}${c.k} changes on ${verb} (${c.from} → ${c.to})`)
          const hoverMoves = moves(hoverChanges, 'hover'), pressMoves = moves(pressChanges, 'press')
          const remarks = [...notes(hoverChanges, 'hover'), ...notes(pressChanges, 'press'), ...[hover, press].flatMap((x) => [...(x.why && !x.gone ? [x.why] : []), ...(x.blanks ? [`${x.blanks} frame(s) while ${x.phase} came back empty and were not judged`] : [])])]
          const soft = (x) => x.ratio === null || x.ratio >= min ? null : x.ratio < 0.05 ? `the label is gone from its frame while ${x.phase} (${pct(x.ratio)} of the state at rest: hidden, moved out of the crop, or not painted)` : `label sharpness drops to ${pct(x.ratio)} of the state at rest while ${x.phase}`
          const gone = [hover, press].filter((x) => x.gone).map((x) => x.why)
          const failed = hoverMoves.length + pressMoves.length + gone.length > 0 || Boolean(soft(hover)) || Boolean(soft(press))
          const r = { ...row, restG, hover: hover.ratio, press: press.ratio, hoverPhase: hover.phase, pressPhase: press.phase, hoverMoves, pressMoves, remarks, gone }
          if (failed || o['keep-frames']) {
            const frames = join(outDir, tag)
            mkdirSync(frames, { recursive: true })
            writeFileSync(join(frames, `${row.name}-rest.png`), rest[0].png)
            writeFileSync(join(frames, `${row.name}-hover-lowest.png`), hover.png)
            writeFileSync(join(frames, `${row.name}-hover-at-rest.png`), hoverRef.png)
            writeFileSync(join(frames, `${row.name}-press-lowest.png`), press.png)
            writeFileSync(join(frames, `${row.name}-press-at-rest.png`), pressRef.png)
            r.frames = frames
          }
          if (o.verbose) {
            const show = (phase, frames, ref) => { for (const [i, f] of frames.entries()) console.log(`    ${row.name} ${phase.padEnd(9)} #${i} sharpness ${ref.g && !ref.empty && ref.drift <= 0.05 ? pct(f.g / ref.g) : 'n/a'} (gradient ${f.g}${f.empty ? ', empty' : ''})`) }
            show('rest', rest, { g: restG })
            show('hovering', hovering, hoverRef); show('hovered', hovered, hoverRef)
            show('pressing', pressing, pressRef); show('pressed', pressed, pressRef)
            console.log(`    ${row.name} reference: hover ${Math.round(hoverRef.g)} (drift ${pct(hoverRef.drift)}${hoverRef.empty ? ', EMPTY' : ''}), press ${Math.round(pressRef.g)} (drift ${pct(pressRef.drift)}${pressRef.empty ? ', EMPTY' : ''}); rest ${Math.round(restG)}, floor ${Math.round(floor)}`)
          }
          const what = `"${row.control.text}" (${control.name})${state === 'flipped' ? ', toggled' : ''}`
          for (const p of [...hoverMoves, ...pressMoves, ...gone, ...[soft(hover), soft(press)].filter(Boolean)]) liveProblems.push(`${where}: ${what} ${p}`)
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
const ok = (r) => (r.hover ?? 1) >= min && (r.press ?? 1) >= min && !r.hoverMoves.length && !r.pressMoves.length && !r.gone.length
const cells = (r) => {
  if (r.skipped) return ['-', '-', `skipped: ${r.skipped}`]
  const changes = [...r.hoverMoves, ...r.pressMoves, ...r.remarks].join('; ')
  return [pct(r.hover), pct(r.press), changes || 'none', ok(r) ? 'ok' : 'FAIL']
}
const live = Boolean(o.url || o.dir)
const md = [
  `# Label sharpness across frames`, ``,
  live ? `URL: ${server.url}  ·  headed Chromium  ·  scales ${scales.map((s) => `${Math.round(s * 100)}%`).join(', ')}  ·  transitions at ${slow}× speed  ·  fail below ${pct(min)} of the state at rest  ·  ${judged.length} judged, ${results.length - judged.length} skipped` : `Static scan of ${scanned.length} stylesheet(s): fails on any rule that moves something that may hold text`, ``,
  ...(live ? [`| where | control | label | state | hover min | press min | what changes | verdict |`, `|---|---|---|---|---|---|---|---|`, ...results.map((r) => `| ${Math.round(r.scale * 100)}% ${r.theme}/${r.appearance} | ${r.control.name}${r.control.selected ? ' (selected)' : ''} | ${r.control.text} | ${r.state} | ${cells(r).join(' | ')} |`), ``] : []),
  problems.length ? `## Problems (${problems.length})\n${problems.map((p) => `- ${p}`).join('\n')}` : '## No problems found by this check', ``,
  live ? `Edge sharpness is the squared gradient energy of the label's crop over the red, green and blue channels. Every hovered or pressed frame is read against the same state with nothing moving: the control and its ancestors as they are at rest, in the state's own colours (colour transitions end at once, so no frame is caught halfway through a colour change). Chrome drops sub-pixel text rendering on a layer that moves, fades or is filtered, and the loss shows in those channels; headless does not reproduce it. Evidence, not proof: look at the saved frames.` : `Allowed to move: the switch knob, a tick or other \`::before\` / \`::after\` decoration, an icon, an image, and a floating layer as it opens. \`lib/motion.mjs\` has the exact list.`,
].join('\n')
writeFileSync(join(outDir, 'report.md'), md + '\n')
console.log(live ? `\n${judged.length} control(s) judged at ${scales.length} scale(s), ${problems.length} problem(s). Report: ${join(outDir, 'report.md')}` : `\nStatic scan of ${scanned.length} stylesheet(s): ${staticProblems.length} problem(s). Report: ${join(outDir, 'report.md')}`)
process.exit(problems.length ? 1 : 0)

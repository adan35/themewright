#!/usr/bin/env node
// End-to-end run against the fixture app in a real browser (Playwright/Chromium).
// Copies the fixture to a temp project, integrates themes with the real CLI, serves it,
// and checks behaviour: persistence, first paint, preserved selections, idempotency,
// overlays/keyboard, validation, motion pause, reduced motion, rendering fallbacks.
// Then runs the visual/a11y harness (verify.mjs) unless --no-verify.
import { createServer } from 'node:http'
import { readFileSync, cpSync, mkdtempSync, existsSync, rmSync } from 'node:fs'
import { join, extname, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CLI = join(ROOT, 'skills/themewright/bin/themewright.mjs')
const req = createRequire(join(ROOT, 'noop.js'))
let pw
try { pw = req('playwright') } catch { pw = createRequire(import.meta.url)('playwright') }

const tw = (...args) => execFileSync(process.execPath, [CLI, ...args], { encoding: 'utf8' })
const ALL = 'neubrutalism,glass,soft-ui,aurora,liquid-metal,chonkpop,excel,halo'

function serve(dir) {
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json' }
  const server = createServer((rq, rs) => {
    const path = join(dir, decodeURIComponent(new URL(rq.url, 'http://x').pathname).replace(/\/$/, '/index.html'))
    if (!path.startsWith(dir) || !existsSync(path)) { rs.writeHead(404).end(); return }
    rs.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(path))
  })
  return new Promise((res) => server.listen(0, () => res({ server, url: `http://localhost:${server.address().port}/` })))
}

const results = []
async function test(name, fn) {
  try { await fn(); results.push({ name, ok: true }); console.log(`✓ ${name}`) } catch (e) { results.push({ name, ok: false, error: e.message }); console.log(`✗ ${name}\n    ${e.message.split('\n')[0]}`) }
}

const project = mkdtempSync(join(tmpdir(), 'tw-e2e-'))
cpSync(join(ROOT, 'fixture'), project, { recursive: true, filter: (s) => !s.includes('.themewright') })
// Start from a pristine app: strip any committed ThemeWright blocks, then integrate as a user would.
const html = readFileSync(join(project, 'index.html'), 'utf8').replace(/<!-- themewright:(\w+) -->[\s\S]*?<!-- \/themewright:\1 -->\n?/g, '')
execFileSync('sh', ['-c', `cat > "${join(project, 'index.html')}"`], { input: html })
const { server, url } = await serve(project)
const browser = await pw.chromium.launch()
const page = async (opts = {}, init) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts })
  if (init) await ctx.addInitScript(init)
  const p = await ctx.newPage()
  return { ctx, p }
}
const attr = (p, a = 'data-tw-theme') => p.evaluate((a) => document.documentElement.getAttribute(a), a)

await test('integrate installs all eight built-in themes and is idempotent', async () => {
  tw('integrate', '--project', project, '--themes', ALL, '--html', 'index.html', '--manifest', 'themes.json', '--initial', 'none')
  const once = readFileSync(join(project, 'index.html'), 'utf8')
  const again = tw('integrate', '--project', project, '--themes', ALL, '--html', 'index.html', '--manifest', 'themes.json', '--initial', 'none')
  assert.match(again, /no changes/)
  const twice = readFileSync(join(project, 'index.html'), 'utf8')
  assert.equal(twice, once)
  assert.equal((twice.match(/<!-- themewright:boot -->/g) ?? []).length, 1)
  assert.equal((twice.match(/data-themewright="glass"/g) ?? []).length, 1)
  assert.equal(JSON.parse(readFileSync(join(project, 'themes.json'), 'utf8')).themes.length, 8)
})

await test('existing app: no saved choice stays plain (initial none)', async () => {
  const { ctx, p } = await page()
  await p.goto(url)
  assert.equal(await attr(p), null)
  await ctx.close()
})

await test('picker applies a theme, persists it, and first paint restores it before scripts run', async () => {
  const { ctx, p } = await page()
  await p.goto(url, { waitUntil: 'networkidle' })
  await p.selectOption('#theme-picker', 'glass')
  assert.equal(await attr(p), 'glass')
  // Block app.js: the boot script alone must restore the theme.
  await p.route('**/app.js', (r) => r.abort())
  await p.reload()
  assert.equal(await attr(p), 'glass')
  assert.equal(await p.evaluate(() => localStorage.getItem('themewright.theme')), 'glass')
  await ctx.close()
})

await test('re-integrating (new initial default, fewer themes listed) keeps installed themes and a user\'s saved theme + appearance', async () => {
  const { ctx, p } = await page({}, () => { if (!sessionStorage.seeded) { localStorage.setItem('themewright.theme', 'aurora'); localStorage.setItem('fixture.appearance', 'dark'); sessionStorage.seeded = 1 } })
  await p.goto(url)
  tw('integrate', '--project', project, '--themes', 'neubrutalism', '--html', 'index.html', '--manifest', 'themes.json', '--initial', 'neubrutalism')
  await p.reload({ waitUntil: 'networkidle' })
  assert.equal(await attr(p), 'aurora')
  assert.equal(await p.evaluate(() => document.documentElement.classList.contains('dark')), true)
  assert.equal(JSON.parse(readFileSync(join(project, '.themewright/state.json'), 'utf8')).installed.length, 8)
  await ctx.close()
})

await test('new app with initial Neubrutalism: first visit shows it without writing storage', async () => {
  const { ctx, p } = await page()
  await p.goto(url)
  assert.equal(await attr(p), 'neubrutalism')
  assert.equal(await p.evaluate(() => localStorage.getItem('themewright.theme')), null)
  await ctx.close()
  tw('integrate', '--project', project, '--themes', ALL, '--html', 'index.html', '--manifest', 'themes.json', '--initial', 'none')
})

await test('dialog: opens, traps focus, Esc closes, focus returns', async () => {
  const { ctx, p } = await page({}, () => localStorage.setItem('themewright.theme', 'neubrutalism'))
  await p.goto(url, { waitUntil: 'networkidle' })
  await p.click('#open-dialog')
  assert.equal(await p.evaluate(() => document.querySelector('#invoice-dialog').open), true)
  assert.equal(await p.evaluate(() => document.querySelector('#invoice-dialog').contains(document.activeElement)), true)
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(() => document.querySelector('#invoice-dialog').open), false)
  assert.equal(await p.evaluate(() => document.activeElement.id), 'open-dialog')
  await ctx.close()
})

await test('row menu: keyboard navigation and Esc return focus', async () => {
  const { ctx, p } = await page()
  await p.goto(url, { waitUntil: 'networkidle' })
  await p.click('.row-action >> nth=0')
  assert.equal(await p.isVisible('#row-menu'), true)
  await p.keyboard.press('ArrowDown')
  assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Send reminder')
  await p.keyboard.press('Escape')
  assert.equal(await p.isVisible('#row-menu'), false)
  assert.match(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), /Actions for INV-20431/)
  await ctx.close()
})

await test('form validation marks fields invalid with a message and moves focus', async () => {
  const { ctx, p } = await page()
  await p.goto(url, { waitUntil: 'networkidle' })
  await p.click('#customer-form button[type=submit]')
  assert.equal(await p.getAttribute('#f-name', 'aria-invalid'), 'true')
  assert.match(await p.textContent('#f-name-msg'), /Enter the customer/)
  assert.equal(await p.evaluate(() => document.activeElement.id), 'f-name')
  await ctx.close()
})

await test('table selection marks the row selected', async () => {
  const { ctx, p } = await page()
  await p.goto(url, { waitUntil: 'networkidle' })
  await p.check('#invoice-rows tr:first-child input')
  assert.equal(await p.getAttribute('#invoice-rows tr:first-child', 'aria-selected'), 'true')
  await ctx.close()
})

const ambient = (p) => p.evaluate(() => document.getAnimations().filter((a) => a.effect.getTiming().iterations === Infinity && a.effect.pseudoElement === '::before').map((a) => a.playState))

await test('Aurora: ambient motion runs, pause persists across reloads', async () => {
  const { ctx, p } = await page({}, () => { if (!sessionStorage.s) { localStorage.setItem('themewright.theme', 'aurora'); sessionStorage.s = 1 } })
  await p.goto(url, { waitUntil: 'networkidle' })
  assert.deepEqual(await ambient(p), ['running'])
  assert.equal(await p.isVisible('#motion-toggle'), true)
  await p.click('#motion-toggle')
  assert.deepEqual(await ambient(p), ['paused'])
  await p.reload({ waitUntil: 'networkidle' })
  assert.equal(await attr(p, 'data-tw-motion'), 'paused')
  assert.deepEqual(await ambient(p), ['paused'])
  assert.equal(await p.getAttribute('#motion-toggle', 'aria-pressed'), 'true')
  await ctx.close()
})

await test('Aurora: reduced motion shows a static field', async () => {
  const { ctx, p } = await page({ reducedMotion: 'reduce' }, () => localStorage.setItem('themewright.theme', 'aurora'))
  await p.goto(url, { waitUntil: 'networkidle' })
  assert.deepEqual(await ambient(p), [])
  assert.notEqual(await p.evaluate(() => getComputedStyle(document.body, '::before').backgroundImage), 'none')
  await ctx.close()
})

await test('Glass: low-power devices get opaque panes and no blur', async () => {
  const { ctx, p } = await page({}, () => { localStorage.setItem('themewright.theme', 'glass'); Object.defineProperty(navigator, 'deviceMemory', { get: () => 2 }) })
  await p.goto(url, { waitUntil: 'networkidle' })
  assert.equal(await attr(p, 'data-tw-lite'), '')
  const s = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.card')); return { blur: c.backdropFilter, bg: c.backgroundColor } })
  assert.equal(s.blur, 'none')
  const { ctx: c2, p: p2 } = await page({}, () => localStorage.setItem('themewright.theme', 'glass'))
  await p2.goto(url, { waitUntil: 'networkidle' })
  assert.match(await p2.evaluate(() => getComputedStyle(document.querySelector('.card')).backdropFilter), /blur/)
  await ctx.close(); await c2.close()
})

await test('Liquid Metal: sculpture hidden in forced colors and at phone width', async () => {
  const { ctx, p } = await page({ forcedColors: 'active' }, () => localStorage.setItem('themewright.theme', 'liquid-metal'))
  await p.goto(url, { waitUntil: 'networkidle' })
  assert.equal(await p.evaluate(() => getComputedStyle(document.body, '::after').display), 'none')
  await ctx.close()
  const { ctx: c2, p: p2 } = await page({ viewport: { width: 390, height: 800 } }, () => localStorage.setItem('themewright.theme', 'liquid-metal'))
  await p2.goto(url, { waitUntil: 'networkidle' })
  assert.equal(await p2.evaluate(() => getComputedStyle(document.body, '::after').display), 'none')
  await c2.close()
})

// Neither theme moves a label by a transform (it can blur: bin/frames.mjs measures it). Neubrutalism's button stays and
// loses its shadow; Chonkpop's goes down into a shadow that stays where it is, as on sentry.io.
await test('Neubrutalism and Chonkpop: hover and press, in normal and reduced motion', async () => {
  const read = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return { x: r.x, y: r.y, shadow: parseFloat(s.boxShadow.match(/(-?[\d.]+)px/)?.[1] ?? 0), transform: s.transform, hover: el.matches(':hover') } }
  for (const [theme, half, full] of [['neubrutalism', 0, 0], ['chonkpop', 2, 4]]) for (const reducedMotion of ['no-preference', 'reduce']) {
    // An init script is serialised into the page: it cannot see `theme` here, so the name goes into its source.
    const { ctx, p } = await page({ reducedMotion }, { content: `localStorage.setItem('themewright.theme', '${theme}')` })
    await p.goto(url, { waitUntil: 'networkidle' })
    const b = await p.$('#open-drawer'), box = await b.boundingBox(), where = `${theme} (${reducedMotion})`
    const rest = await b.evaluate(read)
    assert.ok(rest.shadow > 0, `${where}: a shadow at rest`)
    // One pixel inside the top edge: the face moves out from under the pointer there, and hover must hold.
    await p.mouse.move(box.x + box.width / 2, box.y + 1)
    await p.waitForTimeout(400)
    const hovered = await b.evaluate(read)
    await p.mouse.down()
    await p.waitForTimeout(400)
    const pressed = await b.evaluate(read)
    await p.mouse.up()
    for (const [state, s, sink] of [['hovered', hovered, half], ['pressed', pressed, full]]) {
      assert.equal(s.transform, 'none', `${where}, ${state}: moved by a transform`)
      assert.ok(s.hover, `${where}, ${state}: the pointer lost the button`)
      assert.deepEqual([s.x - rest.x, s.y - rest.y], [sink, sink], `${where}, ${state}`)
      if (sink) assert.equal(s.shadow + sink, rest.shadow, `${where}, ${state}: the shadow must stay where it is`)
    }
    assert.equal(pressed.shadow, 0, `${where}: no shadow is left while pressed`)
    await ctx.close()
  }
})

await test('Chonkpop dark: a key rises 1px under the pointer, goes down 2px when pressed, and its lip stays put', async () => {
  const read = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return { x: r.x, y: r.y, lip: r.bottom + parseFloat(s.boxShadow.match(/(-?[\d.]+)px/g)[1]), transform: s.transform, hover: el.matches(':hover') } }
  for (const density of ['comfortable', 'compact']) {
    const { ctx, p } = await page({}, { content: `localStorage.setItem('themewright.theme', 'chonkpop'); localStorage.setItem('fixture.appearance', 'dark'); localStorage.setItem('fixture.density', '${density}')` })
    await p.goto(url, { waitUntil: 'networkidle' })
    const b = await p.$('#open-drawer'), box = await b.boundingBox()
    const rest = await b.evaluate(read)
    // The bottom pixel of the face: it rises away from the pointer there, and hover must hold.
    await p.mouse.move(box.x + box.width / 2, box.y + box.height - 0.5)
    await p.waitForTimeout(250)
    const hovered = await b.evaluate(read)
    await p.mouse.down()
    await p.waitForTimeout(250)
    const pressed = await b.evaluate(read)
    await p.mouse.up()
    for (const [state, s, sink] of [['hovered', hovered, -1], ['pressed', pressed, 2]]) {
      assert.deepEqual([s.x - rest.x, s.y - rest.y, s.lip - rest.lip, s.transform, s.hover], [0, sink, 0, 'none', true], `${density}, ${state}`)
    }
    await ctx.close()
  }
})

await test('Chonkpop: its fonts are loaded, not only named', async () => {
  for (const [appearance, fonts] of [['light', ['Bowlby One', 'Rubik']], ['dark', ['Roboto Mono', 'Rubik']]]) {
    const { ctx, p } = await page({}, { content: `localStorage.setItem('themewright.theme', 'chonkpop'); localStorage.setItem('fixture.appearance', '${appearance}')` })
    await p.goto(url, { waitUntil: 'networkidle' })
    const loaded = await p.evaluate(() => document.fonts.ready.then(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')).sort()))
    assert.deepEqual(loaded, fonts)
    await ctx.close()
  }
})

// The pressed toggle the review caught: Chonkpop laid its grey press wash under the white label of a toggle that was on (1.7:1).
await test('Chonkpop: a toggle that is on keeps 4.5:1 while hovered and held down, in light and dark', async () => {
  const read = (toggle) => toggle.evaluate((el) => {
    const parse = (c) => { const p = c.match(/rgba?\(([^)]+)\)/)[1].split(/[\s,/]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 } }
    const over = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 })
    const lum = (c) => [c.r, c.g, c.b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
    const s = getComputedStyle(el)
    const bg = over(parse(s.backgroundColor), parse(getComputedStyle(el.parentElement).backgroundColor))
    const fg = over(parse(s.color), bg)
    const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x)
    return { ratio: (hi + 0.05) / (lo + 0.05), transform: s.transform }
  })
  for (const appearance of ['light', 'dark']) {
    const { ctx, p } = await page({}, { content: `localStorage.setItem('themewright.theme', 'chonkpop'); if (${appearance === 'dark'}) localStorage.setItem('fixture.appearance', 'dark')` })
    await p.goto(url, { waitUntil: 'networkidle' })
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('dark')), appearance === 'dark')
    const toggle = await p.$('button.seg-item[aria-pressed="true"]')
    await toggle.scrollIntoViewIfNeeded()
    const box = await toggle.boundingBox()
    const rest = await read(toggle)
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await p.waitForTimeout(200)
    const hovered = await read(toggle)
    await p.mouse.down()
    await p.waitForTimeout(200)
    const pressed = await read(toggle)
    await p.evaluate(() => window.addEventListener('click', (e) => e.stopImmediatePropagation(), { capture: true, once: true }))
    await p.mouse.up()
    for (const [state, s] of [['at rest', rest], ['hovered', hovered], ['held down', pressed]]) {
      assert.ok(s.ratio >= 4.5, `${appearance}, ${state}: the label reads ${s.ratio.toFixed(2)}:1`)
      assert.equal(s.transform, 'none', `${appearance}, ${state}: the toggle moves`)
    }
    assert.equal(await p.textContent('button.seg-item[aria-pressed="true"]'), 'All')
    await ctx.close()
  }
})

await test('phone width: navigation is an off-canvas drawer and no horizontal scroll', async () => {
  const { ctx, p } = await page({ viewport: { width: 360, height: 780 } }, () => localStorage.setItem('themewright.theme', 'soft-ui'))
  await p.goto(url, { waitUntil: 'networkidle' })
  assert.equal(await p.isVisible('#menu-toggle'), true)
  await p.click('#menu-toggle')
  await p.waitForTimeout(250)
  assert.equal(await p.evaluate(() => document.querySelector('#sidebar').getBoundingClientRect().left), 0)
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  await ctx.close()
})

await browser.close()
let verifyOk = true
if (!process.argv.includes('--no-verify')) {
  const out = process.argv.find((a) => a.startsWith('--out='))?.slice(6) ?? join(ROOT, 'e2e', 'evidence')
  // Second pass: the app's compact density on desktop widths; rows must really be 26px in every theme.
  const passes = [
    ['--themes', `none,${ALL}`, '--out', out],
    ['--themes', `none,${ALL}`, '--out', join(out, 'compact'), '--widths', '1024,1366', '--storage', 'fixture.density=compact', '--tag', 'compact', '--max-row-h', '26'],
  ]
  for (const args of passes) {
    try {
      // async: the static server runs in this process and must keep answering
      const { stdout } = await promisify(execFile)(process.execPath, [join(ROOT, 'skills/themewright/bin/verify.mjs'), '--url', url, ...args], { cwd: ROOT, maxBuffer: 1 << 24 })
      console.log(stdout.trim())
    } catch (e) {
      verifyOk = false
      console.log(e.stdout)
    }
  }
}
server.close()
rmSync(project, { recursive: true })
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} functional checks passed; visual/a11y harness ${process.argv.includes('--no-verify') ? 'skipped' : verifyOk ? 'passed' : 'FAILED'}`)
process.exit(failed.length || !verifyOk ? 1 : 0)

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
const ALL = 'neubrutalism,glass,soft-ui,aurora,liquid-metal,chonkpop,excel'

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

await test('integrate installs all seven built-in themes and is idempotent', async () => {
  tw('integrate', '--project', project, '--themes', ALL, '--html', 'index.html', '--manifest', 'themes.json', '--initial', 'none')
  const once = readFileSync(join(project, 'index.html'), 'utf8')
  const again = tw('integrate', '--project', project, '--themes', ALL, '--html', 'index.html', '--manifest', 'themes.json', '--initial', 'none')
  assert.match(again, /no changes/)
  const twice = readFileSync(join(project, 'index.html'), 'utf8')
  assert.equal(twice, once)
  assert.equal((twice.match(/<!-- themewright:boot -->/g) ?? []).length, 1)
  assert.equal((twice.match(/data-themewright="glass"/g) ?? []).length, 1)
  assert.equal(JSON.parse(readFileSync(join(project, 'themes.json'), 'utf8')).themes.length, 7)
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
  assert.equal(JSON.parse(readFileSync(join(project, '.themewright/state.json'), 'utf8')).installed.length, 7)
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

await test('Neubrutalism: press moves the button into its shadow; reduced motion does not', async () => {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const { ctx, p } = await page({ reducedMotion }, () => localStorage.setItem('themewright.theme', 'neubrutalism'))
    await p.goto(url, { waitUntil: 'networkidle' })
    const b = await p.$('#open-drawer')
    const box = await b.boundingBox()
    await p.mouse.move(box.x + 10, box.y + 10)
    await p.mouse.down()
    await p.waitForTimeout(150)
    const t = await b.evaluate((el) => getComputedStyle(el).transform)
    await p.mouse.up()
    if (reducedMotion === 'reduce') assert.equal(t, 'none')
    else assert.match(t, /matrix\(1, 0, 0, 1, 3, 3\)/)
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

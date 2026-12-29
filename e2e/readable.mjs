#!/usr/bin/env node
// Every text of every demo, in all themes, light and dark, at rest and with its controls selected, hovered, pressed and
// focused, must be readable against the pixels that are really behind it.
// Usage: node e2e/readable.mjs [--themes halo,glass] [--only gallery,fixture,kiln,marketing,app,sheet]
import { createServer } from 'node:http'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, extname, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { readable, force } from '../skills/themewright/lib/readable.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const pw = createRequire(join(ROOT, 'noop.js'))('playwright')
const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1].split(',') : null)
const THEMES = opt('--themes') ?? ['none', ...readdirSync(join(ROOT, 'skills/themewright/themes'), { withFileTypes: true }).filter((d) => existsSync(join(ROOT, 'skills/themewright/themes', d.name, 'theme.css'))).map((d) => d.name)]
const only = opt('--only')
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' }
const server = createServer((rq, rs) => {
  const path = join(ROOT, decodeURIComponent(new URL(rq.url, 'http://x').pathname))
  if (!path.startsWith(ROOT) || !existsSync(path) || !extname(path)) { rs.writeHead(404).end(); return }
  rs.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path))
})
await new Promise((r) => server.listen(0, r))
const base = `http://localhost:${server.address().port}`
const browser = await pw.chromium.launch()
const PHONE = { width: 390, height: 844 }, DESK = { width: 1280, height: 900 }
const wait = (p, ms) => p.waitForTimeout(ms)

/** One visit: `steps(page, look)` brings the page into each state and calls look(name). */
const visits = []
const visit = (demo, theme, dark, viewport, path, storage, steps) => (!only || only.includes(demo)) && visits.push({ name: `${demo} ${theme} ${dark ? 'dark' : 'light'} ${viewport.width}`, dark, viewport, path, storage, steps })
/** The page as it stands, then with every control hovered, pressed and focused. */
async function states(p, look, name) {
  await look(name)
  for (const s of [['hover'], ['hover', 'active'], ['focus', 'focus-visible']]) {
    const undo = await force(p, s)
    await look(`${name}, ${s.at(-1)}`)
    await undo()
  }
}

for (const theme of THEMES) for (const dark of [false, true]) {
  const look = dark ? 'dark' : 'light'
  for (const viewport of [PHONE, DESK]) {
    visit('gallery', theme, dark, viewport, '/skills/motion/examples/index.html', { 'details.theme': theme, 'details.look': look }, async (p, see) => {
      await p.waitForFunction(() => document.querySelector('.is-gliding'))
      // Everything that can be shown at once: a second choice, errors, the counter, unsaved changes, an open fold, a tool that is on.
      await p.evaluate(() => {
        for (const d of document.querySelectorAll('details')) d.open = true
        document.querySelectorAll('#seg button')[1].click()
        for (const t of document.querySelectorAll('.tools button[aria-pressed]')) if (t.getAttribute('aria-pressed') === 'false') t.click()
        const type = (el, v) => { el.value = v; for (const e of ['input', 'change', 'blur']) el.dispatchEvent(new Event(e, { bubbles: true })) }
        for (const t of document.querySelectorAll('[data-d-limit]')) type(t, 'x '.repeat(200))
        for (const i of document.querySelectorAll('#settings input')) i.type === 'checkbox' ? i.click() : type(i, 'Changed')
        for (const f of document.querySelectorAll('[data-d-form]')) f.requestSubmit()
        document.activeElement?.blur()
      })
      await wait(p, 700)
      if (viewport === DESK) await states(p, see, 'page'); else await see('page')
      await p.evaluate(() => { const b = document.querySelector('#hold'); b.classList.add('is-holding'); b.style.setProperty('--d-hold-ms', '1ms') }); await wait(p, 100); await see('hold, full')
      await p.evaluate(() => document.querySelector('#hold').classList.remove('is-holding'))
      await p.click('#toast-undo'); await p.click('#toast-error'); await wait(p, 700); await see('toasts')
      await p.click('#open-palette'); await wait(p, 450); await see('palette', { fullPage: false })
      await p.keyboard.type('to'); await wait(p, 150); await see('palette, searching', { fullPage: false })
      await p.keyboard.press('Escape')
      await p.click('#open-sheet'); await wait(p, 700); await see('sheet', { fullPage: false })
      await p.keyboard.press('Escape'); await wait(p, 300)
      // The gliding hover of the menu, a tooltip, a slider's value.
      await p.hover('.links a:nth-of-type(2)'); await wait(p, 500); await see('menu, hovered', { fullPage: false })
      await p.hover('[data-d-tip]'); await wait(p, 900); await see('tooltip', { fullPage: false })
      await p.focus('#bou'); await p.keyboard.press('ArrowRight'); await wait(p, 400); await see('slider', { fullPage: false })
      // The keyboard kit in the same theme: chips on each kind of button and the cheat sheet.
      await p.addStyleTag({ url: `${base}/skills/keyboard-first/kit/keys.css` })
      await p.evaluate(async (src) => {
        const { createKeys } = await import(src)
        document.querySelectorAll('.btn').forEach((b) => (b.dataset.key = 'a'))
        window.keys = createKeys({ mac: false, actions: [{ id: 'a', label: 'New order', group: 'Page', combo: 'Alt+N', run() {} }, { id: 'b', label: 'Open the row', group: 'List', context: 'list', combo: 'O', run() {} }] })
      }, `${base}/skills/keyboard-first/kit/keys.js`)
      await see('key chips')
      await p.evaluate(() => { document.documentElement.setAttribute('data-keys-hint', '') }); await see('key hints')
      await p.evaluate(() => { keys.sheet() }); await wait(p, 400); await see('cheat sheet', { fullPage: false })
    })
    visit('fixture', theme, dark, viewport, '/fixture/index.html', { 'themewright.theme': theme === 'none' ? null : theme, 'fixture.appearance': look }, async (p, see) => {
      await p.waitForSelector('#invoice-rows tr')
      await p.evaluate(() => {
        for (const d of document.querySelectorAll('details')) d.open = true
        document.querySelector('#customer-form').requestSubmit()
        document.querySelectorAll('#invoice-rows input[type=checkbox]').forEach((c, i) => i < 2 && c.click())
        document.querySelector('#retry').click()
      })
      await wait(p, 600)
      if (viewport === DESK) await states(p, see, 'page'); else await see('page')
      await p.evaluate(() => document.querySelector('#open-dialog').click()); await wait(p, 650); await see('dialog', { fullPage: false })
      await p.keyboard.press('Escape'); await wait(p, 200)
      await p.evaluate(() => document.querySelector('#open-drawer').click()); await wait(p, 650); await see('drawer', { fullPage: false })
      await p.keyboard.press('Escape'); await wait(p, 200)
      if (viewport === PHONE) { await p.click('#menu-toggle'); await wait(p, 500); await see('navigation', { fullPage: false }); return }
      await p.evaluate(() => { document.querySelector('.row-action').click() }); await wait(p, 650)
      const undo = await force(p, ['hover'], '[role=menuitem]'); await see('row menu, hover', { fullPage: false }); await undo()
      await p.keyboard.press('Escape')
      await p.click('#density-toggle'); await wait(p, 200); await states(p, see, 'compact')
    })
  }
}
for (const dark of [false, true]) for (const viewport of [PHONE, DESK]) {
  visit('kiln', 'own', dark, viewport, '/skills/studio/examples/kiln/index.html', { 'kiln.look': dark ? 'dark' : 'light' }, async (p, see) => {
    await p.waitForSelector('.bar'); await states(p, see, 'page')
    await p.click('#new'); await p.click('#plan-form .btn-primary'); await wait(p, 700); await see('plan', { fullPage: false })
  })
  visit('sheet', 'own', dark, viewport, '/skills/sheet-view/examples/index.html', {}, async (p, see) => {
    await p.waitForFunction(() => !!customElements.get('sheet-view')); await wait(p, 500); await see('page')
  })
}
for (const viewport of [PHONE, DESK]) visit('marketing', 'chonkpop', false, viewport, '/skills/themewright/themes/chonkpop/marketing/starter.html', {}, async (p, see) => states(p, see, 'page'))
for (const dark of [false, true]) for (const viewport of [PHONE, DESK]) visit('app', 'chonkpop', dark, viewport, '/skills/themewright/themes/chonkpop/app/preview.html', { 'preview.look': dark ? 'dark' : 'light' }, async (p, see) => {
  await states(p, see, 'page')
  await p.click('#menu-button'); await see('menu')
  await p.keyboard.press('Escape')
  await p.click('#open-modal'); await wait(p, 400); await see('dialog', { fullPage: false })
})

const bad = new Map()
let looks = 0, texts = 0, broken = 0
const queue = [...visits]
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) {
    const v = queue.shift()
    const ctx = await browser.newContext({ viewport: v.viewport, colorScheme: v.dark ? 'dark' : 'light', reducedMotion: v.path.includes('/marketing/') ? 'reduce' : 'no-preference' })
    await ctx.addInitScript((s) => { for (const [k, x] of Object.entries(s)) x === null ? localStorage.removeItem(k) : localStorage.setItem(k, x) }, v.storage)
    const p = await ctx.newPage()
    p.setDefaultTimeout(10000)
    const see = async (state, options) => {
      const r = await readable(p, options)
      looks++; texts += r.checked
      for (const f of r.fails) {
        const key = `${v.name.replace(/ \d+$/, '')} | ${f.where} | "${f.text}"`
        const old = bad.get(key)
        if (!old || f.ratio < old.ratio) bad.set(key, { ...f, state: `${state} at ${v.viewport.width}px` })
      }
    }
    try { await p.goto(base + v.path, { waitUntil: 'load' }); await v.steps(p, see) } catch (e) { broken++; console.log(`✗ ${v.name}: ${e.message.split('\n')[0]}`) }
    await ctx.close()
  }
}))
await browser.close(); server.close()
for (const [key, f] of [...bad].sort((a, b) => a[1].ratio - b[1].ratio)) console.log(`${f.ratio}:1 (needs ${f.need})  ${key}  ${f.state}`)
console.log(`\n${texts} texts in ${looks} looks: ${bad.size} hard to read${broken ? `, ${broken} visits broke` : ''}`)
process.exitCode = bad.size || broken ? 1 : 0

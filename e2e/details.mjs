#!/usr/bin/env node
// Browser checks of the motion kit on its own gallery page: every interaction by pointer and keyboard, reduced motion, axe.
import { createServer } from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { join, extname, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const req = createRequire(join(ROOT, 'noop.js'))
const pw = req('playwright')
const axe = (() => { try { return readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8') } catch { return null } })()
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' }
const server = createServer((rq, rs) => {
  const path = join(ROOT, decodeURIComponent(new URL(rq.url, 'http://x').pathname))
  if (!path.startsWith(ROOT) || !existsSync(path)) { rs.writeHead(404).end(); return }
  rs.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path))
})
await new Promise((r) => server.listen(0, r))
const url = `http://localhost:${server.address().port}/skills/motion/examples/index.html`
const browser = await pw.chromium.launch()
const results = []
async function test(name, fn, { page = url, ready = () => document.querySelector('.is-gliding'), ...options } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'light', permissions: ['clipboard-read', 'clipboard-write'], ...options })
  const p = await ctx.newPage(), errors = []
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errors.push(e.message))
  try {
    await p.goto(page, { waitUntil: 'load' })
    await p.waitForFunction(ready)
    await fn(p)
    assert.deepEqual(errors, [])
    results.push(true); console.log(`✓ ${name}`)
  } catch (e) { results.push(false); console.log(`✗ ${name}\n  ${e.message}`) }
  await ctx.close()
}
const confirms = (p) => p.evaluate(() => { window.n = 0; document.querySelector('#hold').addEventListener('details:confirm', () => (window.n += 1)) })
const toasts = (p) => p.locator('.d-toast:not(.is-leaving)').count()

const checks = [
  ['run: keeps its width, ignores a second press, ends on its label', async (p) => {
    const b = p.locator('#run-ok'), w = (await b.boundingBox()).width
    await b.click()
    assert.equal(await b.getAttribute('data-d-state'), 'busy')
    assert.equal(await b.getAttribute('aria-busy'), 'true')
    assert.equal((await b.boundingBox()).width, w)
    await b.click({ force: true })
    await p.waitForSelector('#run-ok[data-d-state="done"]')
    assert.equal(await b.getAttribute('aria-busy'), null)
    await p.waitForSelector('#run-ok[data-d-state="idle"]')
    assert.equal(await b.textContent(), 'Save changes')
  }],
  ['run: a failure is announced and leaves a toast that stays', async (p) => {
    await p.click('#run-bad')
    await p.waitForSelector('.d-toast[data-kind="error"]')
    assert.equal(await p.locator('#run-bad').getAttribute('data-d-state'), 'failed')
  }],
  ['hold: early release does nothing, a full hold confirms once', async (p) => {
    await confirms(p)
    const b = p.locator('#hold'); await b.hover()
    await p.mouse.down(); await p.waitForTimeout(400); await p.mouse.up()
    assert.equal(await p.evaluate(() => window.n), 0)
    await p.mouse.down(); await p.waitForTimeout(1300); await p.mouse.up()
    assert.equal(await p.evaluate(() => window.n), 1)
  }],
  ['hold: works with Space, stops on Escape, and asks twice when a click arrives without a hold', async (p) => {
    await confirms(p)
    await p.focus('#hold')
    await p.keyboard.down(' '); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(1100); await p.keyboard.up(' ')
    assert.equal(await p.evaluate(() => window.n), 0)
    await p.keyboard.down(' '); await p.waitForTimeout(1300); await p.keyboard.up(' ')
    assert.equal(await p.evaluate(() => window.n), 1)
    await p.evaluate(() => document.querySelector('#hold').click())
    assert.equal(await p.evaluate(() => window.n), 1)
    await p.evaluate(() => document.querySelector('#hold').click())
    assert.equal(await p.evaluate(() => window.n), 2)
  }],
  ['copy: the text is on the clipboard and the icon switches back', async (p) => {
    await p.click('[data-d-copy-from]')
    await p.waitForSelector('[data-d-copy-from].is-on')
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), 'sk_test_4f9a27c1')
    await p.waitForSelector('[data-d-copy-from]:not(.is-on)')
  }],
  ['toast: undo runs, a swipe dismisses, a small drag does not', async (p) => {
    await p.click('#toast-undo')
    await p.click('.d-toast button')
    await p.getByText('Back in your inbox').first().waitFor()
    await p.click('.d-toast:not(.is-leaving) button')
    await p.waitForTimeout(250)
    await p.click('#toast-undo'); await p.waitForTimeout(650)
    const box = await p.locator('.d-toast:not(.is-leaving)').boundingBox(), y = box.y + 25
    await p.mouse.move(box.x + 40, y); await p.mouse.down(); await p.mouse.move(box.x + 70, y, { steps: 5 }); await p.waitForTimeout(150); await p.mouse.up()
    assert.equal(await toasts(p), 1)
    await p.mouse.move(box.x + 40, y); await p.mouse.down(); await p.mouse.move(box.x + 300, y, { steps: 6 }); await p.mouse.up()
    assert.equal(await toasts(p), 0)
  }],
  ['toast: time stands still under the pointer', async (p) => {
    await p.evaluate(async () => { const { toast } = await import('../kit/details.js'); toast({ title: 'Short', ms: 900 }) })
    await p.waitForTimeout(200); await p.mouse.move(1100, 860)
    await p.waitForTimeout(1300)
    assert.equal(await toasts(p), 1)
    await p.mouse.move(10, 10); await p.waitForTimeout(1100)
    assert.equal(await toasts(p), 0)
  }],
  ['glide: the pill sits exactly on the choice, by click and by arrow key', async (p) => {
    const off = () => p.evaluate(() => { const a = document.querySelector('#seg .d-glider').getBoundingClientRect(), b = document.querySelector('#seg [aria-checked="true"]').getBoundingClientRect(); return Math.max(Math.abs(a.x - b.x), Math.abs(a.width - b.width), Math.abs(a.y - b.y)) })
    assert.ok(await off() < 0.6)
    await p.click('#seg button:nth-of-type(3)'); await p.waitForTimeout(700)
    assert.ok(await off() < 0.6)
    await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(700)
    assert.equal(await p.textContent('#seg [aria-checked="true"]'), 'Week')
    assert.ok(await off() < 0.6)
  }],
  ['palette: opens by key, filters, moves by arrow, runs, gives focus back', async (p) => {
    await p.focus('#run-ok')
    await p.keyboard.press('Control+k')
    await p.keyboard.type('glass')
    const active = () => p.evaluate(() => document.getElementById(document.activeElement.getAttribute('aria-activedescendant'))?.textContent)
    assert.equal(await active(), 'Theme: Glass')
    await p.keyboard.press('Enter')
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-tw-theme')), 'glass')
    assert.equal(await p.evaluate(() => document.activeElement.id), 'run-ok')
    await p.keyboard.press('Control+k')
    assert.equal(await active(), 'Theme: Glass', 'the last command comes first')
    await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowDown')
    assert.equal(await active(), 'Theme: Glass', 'the list wraps')
    await p.keyboard.type('zzz')
    assert.equal(await p.isVisible('.d-none'), true)
    await p.keyboard.press('Escape')
    assert.equal(await p.evaluate(() => document.querySelector('.d-palette').open), false)
  }],
  ['sheet: a short drag springs back, a pull past the top resists, a flick closes, focus returns', async (p) => {
    const open = () => p.evaluate(() => document.querySelector('#sheet').open)
    const top = () => p.evaluate(() => document.querySelector('#sheet').getBoundingClientRect().top)
    await p.click('#open-sheet'); await p.waitForTimeout(700)
    const rest = await top(), x = 640, y = rest + 14
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 30, { steps: 6 })
    assert.ok(Math.abs(await top() - rest - 30) < 1.5, 'it follows the pointer one to one')
    await p.mouse.move(x, y - 120, { steps: 6 })
    const pulled = rest - await top(); assert.ok(pulled > 5 && pulled < 90, `resists: ${pulled}`)
    await p.waitForTimeout(120); await p.mouse.up(); await p.waitForTimeout(800)
    assert.ok(await open()); assert.ok(Math.abs(await top() - rest) < 1)
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 70, { steps: 3 }); await p.mouse.up()
    await p.waitForFunction(() => !document.querySelector('#sheet').open)
    assert.equal(await p.evaluate(() => document.activeElement.id), 'open-sheet')
    await p.click('#open-sheet'); await p.waitForTimeout(650)
    assert.ok(Math.abs(await top() - rest) < 1, 'it opens in place again')
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !document.querySelector('#sheet').open)
  }],
  ['tooltip: waits, then answers its neighbour at once; Escape hides it; it shows on keyboard focus', async (p) => {
    const text = () => p.evaluate(() => document.querySelector('.d-tip.is-on')?.textContent ?? null)
    await p.hover('.tools button:nth-child(1)'); await p.waitForTimeout(150)
    assert.equal(await text(), null)
    await p.waitForTimeout(450); assert.equal(await text(), 'BoldCtrl B')
    await p.hover('.tools button:nth-child(2)'); assert.equal(await text(), 'ItalicCtrl I')
    await p.keyboard.press('Escape'); assert.equal(await text(), null)
    await p.mouse.move(5, 5); await p.focus('#open-sheet'); await p.keyboard.press('Tab')
    assert.equal(await text(), 'BoldCtrl B')
  }],
  ['validation: silent while typing, speaks on leaving, clears when fixed, blocks a bad submit', async (p) => {
    const bad = () => p.getAttribute('#m-mail', 'aria-invalid')
    await p.focus('#m-mail'); await p.keyboard.type('sana@')
    assert.equal(await bad(), null)
    await p.keyboard.press('Tab'); assert.equal(await bad(), 'true')
    await p.getByText('That address is missing something').first().waitFor()
    await p.focus('#m-mail'); await p.keyboard.press('End'); await p.keyboard.type('north.studio')
    assert.equal(await bad(), null)
    await p.fill('#m-mail', ''); await p.click('#mini button')
    assert.equal(await p.evaluate(() => document.activeElement.id), 'm-mail')
    assert.equal(await toasts(p), 0)
    await p.fill('#m-mail', 'sana@north.studio'); await p.click('#mini button')
    assert.equal(await toasts(p), 1)
  }],
  ['one-time code: a pasted "123 456" lands clean and completes once', async (p) => {
    await p.evaluate(() => { window.codes = []; document.querySelector('#code').addEventListener('details:complete', (e) => window.codes.push(e.detail.code)); return navigator.clipboard.writeText('123 456') })
    await p.focus('#code input'); await p.keyboard.press('Control+v')
    assert.equal(await p.inputValue('#code input'), '123456')
    assert.deepEqual(await p.evaluate(() => window.codes), ['123456'])
  }],
  ['unsaved changes: counts, leaves when undone by hand, discards, saves', async (p) => {
    const bar = () => p.evaluate(() => { const b = document.querySelector('#settings .d-savebar'); return b.classList.contains('is-on') && b.querySelector('[role=status]').textContent })
    await p.fill('#s-name', 'South Studio'); assert.equal(await bar(), '1 unsaved change')
    await p.click('#settings .switch'); assert.equal(await bar(), '2 unsaved changes')
    await p.fill('#s-name', 'North Studio'); await p.click('#settings .switch'); assert.equal(await bar(), false)
    await p.fill('#s-name', 'East'); await p.getByRole('button', { name: 'Discard' }).click()
    assert.equal(await p.inputValue('#s-name'), 'North Studio'); assert.equal(await bar(), false)
    await p.fill('#s-name', 'West'); await p.locator('#settings').getByRole('button', { name: 'Save' }).click()
    await p.waitForFunction(() => !document.querySelector('#settings .d-savebar').classList.contains('is-on'))
    assert.equal(await p.inputValue('#s-name'), 'West')
  }],
  ['limit, slider, edges, fold: each shows what it should', async (p) => {
    await p.fill('#bio', 'x'.repeat(20)); assert.equal(await p.evaluate(() => document.querySelector('.d-left').classList.contains('is-near')), false)
    await p.fill('#bio', 'x'.repeat(85)); assert.equal(await p.textContent('.d-left'), '5 over the limit')
    await p.focus('#vol'); await p.keyboard.press('ArrowRight'); assert.equal(await p.getAttribute('#vol', 'aria-valuetext'), '41%')
    const edge = () => p.evaluate(() => document.querySelector('.chips').className)
    assert.match(await edge(), /has-after/); assert.doesNotMatch(await edge(), /has-before/)
    await p.evaluate(() => { document.querySelector('.chips').scrollLeft = 9999 }); await p.waitForTimeout(100)
    assert.match(await edge(), /has-before/); assert.doesNotMatch(await edge(), /has-after/)
    await p.click('.fold summary'); await p.waitForTimeout(700)
    assert.ok((await p.locator('.fold').boundingBox()).height > 80)
  }],
  ['count: shows the number to everyone, rolls only what changed', async (p) => {
    assert.equal(await p.textContent('#visitors > .d-hidden'), '1,284')
    await p.evaluate(async () => (await import('../kit/details.js')).count(document.querySelector('#visitors'), 11285))
    await p.waitForTimeout(700)
    assert.equal(await p.textContent('#visitors > .d-hidden'), '11,285')
    const seen = await p.evaluate(() => [...document.querySelectorAll('#visitors .d-digit')].map((d) => { const r = d.getBoundingClientRect(); return [...d.querySelectorAll('i')].find((i) => Math.abs(i.getBoundingClientRect().top - r.top) < 2)?.textContent }).join(''))
    assert.equal(seen, '11285')
  }],
  ['flow: rows travel, and a second press mid-flight does not jump', async (p) => {
    const y = () => p.evaluate(() => [...document.querySelectorAll('#people li')].find((l) => l.textContent.startsWith('Keiko')).getBoundingClientRect().top)
    const start = await y()
    await p.click('#sort'); await p.waitForTimeout(100)
    const [a, b] = await p.evaluate(() => { const k = [...document.querySelectorAll('#people li')].find((l) => l.textContent.startsWith('Keiko')); const a = k.getBoundingClientRect().top; document.querySelector('#sort').click(); return [a, k.getBoundingClientRect().top] })
    assert.ok(a !== start, 'it moves'); assert.ok(Math.abs(a - b) < 6, `jumped ${Math.abs(a - b)}px`)
  }],
  ['reveal: the appearance switches and is remembered', async (p) => {
    await p.click('#look'); await p.waitForTimeout(700)
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('dark')), true)
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('d-revealing')), false)
    await p.reload(); assert.equal(await p.evaluate(() => document.documentElement.classList.contains('dark')), true)
  }],
  ['reduced motion: everything still works, nothing travels', async (p) => {
    await p.click('#open-sheet'); await p.keyboard.press('Escape')
    assert.equal(await p.evaluate(() => document.querySelector('#sheet').open), false)
    await p.click('#sort')
    assert.equal(await p.evaluate(() => document.querySelector('#people').getAnimations({ subtree: true }).length), 0)
    await p.click('#look')
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('dark')), true)
    await p.click('#run-ok'); await p.waitForSelector('#run-ok[data-d-state="done"]')
  }, { reducedMotion: 'reduce' }],
  ['mount: a second call adds nothing twice, unmount takes everything off', async (p) => {
    const left = await p.evaluate(async () => {
      const { mount } = await import('../kit/details.js')
      const host = document.createElement('div')
      host.innerHTML = '<form data-d-dirty><input name="a"></form><div data-d-glide="selected"><button aria-pressed="true">A</button></div><span data-d-code="4"><input aria-label="c"></span>'
      document.body.append(host)
      const before = host.innerHTML
      const off = mount(host), once = host.querySelectorAll('.d-glider, .d-savebar, .d-boxes').length
      mount(host)
      const twice = host.querySelectorAll('.d-glider, .d-savebar, .d-boxes').length
      off()
      return { once, twice, after: host.querySelectorAll('.d-glider, .d-savebar, .d-boxes').length, before: before.length > 0 }
    })
    assert.deepEqual(left, { once: 3, twice: 3, after: 0, before: true })
  }],
  ...(axe ? ['light', 'dark'].map((colorScheme) => [`axe, ${colorScheme}: page, palette, toast and sheet`, async (p) => {
    await p.addScriptTag({ content: axe })
    const scan = async (where) => { const v = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`))); assert.deepEqual(v, [], where) }
    await scan('page')
    await p.keyboard.press('Control+k'); await p.waitForTimeout(450); await scan('palette'); await p.keyboard.press('Escape')
    await p.click('#toast-undo'); await p.click('#toast-error'); await p.waitForTimeout(700); await scan('toasts')
    await p.click('#open-sheet'); await p.waitForTimeout(700); await scan('sheet')
  }, { colorScheme }]) : []),
]
// The studio skill's example screen, which puts the foundation, a generated palette, the motion kit and the key kit together.
const kiln = { page: url.replace('motion/examples', 'studio/examples/kiln'), ready: () => document.querySelector('.bar') }
checks.push(
  ['kiln: keys move between firings, the slider reads out, and nothing is wider than a phone', async (p) => {
    await p.focus('.bar[aria-pressed=true]'); await p.keyboard.press('ArrowDown')
    assert.equal(await p.textContent('#firing-title'), 'Ines, test tiles')
    assert.equal(await p.evaluate(() => document.activeElement.dataset.id), '2')
    const before = await p.getAttribute('#scrub', 'aria-valuetext')
    await p.focus('#scrub'); await p.keyboard.press('ArrowRight')
    assert.notEqual(await p.getAttribute('#scrub', 'aria-valuetext'), before)
    await p.setViewportSize({ width: 360, height: 800 })
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 360)
  }, kiln],
  ['kiln: stopping takes a hold and can be undone; planning checks the form', async (p) => {
    await p.focus('#stop'); await p.keyboard.down('Enter'); await p.waitForSelector('.d-toast'); await p.keyboard.up('Enter')
    assert.equal(await p.locator('.bar').count(), 1)
    await p.click('.d-toast button:has-text("Undo")')
    assert.equal(await p.locator('.bar').count(), 2)
    await p.evaluate(() => document.activeElement.blur())
    await p.keyboard.press('Shift+n'); await p.waitForSelector('#plan[open]')
    await p.click('#plan-form .btn-primary')
    assert.equal(await p.locator('#plan[open]').count(), 1)
    await p.fill('#p-what', 'Raku evening'); await p.click('#plan-form .btn-primary')
    await p.waitForFunction(() => !document.querySelector('#plan').open)
    assert.equal(await p.textContent('#firing-title'), 'Raku evening')
  }, kiln],
  ...(axe ? ['light', 'dark'].map((colorScheme) => [`kiln: axe, ${colorScheme}`, async (p) => {
    await p.addScriptTag({ content: axe })
    assert.deepEqual(await p.evaluate(() => window.axe.run(document).then((r) => r.violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target)}`))), [])
  }, { ...kiln, colorScheme }]) : []),
)
// Each check has its own browser context, so they run a few at a time.
const queue = [...checks]
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await test(...queue.shift()) }))
if (!axe) console.log('axe-core not installed: accessibility scan skipped')
await browser.close()
server.close()
console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`)
process.exit(results.every(Boolean) ? 0 : 1)

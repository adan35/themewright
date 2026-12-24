#!/usr/bin/env node
// Browser checks of the keyboard-first kit: real key events, contexts, chips, the cheat sheet and changing a key.
import { createServer } from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const KIT = join(dirname(fileURLToPath(import.meta.url)), '../skills/keyboard-first/kit')
const req = createRequire(join(KIT, 'noop.js'))
const axe = (() => { try { return readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8') } catch { return null } })()
const page = `<!doctype html><html lang="en"><title>Keys</title><link rel="stylesheet" href="/keys.css"><main><h1>Orders</h1>
<button data-key="new">New order</button><label>Note <input id="note"></label>
<ul data-keys="list" id="rows" tabindex="0" aria-label="Orders"><li>1001</li></ul>
<button id="recorder">Record</button>
<dialog id="d" data-keys="pay" aria-label="Pay"><button data-key="pay">Pay</button></dialog></main>
<script type="module">
import { createKeys } from '/keys.js'
window.log = []
const say = (id) => () => { log.push(id) }
window.keys = createKeys({ mac: false, store: (o) => (window.stored = o), actions: [
  { id: 'new', label: 'New order', group: 'Page', combo: 'Alt+N', run: say('new') },
  { id: 'help', label: 'Show keys', group: 'Page', combo: '?', run: () => { keys.sheet() } },
  { id: 'open', label: 'Open the row', group: 'List', context: 'list', combo: 'O', run: say('open') },
  { id: 'pay', label: 'Pay', group: 'Payment', context: 'pay', combo: 'F9', run: say('pay') } ] })
</script></html>`
const server = createServer((rq, rs) => {
  const file = join(KIT, rq.url.slice(1))
  if (rq.url === '/') return rs.writeHead(200, { 'content-type': 'text/html' }).end(page)
  if (!file.startsWith(KIT) || !existsSync(file)) return rs.writeHead(404).end()
  rs.writeHead(200, { 'content-type': file.endsWith('.css') ? 'text/css' : 'text/javascript' }).end(readFileSync(file))
})
await new Promise((r) => server.listen(0, r))
const browser = await req('playwright').chromium.launch()
let failed = 0
async function test(name, fn) {
  const p = await browser.newPage()
  p.setDefaultTimeout(5000)
  try {
    await p.goto(`http://localhost:${server.address().port}/`)
    await p.waitForFunction(() => window.keys)
    await fn(p, () => p.evaluate(() => log.splice(0)))
    console.log(`✓ ${name}`)
  } catch (e) { failed++; console.log(`✗ ${name}\n  ${e.message}`) }
  await p.close()
}
await Promise.all([
  test('a key acts, its chip and aria-keyshortcuts show it', async (p, log) => {
    await p.keyboard.press('Alt+n')
    assert.deepEqual(await log(), ['new'])
    const b = p.locator('[data-key=new]')
    assert.equal(await b.getAttribute('data-key-chip'), 'Alt+N')
    assert.equal(await b.getAttribute('aria-keyshortcuts'), 'Alt+N')
  }),
  test('typing wins: letters and ? go into the text box, Alt+N still acts', async (p, log) => {
    await p.focus('#note')
    await p.keyboard.type('o?')
    await p.keyboard.press('Alt+n')
    assert.equal(await p.inputValue('#note'), 'o?')
    assert.deepEqual(await log(), ['new'])
    assert.equal(await p.locator('.keys-sheet').count(), 0)
  }),
  test('a list key acts only while the list has the focus, and not on repeat', async (p, log) => {
    await p.keyboard.press('o')
    assert.deepEqual(await log(), [])
    await p.focus('#rows')
    await p.keyboard.down('o'); await p.keyboard.down('o'); await p.keyboard.up('o')
    assert.deepEqual(await log(), ['open'])
  }),
  test('an open dialog keeps the page keys out and has its own', async (p, log) => {
    await p.evaluate(() => document.querySelector('#d').showModal())
    await p.keyboard.press('Alt+n'); await p.keyboard.press('F9')
    assert.deepEqual(await log(), ['pay'])
  }),
  test('holding Ctrl reveals the hints, letting go hides them', async (p) => {
    await p.keyboard.down('Control')
    await p.waitForSelector('html[data-keys-hint]')
    await p.keyboard.up('Control')
    assert.equal(await p.locator('html[data-keys-hint]').count(), 0)
  }),
  test('the cheat sheet opens on ?, filters, closes on Esc and returns the focus', async (p) => {
    await p.focus('#rows')
    await p.keyboard.press('?')
    await p.waitForSelector('.keys-sheet[open]')
    assert.equal(await p.locator('.keys-sheet dl > div').count(), 4)
    if (axe) { await p.evaluate(axe); assert.deepEqual((await p.evaluate(() => axe.run('.keys-sheet'))).violations.map((v) => v.id), []) }
    await p.keyboard.type('pay')
    assert.equal(await p.locator('.keys-sheet dl > div').count(), 1)
    await p.keyboard.press('Escape')
    // The first Esc may clear the search box, as browsers do.
    if (await p.locator('.keys-sheet').count()) await p.keyboard.press('Escape')
    await p.waitForSelector('.keys-sheet', { state: 'detached' })
    assert.equal(await p.evaluate(() => document.activeElement.id), 'rows')
  }),
  test('changing a key: a clash is refused, a free key is stored and the chip follows', async (p, log) => {
    assert.equal((await p.evaluate(() => keys.set('new', '?')))[0].kind, 'clash')
    assert.equal(await p.evaluate(() => window.stored), undefined)
    await p.focus('#recorder')
    const taken = p.evaluate(() => keys.record(document.querySelector('#recorder')).then((c) => keys.set('new', c)))
    await p.keyboard.press('Alt+a')
    assert.deepEqual(await taken, [])
    assert.deepEqual(await p.evaluate(() => stored), { new: 'Alt+A' })
    assert.equal(await p.locator('[data-key=new]').getAttribute('data-key-chip'), 'Alt+A')
    await p.keyboard.press('Alt+n'); await p.keyboard.press('Alt+a')
    assert.deepEqual(await log(), ['new'])
  }),
])
await browser.close(); server.close()
console.log(failed ? `\n${failed} check(s) failed` : '\nAll keyboard checks passed')
process.exitCode = failed ? 1 : 0

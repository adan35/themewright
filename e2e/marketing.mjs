// Checks the Chonkpop marketing kit's lively layer (lively.js) in a real browser.
// Run: npm run e2e:marketing
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const page = pathToFileURL(fileURLToPath(new URL('../skills/themewright/themes/chonkpop/marketing/starter.html', import.meta.url))).href
const out = fileURLToPath(new URL('./evidence/', import.meta.url))
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
let failed = 0
const test = async (name, fn) => {
  try { await fn(); console.log('✓', name) } catch (e) { failed++; console.log('✗', name, '\n   ', e.message.split('\n')[0]) }
}
const open = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts })
  const p = await ctx.newPage()
  const errors = []
  p.on('pageerror', e => errors.push(e.message))
  await p.goto(page)
  await p.waitForTimeout(300)
  return { ctx, p, errors }
}
const prop = (p, sel, name) => p.$eval(sel, (el, n) => el.style.getPropertyValue(n), name)

await test('loads with no script errors and no sideways scroll', async () => {
  const { ctx, p, errors } = await open()
  assert.deepEqual(errors, [])
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 1440)
  await p.screenshot({ path: out + 'marketing-1440.png' })
  await ctx.close()
})

await test('mouse move: eyes follow the cursor with lag', async () => {
  const { ctx, p } = await open()
  await p.mouse.move(1400, 880, { steps: 4 })
  await p.waitForTimeout(600)
  assert.ok(Number(await prop(p, '.pupil', '--cursor-x')) > 0.3)
  await ctx.close()
})

await test('hover: critter zaps, cards hide their peeker, nav pill slides', async () => {
  const { ctx, p } = await open()
  await p.hover('.critter .body')
  assert.equal(await p.$eval('.critter', el => el.classList.contains('is-zapped')), true)
  await p.mouse.move(5, 5)
  assert.equal(await p.$eval('.critter', el => el.classList.contains('is-zapped')), false)
  await p.hover('.card >> nth=0')
  assert.equal(await p.$eval('.card', el => el.classList.contains('is-hidden')), true)
  await p.hover('nav a >> nth=1')
  assert.equal(await p.$eval('nav', el => el.classList.contains('has-ind')), true)
  assert.notEqual(await prop(p, 'nav', '--ind-x'), '')
  await ctx.close()
})

await test('scroll: antennas lean then settle, header gets its rule', async () => {
  const { ctx, p } = await open()
  await p.mouse.wheel(0, 120)
  await p.waitForTimeout(120)
  assert.notEqual(Math.abs(parseFloat(await prop(p, '.critter', '--lean-1'))), 0)
  assert.equal(await p.$eval('header', el => el.hasAttribute('data-lined')), true)
  await p.waitForTimeout(2500)
  assert.equal(parseFloat(await prop(p, '.critter', '--lean-1')), 0)
  await ctx.close()
})

await test('drag: quote strip follows the mouse and glides', async () => {
  const { ctx, p } = await open()
  const strip = await p.$('[data-drag-scroll]')
  await strip.scrollIntoViewIfNeeded()
  const box = await strip.boundingBox()
  await p.mouse.move(box.x + 600, box.y + 60)
  await p.mouse.down()
  await p.mouse.move(box.x + 300, box.y + 60, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(400)
  assert.ok(await strip.evaluate(el => el.scrollLeft) > 250)
  await ctx.close()
})

await test('reduced motion: nothing follows, leans or zaps', async () => {
  const { ctx, p } = await open({ reducedMotion: 'reduce' })
  await p.mouse.move(1400, 880, { steps: 4 })
  await p.hover('.critter .body')
  await p.mouse.wheel(0, 120)
  await p.waitForTimeout(300)
  assert.equal(await prop(p, '.pupil', '--cursor-x'), '')
  assert.equal(await p.$eval('.critter', el => el.classList.contains('is-zapped')), false)
  assert.ok(['', '0.000deg'].includes(await prop(p, '.critter', '--lean-1')))
  await ctx.close()
})

await test('copy: a second click does not leave the button reading "Copied"', async () => {
  const { ctx, p } = await open()
  await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } }))
  await p.click('[data-copy]'); await p.click('[data-copy]')
  assert.equal(await p.textContent('[data-copy]'), 'Copied')
  await p.waitForTimeout(1900)
  assert.equal(await p.textContent('[data-copy]'), 'Copy')
  await ctx.close()
})

await browser.close()
console.log(failed ? `\n${failed} check(s) failed` : '\nAll lively checks passed')
process.exit(failed ? 1 : 0)

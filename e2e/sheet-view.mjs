// The sheet-view skill in a real browser, on the committed bundle. Most checks are MyDocs' own
// sheet tests, run inside a page whose CSS and shortcuts try to break the component.
// Run: npm run e2e:sheet [-- --browser=firefox|webkit] [--only=part of a check's name]
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
// PLAYWRIGHT_FROM=/path/to/project uses that project's Playwright and its browsers.
const req = createRequire(process.env.PLAYWRIGHT_FROM ? join(process.env.PLAYWRIGHT_FROM, 'x.js') : import.meta.url)
const pw = req('playwright')
const { expect } = req('playwright/test')

const SKILL = fileURLToPath(new URL('../skills/sheet-view/', import.meta.url))
const OUT = fileURLToPath(new URL('./evidence/sheet-view/', import.meta.url))
mkdirSync(OUT, { recursive: true })
const fixture = (name) => [...readFileSync(join(SKILL, 'component/test/fixtures', name))]
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7)
const browserName = process.argv.find((a) => a.startsWith('--browser='))?.slice(10) ?? 'chromium'

// Everything a page can do to a component without meaning to.
const HOSTILE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Hostile</title><style>
  html { font-size: 62.5%; }
  * { box-sizing: content-box !important; letter-spacing: 2px; }
  body { margin: 0; font: italic 700 30px serif; color: red; text-align: center; line-height: 3; text-transform: uppercase; }
  button, input, select { all: unset; border: 5px solid lime !important; padding: 20px !important; }
  div { color: red; } svg { width: 99px !important; }
  /* A transformed, clipping box: menus must still land where they belong. */
  .box { transform: translate(20px, 30px); overflow: hidden; width: 1100px; height: 640px; }
  sheet-view { height: 100%; }
</style></head><body><div class="box"><sheet-view></sheet-view></div>
<script type="module" src="/dist/sheet-view.js"></script>
<script>
  window.pageKeys = [];
  addEventListener('keydown', (e) => { if (e.target.tagName !== 'INPUT') pageKeys.push(e.key) });
</script></body></html>`

const types = { '.html': 'text/html', '.js': 'text/javascript' }
const server = createServer((rq, rs) => {
  const path = new URL(rq.url, 'http://x').pathname
  if (path === '/hostile') return rs.writeHead(200, { 'content-type': 'text/html' }).end(HOSTILE)
  const file = join(SKILL, path)
  if (!file.startsWith(SKILL) || !existsSync(file)) return rs.writeHead(404).end()
  rs.writeHead(200, { 'content-type': types[extname(file)] ?? 'text/plain' }).end(readFileSync(file))
})
await new Promise((r) => server.listen(0, r))
const base = `http://localhost:${server.address().port}`
const browser = await pw[browserName].launch()
const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
let failed = 0

async function test(name, fn, { ctx = {}, url = '/hostile', sales = true } = {}) {
  if (only && !name.includes(only)) return
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...ctx })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()))
  try {
    await page.goto(base + url)
    await page.waitForFunction(() => !!customElements.get('sheet-view'))
    if (sales) await open(page, 'sales.xlsx')
    await fn(page, errors)
    expect(errors).toEqual([])
    console.log('✓', name)
  } catch (e) {
    failed++
    console.log('✗', name, '\n   ', e.message.split('\n').slice(0, 12).join('\n    '), e.stack.match(/sheet-view\.mjs:\d+/g)?.[0])
    await page.screenshot({ path: join(OUT, `failed-${failed}.png`) }).catch(() => {})
  }
  await context.close()
}

/** Opens one of MyDocs' workbooks, with a save that keeps what it is given. */
async function open(page, name) {
  await page.evaluate(async (bytes) => {
    const el = document.querySelector('sheet-view')
    window.saved = []
    el.save = async (wb) => void saved.push(wb)
    await el.openXlsx(new Uint8Array(bytes))
  }, fixture(name))
  await expect(grid(page)).toBeVisible()
}
const grid = (p) => p.getByTestId('sheet-grid')
const cell = (p, a) => grid(p).locator(`[data-cell="${a}"]`)
const head = (p, l) => grid(p).getByRole('columnheader', { name: new RegExp(`^${l}\\b`) })
const rowHead = (p, n) => grid(p).getByRole('rowheader', { name: String(n), exact: true })
const tabs = (p) => p.getByTestId('sheet-tabs')
const tab = (p, name) => tabs(p).getByRole('tab', { name, exact: true })
const tabNames = (p) => tabs(p).getByRole('tab').allTextContents()
const address = (p) => p.getByLabel('Selected cell')
const header = async (p) => {
  const out = []
  for (const l of 'ABCDEFG') out.push((await cell(p, `${l}1`).textContent()) ?? '')
  return out
}
const bg = (p, a, rgb) => expect(cell(p, a)).toHaveCSS('background-color', rgb)
async function pick(p, button, color) {
  await p.getByRole('button', { name: button }).click()
  await p.getByTestId('color-palette').locator(`[data-swatch="palette"][data-color="${color}"]`).click()
  await expect(p.getByTestId('color-palette')).toBeHidden()
}

await test('the page cannot restyle it: measures and tokens match MyDocs', async (page) => {
  await expect(head(page, 'A')).toHaveCSS('height', '28px')
  await expect(cell(page, 'A2')).toHaveCSS('font-size', '13px')
  await expect(cell(page, 'A2')).toHaveCSS('font-style', 'normal')
  await expect(cell(page, 'A2')).toHaveCSS('letter-spacing', 'normal')
  await expect(cell(page, 'A2')).toHaveCSS('text-transform', 'none')
  await expect(cell(page, 'A2')).toHaveCSS('color', 'rgb(26, 26, 26)')
  await expect(cell(page, 'A1')).toHaveCSS('outline-color', 'rgb(86, 69, 212)')
  await expect(page.getByTestId('formula-bar')).toHaveCSS('height', '32px')
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCSS('width', '32px')
  await expect(page.getByTestId('sheet-ribbon')).toHaveCSS('border-bottom-style', 'solid')
})

await test('menus land at the pointer, unclipped by a transformed, overflow-hidden box', async (page) => {
  const at = await tab(page, 'Notes').boundingBox()
  await tab(page, 'Notes').click({ button: 'right' })
  await page.waitForTimeout(250)
  const menu = await page.getByRole('menu').boundingBox()
  expect(Math.abs(menu.x - (at.x + at.width / 2))).toBeLessThan(2)
  await page.getByRole('menuitem', { name: 'Tab color' }).click()
  await page.getByRole('menuitemradio', { name: 'orange' }).click()
  await expect(tab(page, 'Notes')).toHaveCSS('box-shadow', /rgb\(255, 153, 0\)/)
})

await test('typing, formulas, Enter, Tab, F2, Escape, Delete, undo; the page hears none of it', async (page) => {
  await cell(page, 'C2').click()
  await page.keyboard.type('10')
  await page.keyboard.press('Enter')
  await expect(cell(page, 'E2')).toHaveText('15')
  await expect(address(page)).toHaveText('C3')
  await page.keyboard.press('F2')
  await page.keyboard.type('9')
  await page.keyboard.press('Escape')
  await cell(page, 'H2').click()
  await page.keyboard.type('=SUM(C2,D2)')
  await page.keyboard.press('Tab')
  await expect(cell(page, 'H2')).toHaveText('11.5')
  await expect(address(page)).toHaveText('I2')
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByTestId('formula-bar')).toHaveValue('=SUM(C2,D2)')
  await page.keyboard.press('Delete')
  await expect(cell(page, 'H2')).toHaveText('')
  await page.keyboard.press(`${mod}+z`)
  await expect(cell(page, 'H2')).toHaveText('11.5')
  await page.keyboard.press(`${mod}+Shift+z`)
  await expect(cell(page, 'H2')).toHaveText('')
  // Modifiers on their own are not used by the sheet, so the page may hear those.
  const heard = await page.evaluate(() => pageKeys.filter((k) => !['Control', 'Meta', 'Shift'].includes(k)))
  expect(heard).toEqual([])
})

await test('the formula bar edits the active cell', async (page) => {
  await cell(page, 'B2').click()
  await page.getByTestId('formula-bar').fill('Pencil')
  await page.keyboard.press('Enter')
  await expect(cell(page, 'B2')).toHaveText('Pencil')
  await expect(grid(page)).toBeFocused()
})

await test('ranges: Shift+arrows, drag, Shift+Space, Ctrl+Space, Ctrl+A and the sum bar', async (page) => {
  await cell(page, 'C2').click()
  await page.keyboard.press('Shift+ArrowDown')
  await expect(page.getByTestId('sheet-stats')).toContainText('Count: 2')
  await expect(page.getByTestId('sheet-stats')).toContainText('Sum:')
  await expect(address(page)).toHaveText('C2:C3')
  await cell(page, 'A2').hover()
  await page.mouse.down()
  await cell(page, 'B4').hover()
  await page.mouse.up()
  await expect(address(page)).toHaveText('A2:B4')
  await cell(page, 'B3').click()
  await page.keyboard.press('Shift+Space')
  await expect(address(page)).toContainText('A3:')
  await page.keyboard.press('Control+Space')
  await expect(address(page)).toContainText('A1:A')
  await page.keyboard.press(`${mod}+a`)
  await expect(address(page)).toContainText('A1:G')
})

// Playwright's WebKit build returns an empty clipboard even on a bare page, so it can't check this.
if (browserName !== 'webkit') await test('copy and paste inside the sheet moves formula references', async (page) => {
  await cell(page, 'E2').click()
  await page.keyboard.press(`${mod}+c`)
  await cell(page, 'H3').click()
  await page.keyboard.press(`${mod}+v`)
  await expect(page.getByTestId('formula-bar')).toHaveValue('=F3*G3')
  await cell(page, 'B2').click()
  await page.keyboard.press(`${mod}+x`)
  await cell(page, 'B9').click()
  await page.keyboard.press(`${mod}+v`)
  await expect(cell(page, 'B9')).toHaveText('Pen')
  await expect(cell(page, 'B2')).toHaveText('')
})

// The permission names exist only in Chromium.
if (browserName === 'chromium') await test('the copied range keeps a moving edge until Escape or a change; a figure copies itself', async (page) => {
  const ants = grid(page).locator('.sheet-ants')
  await cell(page, 'C2').click()
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Control+c')
  await expect(ants).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(ants).toHaveCount(0)
  await page.keyboard.press('Control+c')
  await expect(ants).toHaveCount(2)
  await page.keyboard.press('Delete')
  await expect(ants).toHaveCount(0)
  await page.keyboard.press('Control+z')
  const sum = page.getByTestId('sheet-stats').getByRole('button', { name: /^Sum/ })
  const value = await sum.locator('span').textContent()
  await sum.click()
  await expect(sum).toContainText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(value)
}, { ctx: { permissions: ['clipboard-read', 'clipboard-write'] } })

await test('fill down, AutoSum, freeze', async (page) => {
  await cell(page, 'H2').click()
  await page.keyboard.type('=C2*2')
  await page.keyboard.press('Enter')
  await cell(page, 'H2').click()
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press(`${mod}+d`)
  await cell(page, 'H3').click()
  await expect(page.getByTestId('formula-bar')).toHaveValue('=C3*2')
  // Number formats travel with a fill: a date stays a date.
  const date = await cell(page, 'G2').textContent()
  await cell(page, 'G3').click()
  await page.keyboard.press(`${mod}+d`)
  await expect(cell(page, 'G3')).toHaveText(date)
  await cell(page, 'H4').click()
  await page.getByRole('button', { name: 'AutoSum' }).click()
  await expect(page.getByTestId('formula-bar')).toHaveValue('=SUM(H2:H3)')
  await page.getByRole('button', { name: 'Freeze header row' }).click()
  await page.getByRole('button', { name: 'Freeze first column' }).click()
  await cell(page, 'H4').click()
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  await expect(cell(page, 'A1')).toBeInViewport()
})

await test('move columns: drag with a drop line, keys, toolbar, header menu, undo', async (page) => {
  await head(page, 'C').click()
  const from = await head(page, 'C').boundingBox()
  const to = await head(page, 'A').boundingBox()
  await page.mouse.move(from.x + 30, from.y + 10)
  await page.mouse.down()
  await page.mouse.move(to.x + 20, to.y + 10, { steps: 8 })
  await expect(page.getByTestId('column-drop-indicator')).toBeVisible()
  await page.mouse.up()
  expect(await header(page)).toEqual(['Qty', 'SKU', 'Item', 'Price', 'Total', 'Shipped', 'Date'])
  await cell(page, 'E2').click()
  await expect(page.getByTestId('formula-bar')).toHaveValue('=A2*D2')
  await expect(cell(page, 'E2')).toHaveText('4.5')
  await page.keyboard.press(`${mod}+z`)
  expect(await header(page)).toEqual(['SKU', 'Item', 'Qty', 'Price', 'Total', 'Shipped', 'Date'])
  await head(page, 'B').click()
  await page.keyboard.press('Alt+Shift+ArrowRight')
  expect((await header(page)).slice(0, 3)).toEqual(['SKU', 'Qty', 'Item'])
  await page.getByRole('button', { name: 'Move column left' }).click()
  await head(page, 'B').click()
  await head(page, 'C').click({ modifiers: ['Shift'] })
  await head(page, 'C').click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Move columns to the end' }).click()
  expect(await header(page)).toEqual(['SKU', 'Price', 'Total', 'Shipped', 'Date', 'Item', 'Qty'])
})

await test('resize a column by dragging, double-click to fit', async (page) => {
  const width = () => head(page, 'B').evaluate((e) => e.offsetWidth)
  const before = await width()
  const edge = await head(page, 'B').getByRole('separator').boundingBox()
  await page.mouse.move(edge.x + 3, edge.y + 10)
  await page.mouse.down()
  await page.mouse.move(edge.x + 63, edge.y + 10, { steps: 4 })
  await page.mouse.up()
  await expect.poll(width).toBe(before + 60)
  await head(page, 'B').getByRole('separator').dblclick()
  await expect.poll(width).toBeLessThan(before + 60)
})

await test('filters: values, conditions, chips, search, Alt+Down, blocked inserts', async (page) => {
  await head(page, 'F').hover()
  await page.getByRole('button', { name: 'Filter column F' }).click()
  const panel = page.getByTestId('column-filter')
  await panel.getByRole('checkbox', { name: /FALSE/ }).uncheck()
  await panel.getByRole('checkbox', { name: /\(empty\)/ }).uncheck()
  await panel.getByRole('button', { name: 'Apply' }).click()
  await expect(cell(page, 'B2')).toHaveText('Pen')
  await expect(cell(page, 'B3')).toHaveText('Lamp')
  await expect(cell(page, 'B4')).toHaveCount(0)
  await expect(grid(page).locator('[data-row-header="3"]')).toHaveText('4')
  await expect(page.getByTestId('filter-bar')).toContainText('2 of 7 rows')
  await page.getByRole('button', { name: 'Filter column C' }).click()
  await page.getByLabel('Filter condition').selectOption({ label: 'Rows where the cell is greater than' })
  await page.getByLabel('Filter value').fill('1')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.getByTestId('filter-bar')).toContainText('1 of 7 rows')
  await cell(page, 'B2').click()
  await page.getByRole('button', { name: 'Insert row below' }).click()
  await expect(page.getByText(/Clear the filters first/).last()).toBeVisible()
  await page.getByRole('button', { name: /Remove filter on C/ }).click()
  // A filter stays with its column when the column moves.
  await head(page, 'F').click()
  await page.keyboard.press('Alt+Shift+ArrowLeft')
  await expect(page.getByTestId('filter-chip')).toContainText('E · Shipped')
  await page.getByRole('button', { name: 'Filter columns' }).click()
  await expect(page.getByTestId('filter-bar')).toBeHidden()
  await cell(page, 'B2').click()
  await page.keyboard.press('Alt+ArrowDown')
  await page.getByLabel('Search values').fill('la')
  await expect(page.getByTestId('filter-values').getByRole('checkbox')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  // Scrolling the grid closes it too.
  await cell(page, 'B2').click()
  await page.keyboard.press('Alt+ArrowDown')
  await expect(panel).toBeVisible()
  await grid(page).evaluate((e) => (e.scrollTop = 60))
  await expect(panel).toBeHidden()
})

await test('sheet tabs: add, rename, duplicate, reorder, delete, undo', async (page) => {
  expect(await tabNames(page)).toEqual(['Sales 2026', 'Notes'])
  await tabs(page).getByRole('button', { name: 'Add sheet' }).click()
  await expect(tab(page, 'Sheet3')).toHaveAttribute('aria-selected', 'true')
  await cell(page, 'A1').click()
  await page.keyboard.type('hello')
  await page.keyboard.press('Enter')
  await tab(page, 'Sheet3').dblclick()
  const rename = tabs(page).getByRole('textbox', { name: 'Sheet name' })
  await rename.fill('Budget')
  await rename.press('Enter')
  await tab(page, 'Budget').click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(tabs(page).getByRole('tab')).toHaveText(['Sales 2026', 'Budget', 'Copy of Budget', 'Notes'])
  await expect(cell(page, 'A1')).toHaveText('hello')
  await tab(page, 'Notes').focus()
  await page.keyboard.press('Alt+Shift+ArrowLeft')
  await tab(page, 'Copy of Budget').dragTo(tab(page, 'Sales 2026'))
  await expect(tabs(page).getByRole('tab')).toHaveText(['Copy of Budget', 'Sales 2026', 'Budget', 'Notes'])
  await tab(page, 'Copy of Budget').click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  const ask = page.getByRole('dialog', { name: /Delete “Copy of Budget”/ })
  await expect(ask.getByRole('button', { name: 'Cancel' })).toBeFocused()
  // Focus stays inside the dialog.
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab')
  expect(await ask.evaluate((d) => d.contains(d.getRootNode().activeElement))).toBe(true)
  await ask.getByRole('button', { name: 'Delete sheet' }).click()
  await expect(tabs(page).getByRole('tab')).toHaveText(['Sales 2026', 'Budget', 'Notes'])
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(tabs(page).getByRole('tab')).toHaveText(['Copy of Budget', 'Sales 2026', 'Budget', 'Notes'])
})

await test('row menu: select, extend, insert many', async (page) => {
  await rowHead(page, 2).click()
  await rowHead(page, 4).click({ modifiers: ['Shift'] })
  await rowHead(page, 3).click({ button: 'right' })
  await expect(page.getByRole('menuitem', { name: 'Delete rows 2–4' })).toBeVisible()
  await page.getByRole('menuitem', { name: 'Insert rows above…' }).click()
  await page.getByRole('dialog').getByRole('textbox').fill('3')
  await page.keyboard.press('Enter')
  await expect(cell(page, 'B5')).toHaveText('Pen')
})

await test('colors: cells, rows, columns, recent, keyboard, custom, and in the .xlsx', async (page) => {
  await cell(page, 'B2').click()
  await page.keyboard.press('Shift+ArrowDown')
  await pick(page, 'Fill color', '#ffff00')
  await bg(page, 'B3', 'rgb(255, 255, 0)')
  await expect(cell(page, 'B2')).toHaveCSS('color', 'rgb(31, 31, 31)')
  await rowHead(page, 4).click()
  await pick(page, 'Fill color', '#cfe2f3')
  await bg(page, 'F4', 'rgb(207, 226, 243)')
  await head(page, 'C').click()
  await pick(page, 'Fill color', '#d9ead3')
  await bg(page, 'C4', 'rgb(217, 234, 211)')
  const fill = page.getByRole('button', { name: 'Fill color' })
  await cell(page, 'A2').click()
  await fill.focus()
  await page.keyboard.press('Enter')
  const palette = page.getByTestId('color-palette')
  await expect(page.getByRole('group', { name: 'Recent colors' }).locator('[data-color="#d9ead3"]')).toBeVisible()
  await expect(palette.locator('[data-swatch="palette"]').first()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(fill).toBeFocused()
  await bg(page, 'A2', 'rgb(255, 0, 0)')
  await fill.click()
  await palette.getByLabel('Custom color, hex').fill('nope')
  await palette.getByRole('button', { name: 'Apply' }).click()
  await expect(palette.getByRole('alert')).toBeVisible()
  await palette.getByLabel('Custom color, hex').fill('#123456')
  await palette.getByRole('button', { name: 'Apply' }).click()
  await expect(cell(page, 'A2')).toHaveCSS('color', 'rgb(255, 255, 255)')
  const back = await page.evaluate(async () => {
    const el = document.querySelector('sheet-view')
    await el.openXlsx(el.toXlsx())
    return el.workbook.sheets[0].format.cells['1,0'].bg
  })
  expect(back).toBe('#123456')
})

await test('saving: debounced, in order, retried after a failure, flushed on removal', async (page, errors) => {
  const status = page.getByTestId('sheet-save-status')
  await expect(status).toHaveText('Saved')
  await page.evaluate(() => {
    const el = document.querySelector('sheet-view')
    window.log = []
    window.fail = true
    el.save = async (wb) => {
      const v = wb.sheets[0].rows[1][1].v
      await new Promise((r) => setTimeout(r, v === 'one' ? 400 : 10))
      if (window.fail) throw new Error('offline')
      log.push(v)
    }
  })
  const type = async (t) => {
    await cell(page, 'B2').click()
    await page.keyboard.type(t)
    await page.keyboard.press('Enter')
  }
  await type('zero')
  await expect(status).toHaveText('Not saved')
  expect(await page.evaluate(() => document.querySelector('sheet-view').flush())).toBe(false)
  await page.evaluate(() => void (window.fail = false))
  await page.getByRole('button', { name: 'Retry' }).last().click()
  await expect(status).toHaveText('Saved')
  // A slow save, then a fast one: the newer must land last.
  await type('one')
  await page.waitForTimeout(800)
  await type('two')
  expect(await page.evaluate(() => document.querySelector('sheet-view').flush())).toBe(true)
  // Removing the element stores what was waiting.
  await type('three')
  await page.evaluate(() => document.querySelector('sheet-view').remove())
  await page.waitForTimeout(150)
  expect(await page.evaluate(() => log)).toEqual(['zero', 'one', 'two', 'three'])
  errors.splice(0) // the failed saves were logged on purpose
})

await test('flush and Ctrl+S keep text still being typed; a failed save survives removal', async (page, errors) => {
  await cell(page, 'B2').click()
  await page.keyboard.type('typed')
  expect(await page.evaluate(() => document.querySelector('sheet-view').flush())).toBe(true)
  await cell(page, 'B3').click()
  await page.keyboard.type('again')
  await page.keyboard.press(`${mod}+s`)
  await expect(cell(page, 'B3')).toHaveText('again')
  await expect(page.getByTestId('sheet-save-status')).toHaveText('Saved')
  expect(await page.evaluate(() => saved.map((w) => [w.sheets[0].rows[1][1].v, w.sheets[0].rows[2][1].v]))).toEqual([['typed', 'Cup'], ['typed', 'again']])
  // Off the page while storing fails, then back.
  await page.evaluate(() => {
    const el = document.querySelector('sheet-view')
    window.log = []
    el.save = async (wb) => {
      if (window.fail) throw new Error('offline')
      log.push(wb.sheets[0].rows[1][1].v)
    }
    window.fail = true
  })
  await cell(page, 'B2').click()
  await page.keyboard.type('kept')
  await page.keyboard.press('Enter')
  await page.evaluate(() => { window.el = document.querySelector('sheet-view'); el.remove() })
  await page.waitForTimeout(100)
  await page.evaluate(() => document.querySelector('.box').append(el))
  await expect(page.getByTestId('sheet-save-status')).toHaveText('Not saved')
  expect(await page.evaluate(() => el.flush())).toBe(false)
  await page.evaluate(() => void (window.fail = false))
  expect(await page.evaluate(() => el.flush())).toBe(true)
  expect(await page.evaluate(() => log)).toEqual(['kept'])
  errors.splice(0) // the failed saves were logged on purpose
})

await test('changes made in one file are never saved into the next one', async (page) => {
  await page.evaluate(() => {
    const el = document.querySelector('sheet-view')
    window.log = []
    window.file = (id) => {
      el.save = (wb) => void log.push([id, wb.sheets[0].rows[0][0].v])
      el.workbook = { sheets: [{ name: id, rows: [[id]] }] }
    }
    file('a')
  })
  await cell(page, 'A1').click()
  await page.keyboard.type('a2')
  await page.keyboard.press('Enter')
  await page.evaluate(() => file('b'))
  await page.waitForTimeout(900)
  expect(await page.evaluate(() => log)).toEqual([['a', 'a2']])
})

await test('API: bare values, proxies, controlled binding, moving the element, events, bad input', async (page) => {
  const r = await page.evaluate(async () => {
    const el = document.querySelector('sheet-view')
    const deep = (o) => new Proxy(o, { get: (t, k) => (t[k] && typeof t[k] === 'object' ? deep(t[k]) : t[k]) })
    el.workbook = deep({ sheets: [{ name: 'S', rows: [['=1+1', 5, true, null], null, [{ f: 'B1*2' }]] }] })
    const out = { text: el.workbook.sheets[0].rows[0][0], calc: el.workbook.sheets[0].rows[2][0].v }
    try { el.workbook = { sheets: [] } } catch (e) { out.error = e.name }
    try { await el.openXlsx(new Uint8Array([1, 2, 3])) } catch { out.bad = true }
    out.kept = el.workbook.sheets[0].name
    for (const v of [new Date(), 10n]) try { el.workbook = { sheets: [{ name: 'D', rows: [[v]] }] } } catch (e) { (out.refused ??= []).push(e.name) }
    out.csv = el.toCsv()
    window.changes = 0
    el.addEventListener('sheet-change', (e) => { changes++; el.workbook = e.detail.workbook })
    return out
  })
  expect(r).toEqual({ text: { v: '=1+1' }, calc: 10, error: 'TypeError', kept: 'S', bad: true, refused: ['TypeError', 'TypeError'], csv: '=1+1,5,TRUE\r\n,,\r\n10,,\r\n' })
  await cell(page, 'B1').click()
  await page.keyboard.type('6')
  await page.keyboard.press('Enter')
  await expect(address(page)).toHaveText('B2')
  // Frameworks move nodes around: undo and selection survive.
  await page.evaluate(() => {
    const wrap = document.createElement('section')
    wrap.style.height = '100%'
    document.querySelector('.box').append(wrap)
    wrap.append(document.querySelector('sheet-view'))
  })
  await expect(address(page)).toHaveText('B2')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(cell(page, 'B1')).toHaveText('5')
  expect(await page.evaluate(() => changes)).toBe(2)
  await page.evaluate(() => document.querySelector('sheet-view').openCsv('id,n\n007,1.50\n'))
  await expect(cell(page, 'A2')).toHaveText('007')
  await expect(cell(page, 'B2')).toHaveText('1.50')
})

await test('read only: no editing, still filters; hidden parts are gone', async (page) => {
  await page.evaluate(() => {
    const el = document.querySelector('sheet-view')
    el.readOnly = true
    el.setAttribute('hide', 'tabs formula-bar')
  })
  await cell(page, 'B2').click()
  await page.keyboard.type('x')
  await page.keyboard.press('Delete')
  await page.keyboard.press(`${mod}+z`)
  await page.keyboard.press(`${mod}+d`)
  await expect(cell(page, 'B2')).toHaveText('Pen')
  await expect(page.getByTestId('sheet-save-status')).toHaveText('Read only')
  await expect(tabs(page)).toHaveCount(0)
  await expect(page.getByTestId('formula-bar')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Filter columns' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Delete row' })).toHaveCount(0)
})

await test('a file with features that would be lost opens view-only until the user says otherwise', async (page) => {
  await open(page, 'conditional.xlsx')
  await expect(page.getByText(/Viewing only\. Saving changes would drop/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Delete row' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Edit anyway' }).click()
  await expect(page.getByRole('button', { name: 'Delete row' })).toBeVisible()
})

await test('Esc, then Tab leaves the grid', async (page) => {
  await cell(page, 'B2').click()
  await page.keyboard.press('Tab')
  await expect(address(page)).toHaveText('C2')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Tab')
  await expect(address(page)).toHaveText('C2')
  await expect(grid(page)).not.toBeFocused()
})

await test('two sheets on one page keep their menus and edits apart', async (page) => {
  await page.evaluate(() => {
    const two = document.createElement('sheet-view')
    two.id = 'two'
    two.workbook = { sheets: [{ name: 'Other', rows: [['x']] }] }
    document.querySelector('.box').style.height = '300px'
    document.body.append(two)
    two.style.height = '300px'
  })
  const two = page.locator('#two')
  await two.getByRole('tab', { name: 'Other' }).click({ button: 'right' })
  await expect(page.getByRole('menu')).toHaveCount(1)
  await expect(two.getByRole('menu')).toBeVisible()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(two.getByRole('tab')).toHaveCount(2)
  await expect(page.locator('.box').getByRole('tab')).toHaveText(['Sales 2026', 'Notes'])
})

await test('100,000 rows: opens and scrolls without drawing them all', async (page) => {
  const ms = await page.evaluate(async () => {
    const rows = Array.from({ length: 100_000 }, (_, i) => [i, `Item ${i}`, i * 2, 'x'])
    const t = performance.now()
    document.querySelector('sheet-view').workbook = { sheets: [{ name: 'Big', rows }] }
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r)))
    return performance.now() - t
  })
  await grid(page).evaluate((e) => (e.scrollTop = e.scrollHeight / 2))
  await expect(grid(page).getByText(/^Item (49|50)\d{3}$/).first()).toBeVisible()
  expect(await grid(page).getByRole('row').count()).toBeLessThan(80)
  await grid(page).getByText(/^Item (49|50)\d{3}$/).nth(12).click()
  const edit = await page.evaluate(() => new Promise((done) => {
    const el = document.querySelector('sheet-view')
    const t = performance.now()
    el.addEventListener('sheet-change', () => requestAnimationFrame(() => setTimeout(() => done(performance.now() - t))), { once: true })
    el.shadowRoot.querySelector('[role=grid]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }))
  }))
  console.log(`    100,000 rows: shown in ${Math.round(ms)} ms, one edit ${Math.round(edit)} ms`)
  expect(ms).toBeLessThan(4000)
})

for (const theme of ['light', 'dark'])
  await test(`axe: no violations in ${theme}, with a menu, a filter and the palette open`, async (page) => {
    await page.evaluate((t) => document.querySelector('sheet-view').setAttribute('theme', t), theme)
    await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') })
    const check = async (what) => {
      await page.waitForTimeout(250)
      const v = await page.evaluate(async () =>
        (await axe.run('sheet-view', { resultTypes: ['violations'] })).violations.map(
          (v) => `${v.id}: ${v.nodes.length}× ${v.nodes[0].html.slice(0, 160)} ${v.nodes[0].any[0]?.message ?? ''}`,
        ),
      )
      expect(v, what).toEqual([])
    }
    await check('grid')
    await tab(page, 'Notes').click({ button: 'right' })
    await check('tab menu')
    await page.keyboard.press('Escape')
    await cell(page, 'B2').click()
    await page.keyboard.press('Alt+ArrowDown')
    await check('filter')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Fill color' }).click()
    await check('palette')
  })

await test(
  'phone: menus are bottom sheets and the palette fits',
  async (page) => {
    await tabs(page).getByRole('button', { name: 'Sheet options' }).tap()
    await page.waitForTimeout(300)
    const menu = await page.getByRole('menu').boundingBox()
    expect(Math.round(menu.y + menu.height)).toBe(780)
    await page.getByRole('menuitem', { name: 'Duplicate' }).tap()
    await expect(tab(page, 'Copy of Sales 2026')).toBeVisible()
    await cell(page, 'B2').tap()
    await page.getByRole('button', { name: 'Fill color' }).tap()
    const box = await page.getByTestId('color-palette').boundingBox()
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(393)
    await page.waitForTimeout(350)
    await page.screenshot({ path: join(OUT, 'phone-palette.png') })
  },
  {
    url: '/examples/index.html',
    ctx: { viewport: { width: 393, height: 780 }, hasTouch: true, deviceScaleFactor: 2, ...(browserName !== 'firefox' && { isMobile: true }) },
  },
)

if (browserName === 'chromium')
  for (const theme of ['light', 'dark'])
    await test(
      `demo page, ${theme}: screenshots`,
      async (page) => {
        const shot = async (name) => {
          await page.waitForTimeout(350)
          await page.screenshot({ path: join(OUT, `${theme}-${name}.png`) })
        }
        if (theme === 'dark') await page.getByRole('button', { name: 'Dark' }).click()
        await cell(page, 'D3').click()
        await cell(page, 'F5').click({ modifiers: ['Shift'] })
        await shot('selection')
        await page.getByRole('button', { name: 'Filter columns' }).click()
        await page.getByRole('button', { name: 'Filter column C' }).click()
        await shot('filter')
        await page.keyboard.press('Escape')
        await page.getByRole('button', { name: 'Fill color' }).click()
        await shot('palette')
        await page.keyboard.press('Escape')
        await tab(page, 'Sales').click({ button: 'right' })
        await page.getByRole('menuitem', { name: 'Tab color' }).click()
        await shot('tab-menu')
      },
      { url: '/examples/index.html', sales: false, ctx: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 } },
    )

await browser.close()
server.close()
console.log(failed ? `\n${failed} check(s) failed` : `\nAll sheet-view checks passed (${browserName})`)
process.exit(failed ? 1 : 0)

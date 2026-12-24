// Can the text on the screen be read? Judged by pixels, not by the DOM tree: a background can come from a sibling, a
// pseudo-element or a layer with a negative z-index (a gliding highlight), and walking up the parents never sees those.
// Each page is photographed twice, with and without its text. Where the two differ there is a letter, and the second
// picture shows what is behind it. The text colour comes from the styles, so soft glyph edges do not count against it.

/** Runs in the page: everything that draws text, with its colour, box and the contrast it needs. */
function collect() {
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgba = (c) => { probe.clearRect(0, 0, 1, 1); probe.fillStyle = c; probe.fillRect(0, 0, 1, 1); const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255] }
  const name = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : '')
  /** What a scrolling or clipping parent leaves of a box. */
  const clip = (el, r) => {
    let [left, top, right, bottom] = [r.left, r.top, r.left + r.width, r.top + r.height]
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (getComputedStyle(n).overflow === 'visible') continue
      const c = n.getBoundingClientRect()
      left = Math.max(left, c.left); top = Math.max(top, c.top); right = Math.min(right, c.right); bottom = Math.min(bottom, c.bottom)
    }
    return { left, top, right, bottom }
  }
  /** Under a toast, a drawer or a sticky bar: scrolling or closing brings it back. */
  const covered = (el, r) => [0.1, 0.5, 0.9].some((f) => {
    const hit = document.elementFromPoint(r.left + (r.right - r.left) * f, (r.top + r.bottom) / 2)
    return hit && !hit.contains(el) && !el.contains(hit)
  })
  const solid = document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '*, *::before, *::after { pointer-events: auto !important; }' }))
  const out = []
  const add = (el, s, rects, text, kind) => {
    if (s.visibility !== 'visible' || s.display === 'none' || el.closest('[disabled], [aria-disabled="true"], [inert]')) return
    if (/text/.test(`${s.backgroundClip} ${s.webkitBackgroundClip}`)) return // the letters are the background
    let opacity = kind === 'pseudo' ? Number(s.opacity) : 1
    for (let n = el; n; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity)
    if (opacity < 0.1) return // on its way in or out, or waiting for its turn
    const colour = rgba(kind === 'svg' ? s.fill : s.webkitTextFillColor || s.color)
    colour[3] *= opacity
    const size = parseFloat(s.fontSize)
    const boxes = [...rects].map((r) => clip(el, r)).filter((r) => r.right - r.left > 1 && r.bottom - r.top > 1 && !covered(el, r)).map((r) => [r.left + scrollX, r.top + scrollY, r.right - r.left, r.bottom - r.top])
    if (boxes.length) out.push({ text: text.trim().replace(/\s+/g, ' ').slice(0, 40), where: name(el), kind, colour, boxes, need: size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5 })
  }
  window.__readable = []
  // Under an open modal dialog the rest of the page is dimmed on purpose and cannot be used.
  const modal = [...document.querySelectorAll('dialog:modal')].pop()
  for (const el of (modal ?? document.body).querySelectorAll('*')) {
    if (el.closest('option, script, style, noscript')) continue
    const s = getComputedStyle(el), svg = el.closest('svg')
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      add(el, s, range.getClientRects(), n.textContent, svg ? 'svg' : 'text')
    }
    if (el.matches('input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=hidden]), textarea, select')) {
      const text = el.matches('select') ? el.selectedOptions[0]?.textContent ?? '' : el.value
      if (text) add(el, s, [el.getBoundingClientRect()], text, 'field')
      else if (el.placeholder) add(el, getComputedStyle(el, '::placeholder'), [el.getBoundingClientRect()], el.placeholder, 'field')
    }
    if (!svg) for (const p of ['::before', '::after']) {
      const ps = getComputedStyle(el, p), text = ps.content.match(/^"([^"]*[\p{L}\p{N}\p{P}][^"]*)"/u)?.[1]
      if (text) { const r = el.getBoundingClientRect(), out = ps.position === 'static' ? 0 : 24; add(el, ps, [{ left: r.left - out, top: r.top - out, width: r.width + 2 * out, height: r.height + 2 * out }], text, 'pseudo') }
    }
    while (window.__readable.length < out.length) window.__readable.push(el)
  }
  solid.remove()
  return out
}

/** Runs in an empty page: compares the pictures below each text. */
async function compare({ shot, without, withoutPseudo, items }) {
  const read = async (b64) => {
    const map = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
    const c = new OffscreenCanvas(map.width, map.height).getContext('2d', { willReadFrequently: true })
    c.drawImage(map, 0, 0)
    return c.getImageData(0, 0, map.width, map.height)
  }
  const [a, b, p] = await Promise.all([shot, without, withoutPseudo].map(read))
  const lum = ([r, g, bl]) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl) }
  return items.map(({ boxes, colour, kind }) => {
    const back = kind === 'pseudo' ? p : b, ratios = []
    for (const [x, y, w, h] of boxes) for (let j = Math.max(0, Math.floor(y)); j < Math.min(a.height, y + h); j++) for (let i = Math.max(0, Math.floor(x)); i < Math.min(a.width, x + w); i++) {
      const k = (j * a.width + i) * 4
      if (a.data[k] === back.data[k] && a.data[k + 1] === back.data[k + 1] && a.data[k + 2] === back.data[k + 2]) continue
      const bg = [back.data[k], back.data[k + 1], back.data[k + 2]]
      // A letter of this text lies between its colour and the background; anything else belongs to a neighbour.
      const way = bg.map((v, c) => (colour[c] - v) * colour[3]), seen = bg.map((v, c) => a.data[k + c] - v)
      const t = way.reduce((n, v, c) => n + v * seen[c], 0) / (way.reduce((n, v) => n + v * v, 0) || 1)
      // Under a third of the ink is a soft edge, or the noise of a blurred or translucent layer drawn twice.
      if (t < 0.3 || seen.some((v, c) => Math.abs(v - way[c] * Math.min(t, 1)) > 16)) continue
      const [m, n] = [lum(bg.map((v, c) => colour[c] * colour[3] + v * (1 - colour[3]))), lum(bg)].sort((u, v) => v - u)
      ratios.push((m + 0.05) / (n + 0.05))
    }
    // The tenth worst percent: one stray pixel of a border must not decide.
    return ratios.length < 4 ? null : ratios.sort((u, v) => u - v)[Math.floor(ratios.length / 10)]
  })
}

/** Runs in the page: text that left no trace in the picture. Is it covered or clipped, or is it there and invisible? */
function present({ indexes, fullPage }) {
  const [x, y] = [scrollX, scrollY]
  const found = indexes.filter((i) => {
    const el = window.__readable[i]
    // The window only: scrollIntoView() would also move what a clipping parent hides on purpose.
    if (fullPage) scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight / 2, behavior: 'instant' })
    const range = document.createRange()
    range.selectNodeContents(el)
    const r = el.matches('input, textarea, select') ? el.getBoundingClientRect() : range.getClientRects()[0]
    const top = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return top === el
  })
  scrollTo({ left: x, top: y, behavior: 'instant' })
  return found
}

/**
 * Text that is hard or impossible to read on a Playwright page, as it is now.
 * @returns {Promise<{ checked: number, fails: { text: string, where: string, ratio: number, need: number }[] }>}
 */
export async function readable(page, options) {
  const first = await measure(page, options)
  if (!first.fails.length) return first
  // Something may have moved or faded between two pictures: a real problem is still there on a second look.
  await page.waitForTimeout(400)
  const key = (f) => `${f.where} ${f.text}`, again = new Set((await measure(page, options)).fails.map(key))
  return { ...first, fails: first.fails.filter((f) => again.has(key(f))) }
}

async function measure(page, { fullPage = true } = {}) {
  const items = await page.evaluate(collect)
  const view = await page.evaluate(() => [scrollX, scrollY])
  const shoot = async () => (await page.screenshot({ fullPage, animations: 'disabled', caret: 'hide', scale: 'css' })).toString('base64')
  // Glass (backdrop-filter) is sometimes photographed half drawn without this.
  const painted = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 50)))))
  const hide = async (css) => { const tag = await page.addStyleTag({ content: css }); await painted(); const s = await shoot(); await tag.evaluate((n) => n.remove()); return s }
  // The fill, not the colour: borders and icons drawn in currentColor stay where they are.
  const gone = '{ -webkit-text-fill-color: transparent !important; text-shadow: none !important; transition: none !important; }'
  const shot = await shoot()
  const without = await hide(`*, *::before, *::after, *::placeholder ${gone} svg text { fill: transparent !important; } *::before, *::after { -webkit-text-fill-color: currentColor !important; }`)
  const withoutPseudo = items.some((i) => i.kind === 'pseudo') ? await hide(`*::before, *::after ${gone}`) : shot
  if (!fullPage) for (const i of items) for (const b of i.boxes) { b[0] -= view[0]; b[1] -= view[1] }
  const blank = await page.context().newPage()
  let ratios
  try { ratios = await blank.evaluate(compare, { shot, without, withoutPseudo, items }) } finally { await blank.close() }
  const silent = await page.evaluate(present, { fullPage, indexes: ratios.flatMap((r, i) => (r === null && items[i].kind !== 'pseudo' && items[i].kind !== 'svg' && /[\p{L}\p{N}]/u.test(items[i].text) ? [i] : [])) })
  for (const i of silent) ratios[i] = 1
  return {
    checked: ratios.filter((r) => r !== null).length,
    fails: items.flatMap(({ text, where, need }, i) => (ratios[i] !== null && ratios[i] < need - 0.05 ? [{ text, where, ratio: Number(ratios[i].toFixed(2)), need }] : [])),
  }
}

/** Holds every control in the given states at once (Chromium only): force(page, ['hover', 'active']). Returns the undo. */
export async function force(page, states, selector = 'button, a[href], summary, [role=button], [role=tab], [role=radio], [role=option], [role=menuitem], tbody tr, input, select') {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector })
  for (const nodeId of nodeIds) await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: states })
  await page.waitForTimeout(250) // colours fade in
  return () => cdp.detach()
}

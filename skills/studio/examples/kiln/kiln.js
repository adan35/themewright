import { mount, run, toast, closeSheet, reveal, palette } from '../../../motion/kit/details.js'
import { createKeys } from '../../../keyboard-first/kit/keys.js'

const $ = (id) => document.getElementById(id), root = document.documentElement
const NOW = 14.5, COOL = 60
/** [hours since the start, °C] */
const GLAZE = [[0, 20], [2, 200], [7, 1000], [9, 1240], [9.5, 1240], [12, 700], [17.5, COOL]]
const BISQUE = [[0, 20], [3, 200], [8, 960], [8.5, 960], [11, 500], [14, COOL]]
let kilns = [
  { name: 'Large', firing: { id: 1, what: 'Tuesday class, glaze', pieces: 46, cone: 'Cone 6 glaze', from: 3, curve: GLAZE } },
  { name: 'Small', firing: { id: 2, what: 'Ines, test tiles', pieces: 12, cone: 'Bisque', from: 8.5, curve: BISQUE } },
  { name: 'Raku', firing: null },
]
let open = 1

const at = (curve, h) => {
  const i = curve.findIndex(([t]) => t >= h)
  if (i < 0) return COOL
  if (i === 0) return curve[0][1]
  const [[a, x], [b, y]] = [curve[i - 1], curve[i]]
  return x + (y - x) * (h - a) / (b - a)
}
/** What the inside of a kiln looks like at that heat. */
const glow = (c) => {
  const stops = [[20, [120, 134, 140]], [480, [110, 82, 80]], [700, [158, 32, 26]], [900, [214, 66, 22]], [1080, [240, 124, 24]], [1240, [250, 196, 70]]]
  const i = Math.max(1, stops.findIndex(([t]) => t >= c)), [[a, p], [b, q]] = [stops[i - 1], stops[i]]
  return `rgb(${p.map((v, k) => Math.round(v + (q[k] - v) * Math.min(1, Math.max(0, (c - a) / (b - a))))).join(' ')})`
}
const clock = (h) => { const m = Math.round((h % 24) * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }
const wait = (h) => { const m = Math.round(h * 60); return m <= 0 ? 'now' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim() }
const ends = (f) => f.from + f.curve.at(-1)[0]
const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n }

function drawDay() {
  const pct = (h) => `${h / 24 * 100}%`
  $('shelf').replaceChildren(...kilns.map((k) => {
    const lane = el('div', { className: 'lane' }), f = k.firing
    if (!f) lane.append(el('p', { className: 'free', textContent: 'Free all day' }))
    else {
      const bar = el('button', { className: 'bar', type: 'button' }, el('b', { textContent: f.what }), el('small', { textContent: `Opens ${clock(ends(f))}${ends(f) >= 24 ? ' tomorrow' : ''}` }), el('i', {}))
      bar.dataset.id = f.id
      bar.setAttribute('aria-pressed', f.id === open)
      bar.style.setProperty('--from', pct(f.from)); bar.style.setProperty('--span', pct(Math.min(24, ends(f)) - f.from))
      bar.style.setProperty('--heat', `linear-gradient(90deg, ${f.curve.map(([h, c]) => `${glow(c)} ${h / Math.min(f.curve.at(-1)[0], 24 - f.from) * 100}%`).join(', ')})`)
      if (NOW > f.from && NOW < ends(f)) bar.style.setProperty('--now', `${(NOW - f.from) / (Math.min(24, ends(f)) - f.from) * 100}%`)
      bar.addEventListener('click', () => show(f.id))
      lane.append(bar)
    }
    return el('div', { className: 'kiln' }, el('span', { textContent: k.name }), lane)
  }), el('div', { className: 'hours', ariaHidden: 'true' }, ...[0, 6, 12, 18, 24].map((h) => { const s = el('span', { textContent: h === 24 ? '24:00' : clock(h) }); s.style.left = pct(h); return s }), el('i', {})))
  $('shelf').style.setProperty('--now', pct(NOW))
}

function show(id) {
  open = id
  for (const b of $('shelf').querySelectorAll('.bar')) b.setAttribute('aria-pressed', b.dataset.id === String(id))
  const k = kilns.find((x) => x.firing?.id === id), f = k?.firing
  $('firing').hidden = !f
  if (!f) return
  const last = f.curve.at(-1)[0], x = (h) => h / last * 640, y = (c) => 250 - c / 1300 * 250
  $('firing-title').textContent = f.what
  $('load').textContent = `${k.name} kiln, ${f.pieces} pieces, ${f.cone}`
  $('opens').replaceChildren(ends(f) <= NOW ? 'Ready to open' : `Opens in ${wait(ends(f) - NOW)}`, el('small', { textContent: `Under ${COOL} °C at ${clock(ends(f))}. Opening earlier can crack the glaze.` }))
  const d = f.curve.map(([h, c], i) => `${i ? 'L' : 'M'}${x(h)} ${y(c)}`).join('')
  $('line').setAttribute('d', d); $('fill').setAttribute('d', `${d}V250H0Z`)
  $('heat').replaceChildren(...[20, 480, 700, 900, 1080, 1240].map((c) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'stop'); s.setAttribute('offset', c / 1300); s.setAttribute('stop-color', glow(c)); return s }))
  $('scrub').max = last
  $('scrub').value = Math.min(last, Math.max(0, NOW - f.from))
  read()
}
function read() {
  const f = kilns.find((x) => x.firing?.id === open).firing, h = +$('scrub').value, c = at(f.curve, h), box = $('scrub').parentElement
  box.style.setProperty('--x', `${h / f.curve.at(-1)[0] * 100}%`)
  box.style.setProperty('--y', `${(250 - c / 1300 * 250)}px`)
  box.style.setProperty('--glow', glow(c))
  const text = `${Math.round(c / 5) * 5} °C at ${clock(f.from + h)}`
  $('now').textContent = text
  $('scrub').setAttribute('aria-valuetext', text)
}
$('scrub').addEventListener('input', read)
// Let go and the reading glides back to the present.
$('scrub').addEventListener('pointerup', () => {
  const f = kilns.find((x) => x.firing?.id === open).firing, to = Math.min(+$('scrub').max, Math.max(0, NOW - f.from)), from = +$('scrub').value, start = performance.now()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { $('scrub').value = to; read(); return }
  const id = open, step = (t) => { const p = Math.min(1, (t - start) / 420); if (open !== id || $('scrub').matches(':active')) return; $('scrub').value = from + (to - from) * (1 - (1 - p) ** 4); read(); if (p < 1) requestAnimationFrame(step) }
  setTimeout(() => requestAnimationFrame(step), 500)
})

$('remind').addEventListener('click', () => run($('remind'), () => new Promise((r) => setTimeout(r, 700)), { done: 'We will tell you' }))
$('stop').addEventListener('details:confirm', () => {
  const k = kilns.find((x) => x.firing?.id === open), f = k.firing
  k.firing = null
  drawDay(); show(kilns.find((x) => x.firing)?.firing.id)
  toast({ title: `${k.name} kiln stopped`, note: f.what, action: { label: 'Undo', run: () => { k.firing = f; drawDay(); show(f.id) } } })
})
const plan = () => { $('p-kiln').replaceChildren(...kilns.filter((k) => !k.firing).map((k) => el('option', { textContent: k.name }))); if (!$('p-kiln').options.length) return toast({ title: 'Every kiln is busy today', note: 'Stop a firing first, or plan it for tomorrow.' }); $('plan').showModal() }
$('new').addEventListener('click', plan)
$('plan-cancel').addEventListener('click', () => closeSheet($('plan')))
$('plan-form').addEventListener('submit', (e) => {
  if (!$('plan-form').checkValidity()) return
  e.preventDefault()
  const id = Date.now()
  kilns.find((k) => k.name === $('p-kiln').value).firing = { id, what: $('p-what').value.trim(), pieces: 8, cone: 'Bisque', from: 15, curve: BISQUE }
  closeSheet($('plan')); $('plan-form').reset()
  drawDay(); show(id)
  toast({ title: 'Firing planned', note: 'Starts at 15:00' })
})
const look = (e) => reveal(() => { const dark = root.classList.toggle('dark'); $('look').setAttribute('aria-pressed', dark); try { localStorage.setItem('kiln.look', dark ? 'dark' : 'light') } catch {} }, e)
$('look').setAttribute('aria-pressed', root.classList.contains('dark'))
$('look').addEventListener('click', look)

const step = (by) => { const ids = kilns.flatMap((k) => k.firing?.id ?? []); const id = ids[(ids.indexOf(open) + by + ids.length) % ids.length]; if (id) { show(id); $('shelf').querySelector(`[data-id="${id}"]`).focus() } }
const keys = createKeys({ actions: [
  { id: 'new', label: 'Plan a firing', group: 'Kilns', combo: 'Shift+N', run: plan },
  { id: 'next', label: 'Next firing', group: 'Kilns', context: 'shelf', combo: 'ArrowDown', repeat: true, run: () => step(1) },
  { id: 'prev', label: 'Previous firing', group: 'Kilns', context: 'shelf', combo: 'ArrowUp', repeat: true, run: () => step(-1) },
  { id: 'look', label: 'Switch light and dark', group: 'View', combo: 'Shift+D', run: () => look() },
  { id: 'keys', label: 'Show all keys', group: 'View', combo: '?', run: () => { keys.sheet() } },
] })
$('show-keys').addEventListener('click', () => keys.sheet())
palette({ items: () => keys.list(), placeholder: 'What do you want to do?' })
mount(document)
drawDay(); show(open)

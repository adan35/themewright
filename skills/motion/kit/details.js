// Details: behaviour for details.css. No dependencies. One import, then `mount()`:
//   import { mount, toast, run } from './details.js'
//   const unmount = mount(document)      // finds every [data-d-*]; call it again for markup added later
// Everything works by pointer, touch and keyboard, and announces itself to screen readers.
import { spring, toLinear, project, rubberband } from './spring.js'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const SMOOTH = { duration: 0.4 }
const h = (tag, props = {}, ...children) => {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) if (v !== undefined) k in el && !k.includes('-') ? (el[k] = v) : el.setAttribute(k, v)
  el.append(...children)
  return el
}
const icon = (d, cls = '') => {
  const t = document.createElement('template')
  t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="${cls}" pathLength="1" d="${d}"/></svg>`
  return t.content.firstChild
}
const fire = (el, name, detail) => el.dispatchEvent(new CustomEvent(`details:${name}`, { bubbles: true, detail }))
let ids = 0
const uid = () => `d-${(ids += 1)}`
/** Adds an id to aria-describedby without losing what is there. */
const describe = (el, id) => el.setAttribute('aria-describedby', [...new Set([...(el.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean), id])].join(' '))

const regions = {}
/** Says something to a screen reader. `urgent` interrupts. */
export function announce(text, urgent = false) {
  const kind = urgent ? 'assertive' : 'polite'
  // While a modal dialog is open everything outside it is silent, so the region lives inside the dialog.
  const home = [...document.querySelectorAll('dialog:modal')].pop() ?? document.body
  regions[kind] ??= h('div', { className: 'd-hidden', 'aria-live': kind, 'aria-atomic': 'true' })
  if (regions[kind].parentNode !== home) home.append(regions[kind])
  regions[kind].textContent = ''
  setTimeout(() => { regions[kind].textContent = text }, 60)
}

/** Runs a spring frame by frame; returns stop(). Used where a finger can grab the thing mid-flight. */
function animate(from, to, velocity, step, done, options = SMOOTH) {
  if (calm() || from === to) { step(to); done?.(); return () => {} }
  const s = spring(options), v0 = velocity / (to - from), end = Math.min(s.settle(v0), 1.2)
  let raf, start
  const tick = (now) => {
    const t = (now - (start ??= now)) / 1000
    step(t >= end ? to : from + (to - from) * s.value(t, v0))
    if (t >= end) done?.()
    else raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}

/** Speed of a pointer over its last 80ms, in px per second: one late event must not decide a flick. */
function tracker() {
  let seen = []
  return {
    add: (v, t) => { seen = [...seen.filter((s) => t - s.t < 80), { v, t }] },
    speed: (now) => {
      const recent = seen.filter((s) => now - s.t < 80), a = recent[0], b = recent.at(-1)
      return a && b.t > a.t ? ((b.v - a.v) / (b.t - a.t)) * 1000 : 0
    },
  }
}

// ---------------------------------------------------------------- buttons

const PATHS = { busy: 'M12 3a9 9 0 1 0 9 9', done: 'M5 12.5l4.5 4.5L19 7.5', failed: 'M12 6v7M12 17.5v.5' }
function setState(button, state) {
  if (!button.querySelector(':scope > .d-label')) {
    const label = h('span', { className: 'd-label' })
    label.append(...button.childNodes)
    button.append(label)
  }
  button.dataset.dState = state
  button.querySelector(':scope > .d-status')?.remove()
  if (state !== 'idle') {
    const mark = icon(PATHS[state], state === 'busy' ? '' : 'd-draw')
    if (state === 'busy') mark.classList.add('d-spin')
    button.append(h('span', { className: 'd-status', 'aria-hidden': 'true' }, mark))
  }
  button.toggleAttribute('aria-busy', state === 'busy')
  if (state === 'busy') button.setAttribute('aria-busy', 'true')
}

/**
 * Runs async work behind a button: spinner, then a tick or an exclamation mark, then the label again. The width stays,
 * a second press does nothing, and a fast answer still shows a readable spinner. Rejects when the work rejects.
 */
export async function run(button, work, { done = 'Done', failed = 'That did not work. Try again.', least = 400, rest = 1200 } = {}) {
  if (button.dataset.dState === 'busy') return undefined
  setState(button, 'busy')
  const began = performance.now()
  let error, result
  try { result = await work() } catch (e) { error = e ?? new Error(failed) }
  await new Promise((r) => setTimeout(r, Math.max(0, least - (performance.now() - began))))
  setState(button, error ? 'failed' : 'done')
  announce(error ? failed : done, !!error)
  setTimeout(() => button.dataset.dState !== 'busy' && setState(button, 'idle'), rest)
  if (error) throw error
  return result
}

function busyGuard(root, signal) {
  root.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-d-state="busy"]')) { e.preventDefault(); e.stopImmediatePropagation() }
  }, { capture: true, signal })
}

/** <button data-d-copy="text"> or data-d-copy-from="#id". Put two icons in a .d-swap and it switches them. */
function copy(button, signal) {
  let timer
  button.addEventListener('click', async () => {
    const from = button.dataset.dCopyFrom && document.querySelector(button.dataset.dCopyFrom)
    const text = from ? (from.value ?? from.textContent) : button.dataset.dCopy
    try {
      await navigator.clipboard.writeText(text)
      button.classList.add('is-on')
      announce('Copied')
      clearTimeout(timer)
      timer = setTimeout(() => button.classList.remove('is-on'), 1600)
      fire(button, 'copied', { text })
    } catch { announce('Copying is blocked here. Select the text and copy it by hand.', true); fire(button, 'copy-failed', { text }) }
  }, { signal })
}

/** <button data-d-hold="1100">: fires `details:confirm` after a full hold, by pointer or by Space/Enter. */
function hold(button, signal) {
  const ms = Number(button.dataset.dHold) || 1100
  button.style.setProperty('--d-hold-ms', `${ms}ms`)
  const hint = h('span', { className: 'd-hidden', id: uid() }, 'Press and hold to confirm.')
  button.after(hint)
  describe(button, hint.id)
  let timer, handled = false, armed = 0
  const stop = () => { clearTimeout(timer); timer = undefined; button.classList.remove('is-holding') }
  const start = () => {
    if (timer || button.disabled) return
    handled = true
    button.classList.add('is-holding')
    timer = setTimeout(() => { stop(); fire(button, 'confirm') }, ms)
  }
  button.addEventListener('pointerdown', (e) => { if (e.button === 0) { button.setPointerCapture(e.pointerId); start() } }, { signal })
  button.addEventListener('pointermove', (e) => {
    const r = button.getBoundingClientRect(), slack = 24
    if (timer && (e.clientX < r.left - slack || e.clientX > r.right + slack || e.clientY < r.top - slack || e.clientY > r.bottom + slack)) stop()
  }, { signal })
  for (const type of ['pointerup', 'pointercancel', 'blur', 'contextmenu']) button.addEventListener(type, (e) => { if (type === 'contextmenu') e.preventDefault(); stop() }, { signal })
  button.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && timer) { e.stopPropagation(); stop() }
    if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault() // no click on release, no submit
    if (!e.repeat) start()
  }, { signal })
  button.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); stop(); handled = false } }, { signal })
  // A click nobody held comes from a screen reader, voice or switch control, which cannot hold: ask twice instead.
  button.addEventListener('click', (e) => {
    e.preventDefault()
    if (handled) { handled = false; return }
    if (Date.now() - armed < 5000) { armed = 0; fire(button, 'confirm') } else { armed = Date.now(); announce('Activate again within five seconds to confirm.', true) }
  }, { signal })
  return () => { stop(); hint.remove() }
}

// ---------------------------------------------------------------- gliding highlight

const ITEMS = 'a, button, [role="tab"], [role="option"], [role="menuitem"], [role="radio"], [data-d-item]'
const CHOSEN = '[aria-selected="true"], [aria-pressed="true"], [aria-checked="true"], [aria-current]:not([aria-current="false"])'
function glide(box, signal) {
  const glider = h('span', { className: 'd-glider', 'aria-hidden': 'true' })
  box.prepend(glider)
  const selected = box.dataset.dGlide === 'selected'
  const place = (item, move) => {
    if (!item) { glider.classList.remove('is-on'); return }
    const a = box.getBoundingClientRect(), b = item.getBoundingClientRect()
    if (!b.width) return
    glider.classList.toggle('is-moving', move && glider.classList.contains('is-on'))
    Object.assign(glider.style, { translate: `${b.left - a.left - box.clientLeft + box.scrollLeft}px ${b.top - a.top - box.clientTop + box.scrollTop}px`, width: `${b.width}px`, height: `${b.height}px`, borderRadius: getComputedStyle(item).borderRadius })
    glider.classList.add('is-on')
  }
  if (!selected) {
    const over = (e) => { const item = e.target.closest?.(ITEMS); if (item && box.contains(item) && e.pointerType !== 'touch') place(item, true) }
    box.addEventListener('pointerover', over, { signal })
    box.addEventListener('focusin', (e) => e.target.matches(':focus-visible') && over(e), { signal })
    box.addEventListener('pointerleave', () => place(null), { signal })
    box.addEventListener('focusout', (e) => !box.contains(e.relatedTarget) && place(null), { signal })
    return () => glider.remove()
  }
  box.classList.add('is-gliding')
  const now = () => box.querySelector(CHOSEN)
  place(now(), false)
  const changes = new MutationObserver(() => place(now(), true))
  changes.observe(box, { subtree: true, attributeFilter: ['aria-selected', 'aria-pressed', 'aria-checked', 'aria-current'] })
  const sizes = new ResizeObserver(() => place(now(), false))
  sizes.observe(box)
  return () => { changes.disconnect(); sizes.disconnect(); box.classList.remove('is-gliding'); glider.remove() }
}

// ---------------------------------------------------------------- toasts

let stack
const live = new Map() // element -> its toast
const layout = () => {
  let up = 0
  ;[...live.keys()].reverse().forEach((el, i) => {
    el.style.setProperty('--i', i)
    el.style.setProperty('--up', `${up}px`)
    el.style.setProperty('--seen', i > 2 ? 0 : 1)
    el.inert = i > 2
    if (!i) stack.style.setProperty('--front', `${el.offsetHeight}px`)
    up += el.offsetHeight + 8
  })
  stack.style.setProperty('--total', `${up}px`)
}
const paused = () => document.hidden || stack.matches(':hover') || stack.classList.contains('is-open')
/**
 * toast('Saved') or toast({ title, note, kind: 'error', action: { label: 'Undo', run }, ms }). Returns dismiss().
 * Time stands still while the pointer or focus is on the stack or the tab is hidden. An error stays until it is closed.
 */
export function toast(options) {
  const { title, note, kind, action, ms = kind === 'error' ? Infinity : action ? 8000 : 5000 } = typeof options === 'string' ? { title: options } : options
  if (!stack) {
    stack = h('ol', { className: 'd-toasts', 'aria-label': 'Notifications' })
    if ('popover' in stack) stack.popover = 'manual'
    stack.addEventListener('focusin', (e) => stack.classList.toggle('is-open', e.target.matches(':focus-visible')))
    stack.addEventListener('focusout', () => stack.classList.remove('is-open'))
  }
  if (!stack.isConnected) document.body.append(stack)
  if (stack.popover) { if (stack.matches(':popover-open') && !live.size) stack.hidePopover(); if (!stack.matches(':popover-open')) stack.showPopover() }
  const el = h('li', { className: 'd-toast', 'data-kind': kind }, h('div', {}, h('strong', {}, title), ...(note ? [h('span', { className: 'd-note' }, note)] : [])))
  let timer
  const dismiss = (away = 0) => {
    if (!live.delete(el)) return
    clearInterval(timer)
    const focused = el.contains(document.activeElement)
    el.style.setProperty('--away', `${away}px`)
    el.classList.add('is-leaving')
    if (focused) [...live.keys()].at(-1)?.querySelector('button')?.focus()
    if (live.size) layout()
    setTimeout(() => { el.remove(); if (!live.size && stack.popover && stack.matches(':popover-open')) stack.hidePopover() }, 180)
  }
  if (action) el.append(h('button', { type: 'button', onclick: () => { dismiss(); action.run() } }, action.label))
  if (kind === 'error' || !action) el.append(h('button', { type: 'button', 'aria-label': `Dismiss: ${title}`, onclick: () => dismiss() }, 'Close'))
  live.set(el, dismiss)
  stack.prepend(el)
  layout()
  announce([title, note, action && `${action.label} available.`].filter(Boolean).join('. '), kind === 'error')
  if (ms !== Infinity) { let left = ms; timer = setInterval(() => { if (!paused() && (left -= 100) <= 0) dismiss() }, 100) }
  // Swipe sideways, either way.
  let from = null, track
  el.addEventListener('pointerdown', (e) => { if (e.button === 0 && !e.target.closest('button')) { from = e.clientX; track = tracker(); track.add(0, e.timeStamp); el.setPointerCapture(e.pointerId); el.classList.add('is-dragging') } })
  el.addEventListener('pointermove', (e) => { if (from !== null) { const x = e.clientX - from; track.add(x, e.timeStamp); el.style.setProperty('--drag', `${x}px`) } })
  const drop = (e) => {
    if (from === null) return
    const x = e.type === 'pointercancel' ? 0 : e.clientX - from, landing = x + project(track.speed(e.timeStamp), 0.99)
    from = null
    el.classList.remove('is-dragging')
    if (x && Math.abs(landing) > el.offsetWidth * 0.45) dismiss(Math.sign(landing) * (el.offsetWidth + 40))
    else el.style.setProperty('--drag', '0px')
  }
  el.addEventListener('pointerup', drop)
  el.addEventListener('pointercancel', drop)
  return () => dismiss()
}

// ---------------------------------------------------------------- sheet

const sheets = new WeakMap()
/** Closes a sheet with its own motion. `dialog.close()` works too, without motion. */
export const closeSheet = (dialog, value) => sheets.get(dialog)?.(value) ?? dialog.close(value)
function sheet(dialog, signal) {
  const grab = h('button', { type: 'button', className: 'd-grab', 'aria-label': 'Close' })
  dialog.prepend(grab)
  let y = 0, stop = () => {}, from = null, base = 0, moved = false, track, leaving = false
  const set = (v) => { y = v; dialog.style.setProperty('--y', `${v}px`); dialog.style.setProperty('--veil', String(Math.max(0, Math.min(1, 1 - v / dialog.offsetHeight)))) }
  const leave = (value, velocity = 0) => {
    if (leaving) return true
    leaving = true
    stop()
    stop = animate(y, dialog.offsetHeight + 8, Math.max(0, velocity), set, () => dialog.close(value), { duration: 0.3 })
    return true
  }
  sheets.set(dialog, (value) => leave(value))
  const reset = () => { stop(); from = null; leaving = false; dialog.style.removeProperty('--y'); dialog.style.removeProperty('--veil'); y = 0 }
  dialog.addEventListener('close', reset, { signal })
  dialog.addEventListener('cancel', (e) => { if (e.target === dialog && e.cancelable) { e.preventDefault(); leave() } }, { signal })
  dialog.addEventListener('click', (e) => { const r = dialog.getBoundingClientRect(); if (e.target === dialog && e.clientY < r.top) leave() }, { signal })
  grab.addEventListener('click', () => { if (!moved) leave(); moved = false }, { signal })
  grab.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    stop() // catch it wherever it is, even while it is still arriving or already leaving
    leaving = false
    const at = parseFloat(getComputedStyle(dialog).translate.split(' ')[1]) || 0
    dialog.getAnimations().forEach((a) => a.cancel())
    set(at)
    from = e.clientY; base = at; moved = false
    track = tracker(); track.add(at, e.timeStamp)
    grab.setPointerCapture(e.pointerId)
  }, { signal })
  grab.addEventListener('pointermove', (e) => {
    if (from === null) return
    const raw = base + e.clientY - from
    if (Math.abs(e.clientY - from) > 4) moved = true
    set(raw < 0 ? rubberband(raw, dialog.offsetHeight) : raw)
    track.add(y, e.timeStamp)
  }, { signal })
  const drop = (e) => {
    if (from === null) return
    from = null
    const velocity = track.speed(e.timeStamp)
    if (moved && e.type === 'pointerup' && y + project(velocity, 0.99) > dialog.offsetHeight * 0.5) leave(undefined, velocity)
    else stop = animate(y, 0, velocity, set)
  }
  grab.addEventListener('pointerup', drop, { signal })
  grab.addEventListener('pointercancel', drop, { signal })
  return () => { reset(); grab.remove() }
}

// ---------------------------------------------------------------- numbers

/** Rolls to a new count. For counts only: show money exactly as the server sent it. */
export function count(el, value, format = (n) => n.toLocaleString()) {
  const text = format(value), chars = [...text]
  let words = el.querySelector(':scope > .d-hidden'), face = el.querySelector(':scope > [aria-hidden]')
  if (!face) { words = h('span', { className: 'd-hidden' }); face = h('span', { 'aria-hidden': 'true' }); face.style.display = 'inline-flex'; el.replaceChildren(words, face); el.dataset.dCount = '' }
  words.textContent = text
  while (face.children.length > chars.length) face.firstChild.remove()
  const fresh = !face.children.length
  while (face.children.length < chars.length) face.prepend(h('span'))
  chars.forEach((c, i) => {
    const cell = face.children[i]
    if (!/\d/.test(c)) { cell.className = ''; cell.textContent = c; return }
    if (cell.className !== 'd-digit') {
      cell.className = 'd-digit'
      cell.replaceChildren(h('span', {}, ...Array.from({ length: 10 }, (_, n) => h('i', {}, String(n)))))
      if (!fresh) { cell.firstChild.style.setProperty('--n', 0); cell.offsetWidth } // a new column rolls up from 0
    }
    cell.firstChild.style.setProperty('--n', c)
  })
}

// ---------------------------------------------------------------- tooltips

function tips(root, signal) {
  const tip = h('div', { className: 'd-tip', role: 'tooltip', id: uid() })
  if ('popover' in tip) tip.popover = 'manual'
  let owner = null, wait, gone = 0
  const place = (el) => {
    const r = el.getBoundingClientRect(), above = r.top - tip.offsetHeight - 8
    tip.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8))}px`
    tip.style.top = `${above < 8 ? r.bottom + 8 : above}px`
  }
  const show = (el) => {
    owner = el
    tip.replaceChildren(el.dataset.dTip, ...(el.dataset.dKeys ? [h('kbd', {}, el.dataset.dKeys)] : []))
    if (!tip.isConnected) document.body.append(tip)
    if (tip.popover && !tip.matches(':popover-open')) tip.showPopover()
    place(el)
    tip.classList.toggle('is-instant', Date.now() - gone < 400)
    tip.classList.add('is-on')
    if (el.getAttribute('aria-label') !== el.dataset.dTip) describe(el, tip.id)
  }
  const hide = () => {
    clearTimeout(wait)
    if (!owner) return
    const rest = (owner.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id && id !== tip.id).join(' ')
    rest ? owner.setAttribute('aria-describedby', rest) : owner.removeAttribute('aria-describedby')
    owner = null
    gone = Date.now()
    tip.classList.remove('is-on')
    if (tip.popover && tip.matches(':popover-open')) tip.hidePopover()
  }
  const target = (e) => e.target.closest?.('[data-d-tip]')
  root.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return
    const el = target(e)
    if (!el || el === owner) { if (el) clearTimeout(wait); return }
    clearTimeout(wait)
    const next = () => { hide(); show(el) }
    if (owner || Date.now() - gone < 400) next()
    else wait = setTimeout(next, 450)
  }, { signal })
  // A short grace period lets the pointer travel onto the tip itself, to read or zoom it.
  root.addEventListener('pointerout', (e) => { if (target(e) && !target(e).contains(e.relatedTarget)) { clearTimeout(wait); wait = setTimeout(hide, 120) } }, { signal })
  tip.addEventListener('pointerenter', () => clearTimeout(wait), { signal })
  tip.addEventListener('pointerleave', hide, { signal })
  root.addEventListener('focusin', (e) => { const el = target(e); if (el && e.target.matches(':focus-visible')) { hide(); show(el) } }, { signal })
  root.addEventListener('focusout', (e) => target(e) && hide(), { signal })
  root.addEventListener('pointerdown', hide, { signal })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && owner) hide() }, { signal })
  // Tabbing to a control off screen scrolls it into view: the tip goes along. Any other scroll puts it away.
  document.addEventListener('scroll', () => owner && (owner.matches(':focus-visible') ? place(owner) : hide()), { capture: true, passive: true, signal })
  return () => { hide(); tip.remove() }
}

// ---------------------------------------------------------------- fields

/** <span data-d-code="6"><input aria-label="Code"></span>: fires `details:complete` with the code. */
function code(box, signal) {
  const input = box.querySelector('input'), n = Number(box.dataset.dCode) || 6
  box.style.setProperty('--n', n)
  input.inputMode = 'numeric'
  input.autocomplete = 'one-time-code'
  input.spellcheck = false
  const boxes = h('span', { className: 'd-boxes', 'aria-hidden': 'true' }, ...Array.from({ length: n }, () => h('i')))
  box.append(boxes)
  let last = ''
  const draw = () => {
    const clean = input.value.replace(/\D/g, '').slice(0, n)
    if (clean !== input.value) input.value = clean
    ;[...boxes.children].forEach((b, i) => { b.className = i < clean.length ? 'is-full' : i === clean.length ? 'is-next' : '' })
    input.scrollLeft = 0
    if (clean.length === n && clean !== last) fire(box, 'complete', { code: clean })
    last = clean
  }
  input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); draw() }, { signal })
  draw()
  return () => boxes.remove()
}

function edges(box, signal) {
  const x = box.dataset.dEdges !== 'y'
  box.dataset.dEdges = x ? 'x' : 'y'
  const look = () => {
    const at = Math.abs(x ? box.scrollLeft : box.scrollTop), room = x ? box.scrollWidth - box.clientWidth : box.scrollHeight - box.clientHeight
    box.classList.toggle('has-before', at > 1)
    box.classList.toggle('has-after', room - at > 1)
  }
  box.addEventListener('scroll', look, { passive: true, signal })
  const sizes = new ResizeObserver(look)
  for (const el of [box, ...box.children]) sizes.observe(el)
  look()
  return () => sizes.disconnect()
}

/** <textarea data-d-limit="280">: the counter appears for the last fifth. Going over is allowed and marked, never cut off. */
function limit(field, signal) {
  const max = Number(field.dataset.dLimit), note = h('span', { className: 'd-left', id: uid() })
  field.after(note)
  let level = 0
  const look = () => {
    const left = max - [...field.value].length
    note.textContent = left < 0 ? `${-left} over the limit` : `${left} left`
    note.classList.toggle('is-near', left <= max / 5)
    note.classList.toggle('is-over', left < 0)
    field.setCustomValidity(left < 0 ? `Shorten this by ${-left} character${left === -1 ? '' : 's'}.` : '')
    const now = left < 0 ? 2 : left <= max / 5 ? 1 : 0
    if (now > level) announce(note.textContent)
    level = now
  }
  field.addEventListener('input', look, { signal })
  look()
  return () => { field.setCustomValidity(''); note.remove() }
}

function range(box, signal) {
  const input = box.querySelector('input'), out = box.querySelector('output') ?? box.appendChild(h('output', { 'aria-hidden': 'true' }))
  const draw = () => {
    const min = Number(input.min || 0), max = Number(input.max || 100), part = max > min ? (input.value - min) / (max - min) : 0
    out.textContent = `${input.value}${box.dataset.unit ?? ''}`
    input.setAttribute('aria-valuetext', out.textContent)
    box.style.setProperty('--v', part)
    input.style.setProperty('--p', `calc(12px + (100% - 24px) * ${part})`)
  }
  input.addEventListener('input', draw, { signal })
  draw()
}

// ---------------------------------------------------------------- forms

const fieldsOf = (form) => [...form.elements].filter((f) => f.willValidate !== undefined && f.type !== 'submit' && f.type !== 'button' && f.type !== 'reset' && f.tagName !== 'FIELDSET' && f.tagName !== 'OUTPUT')
/**
 * <form data-d-form>: patient validation on the browser's own rules (required, type, pattern, …). Nothing is said while
 * someone is still typing; a mistake shows on leaving the field, and clears the moment it is fixed.
 * Own words: data-d-message="Use your work email".
 */
function form(el, signal) {
  el.noValidate = true
  const slots = new Map()
  const say = (field) => {
    let slot = slots.get(field)
    const bad = !field.validity.valid
    if (!slot) {
      if (!bad) return true
      slot = h('span', { className: 'd-error', id: uid() })
      ;(field.closest('[data-d-code], .d-range') ?? field).after(slot)
      describe(field, slot.id)
      slots.set(field, slot)
    }
    if (bad) slot.textContent = field.dataset.dMessage ?? field.validationMessage
    slot.classList.toggle('is-on', bad)
    bad ? field.setAttribute('aria-invalid', 'true') : field.removeAttribute('aria-invalid')
    if (!bad) slot.textContent = ''
    return !bad
  }
  const typed = new WeakSet()
  el.addEventListener('input', (e) => { typed.add(e.target); if (e.target.getAttribute('aria-invalid') === 'true') say(e.target) }, { signal })
  el.addEventListener('focusout', (e) => { if (typed.has(e.target) && e.target.validity) say(e.target) }, { signal })
  el.addEventListener('submit', (e) => {
    const bad = fieldsOf(el).filter((f) => !say(f))
    if (!bad.length) return
    e.preventDefault()
    e.stopImmediatePropagation()
    bad[0].focus()
    announce(bad.length === 1 ? slots.get(bad[0]).textContent : `${bad.length} fields need attention. ${slots.get(bad[0]).textContent}`, true)
  }, { capture: true, signal })
  el.addEventListener('reset', () => setTimeout(() => slots.forEach((slot, field) => { slot.textContent = ''; slot.classList.remove('is-on'); field.removeAttribute('aria-invalid') })), { signal })
  return () => slots.forEach((slot) => slot.remove())
}

const forms = new WeakMap()
/** Tell a data-d-dirty form that what it holds now is stored. */
export const saved = (el) => forms.get(el)?.()
/** <form data-d-dirty>: a bar appears while there are unsaved changes, counts them, and can undo them all. */
function dirty(el, signal) {
  const read = (f) => (f.type === 'checkbox' || f.type === 'radio' ? f.checked : f.type === 'select-multiple' ? [...f.options].map((o) => o.selected).join() : f.value)
  const status = h('span', { role: 'status' })
  const bar = h('div', { className: 'd-savebar' }, status,
    h('button', { type: 'button', className: el.dataset.quiet ?? 'btn btn-ghost', onclick: () => discard() }, 'Discard'),
    h('button', { type: 'submit', className: el.dataset.main ?? 'btn btn-primary' }, 'Save'))
  el.append(bar)
  let base = new Map(), changed = 0
  const look = () => {
    const names = new Set([...fieldsOf(el)].filter((f) => f.type !== 'file' && base.has(f) && base.get(f) !== read(f)).map((f) => f.name || f))
    changed = names.size
    const text = changed ? `${changed} unsaved change${changed === 1 ? '' : 's'}` : ''
    if (changed && status.textContent !== text) status.textContent = text
    bar.classList.toggle('is-on', changed > 0)
  }
  const keep = () => { base = new Map(fieldsOf(el).map((f) => [f, read(f)])); look() }
  const discard = () => {
    for (const [f, v] of base) {
      if (f.type === 'file' || read(f) === v) continue
      if (typeof v === 'boolean') f.checked = v
      else if (f.type === 'select-multiple') v.split(',').forEach((on, i) => { f.options[i].selected = on === 'true' })
      else f.value = v
      f.dispatchEvent(new Event('input', { bubbles: true }))
      f.dispatchEvent(new Event('change', { bubbles: true }))
    }
    look()
    announce('Changes discarded')
    fieldsOf(el)[0]?.focus({ preventScroll: true })
  }
  forms.set(el, keep)
  el.addEventListener('input', look, { signal })
  el.addEventListener('change', look, { signal })
  el.addEventListener('reset', () => setTimeout(look), { signal })
  addEventListener('beforeunload', (e) => { if (changed) e.preventDefault() }, { signal })
  keep()
  return () => bar.remove()
}

// ---------------------------------------------------------------- lists and pages

/** Changes a list and lets every item travel to its new place: flow(list, () => list.prepend(row)). Safe to interrupt. */
export function flow(list, change) {
  if (calm()) { change(); return }
  const before = new Map([...list.children].map((el) => [el, el.getBoundingClientRect()]))
  change()
  const { easing, ms } = toLinear(SMOOTH)
  const timing = { duration: ms, easing: CSS.supports('transition-timing-function', 'linear(0, 1)') ? easing : 'cubic-bezier(.22, 1, .36, 1)' }
  for (const el of list.children) {
    el.getAnimations().filter((a) => a.id === 'd-flow').forEach((a) => a.cancel())
    const a = before.get(el), b = el.getBoundingClientRect()
    if (!a) el.animate({ opacity: [0, 1] }, { duration: 200, easing: 'ease', id: 'd-flow' })
    else if (a.left !== b.left || a.top !== b.top) el.animate({ translate: [`${a.left - b.left}px ${a.top - b.top}px`, '0 0'] }, { ...timing, id: 'd-flow' })
  }
}

/** Switches theme or light/dark in a circle that grows from the control: reveal(() => root.classList.toggle('dark'), event). */
export async function reveal(change, event) {
  if (!document.startViewTransition || calm()) { change(); return }
  const r = event?.currentTarget?.getBoundingClientRect?.() ?? { left: innerWidth / 2, top: 0, width: 0, height: 0 }
  const x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const root = document.documentElement
  root.classList.add('d-revealing')
  const transition = document.startViewTransition(change)
  try {
    await transition.ready
    root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 480, easing: 'cubic-bezier(.4, 0, .1, 1)', pseudoElement: '::view-transition-new(root)' })
    await transition.finished
  } catch { /* skipped: the change itself has still happened */ } finally { root.classList.remove('d-revealing') }
}

// ---------------------------------------------------------------- command palette

/** How well `query` fits `label`: null for no match, else { score, at } with the matched positions. Whole words win. */
export function rank(query, label) {
  const q = query.trim().toLowerCase(), l = label.toLowerCase()
  if (!q) return { score: 0, at: [] }
  const whole = l.indexOf(q)
  if (whole >= 0) return { score: 100 - whole * 0.1 + (whole === 0 || /[\s\-_/.]/.test(l[whole - 1]) ? 50 : 0) - l.length * 0.01, at: Array.from(q, (_, i) => whole + i) }
  const at = []
  let score = 0, from = 0
  for (const c of q.replace(/\s+/g, '')) {
    // Prefer the start of a word, so "ni" finds New Invoice before "united".
    let i = -1
    for (let k = l.indexOf(c, from); k >= 0; k = l.indexOf(c, k + 1)) if (k === 0 || /[\s\-_/.]/.test(l[k - 1])) { i = k; break }
    const near = l.indexOf(c, from)
    if (near < 0) return null
    if (near === from && at.length) { i = near; score += 6 } else if (i >= 0) score += 8
    else { i = near; score += 1 }
    at.push(i)
    from = i + 1
  }
  return { score: score - l.length * 0.01, at }
}

/**
 * palette({ items: [{ label, group, keys, words, run }], shortcut: 'k' }) -> { open, close, destroy }.
 * `items` may be a function, so it can depend on the page. `words` are extra search terms. shortcut: null leaves the
 * keys to the app's own registry (see the keyboard-first skill).
 */
export function palette({ items, placeholder = 'Search or run a command', shortcut = 'k' }) {
  const list = h('div', { role: 'listbox', id: uid(), 'aria-label': 'Results' })
  const input = h('input', { type: 'text', role: 'combobox', placeholder, autocomplete: 'off', spellcheck: false, 'aria-label': placeholder, 'aria-expanded': 'true', 'aria-controls': list.id, 'aria-autocomplete': 'list' })
  const dialog = h('dialog', { className: 'd-palette', 'aria-label': 'Command palette' }, input, list)
  const recent = []
  let shown = [], at = 0
  const pick = (i, scroll = true) => {
    if (!shown.length) { input.removeAttribute('aria-activedescendant'); return }
    shown[at]?.el.setAttribute('aria-selected', 'false')
    at = (i + shown.length) % shown.length
    shown[at].el.setAttribute('aria-selected', 'true')
    input.setAttribute('aria-activedescendant', shown[at].el.id)
    if (scroll) at === 0 ? list.scrollTo({ top: 0 }) : shown[at].el.scrollIntoView({ block: 'nearest' })
  }
  const draw = () => {
    const all = typeof items === 'function' ? items() : items, q = input.value
    const hits = all.map((item, i) => {
      const label = rank(q, item.label), extra = !label && item.words && rank(q, item.words)
      return (label || extra) && { item, i, at: label?.at ?? [], score: (label?.score ?? extra.score - 60) + (recent.includes(item.label) ? 10 : 0) }
    }).filter(Boolean)
    const groups = new Map()
    const add = (name, hit) => groups.set(name, [...(groups.get(name) ?? []), hit])
    // With no query: what you used last, then everything in its groups. With one: best first, no groups to scan.
    if (q.trim()) hits.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, 50).forEach((hit) => add('', hit))
    else {
      recent.map((label) => hits.find((hit) => hit.item.label === label)).filter(Boolean).forEach((hit) => add('Recent', hit))
      hits.filter((hit) => !recent.includes(hit.item.label)).forEach((hit) => add(hit.item.group ?? '', hit))
    }
    shown = []
    list.replaceChildren(...[...groups].map(([name, group]) => {
      const label = name && h('div', { className: 'd-group', id: uid() }, name)
      return h('div', name ? { role: 'group', 'aria-labelledby': label.id } : { role: 'presentation' }, ...(label ? [label] : []), ...group.map(({ item, at: marks }) => {
        const text = h('span', {}, ...[...item.label].map((c, i) => (marks.includes(i) ? h('mark', {}, c) : c)))
        const el = h('div', { role: 'option', id: uid(), 'aria-selected': 'false', 'aria-label': item.label }, text, ...(item.keys ? [h('kbd', {}, item.keys)] : []))
        const i = shown.push({ item, el }) - 1
        el.addEventListener('pointermove', () => i !== at && pick(i, false))
        el.addEventListener('click', () => choose(i))
        return el
      }))
    }))
    if (!shown.length) { list.append(h('div', { className: 'd-none' }, `Nothing matches “${q.trim()}”.`)); announce('No results') }
    at = 0
    pick(0)
  }
  const choose = (i) => {
    const hit = shown[i]
    if (!hit) return
    recent.splice(0, recent.length, ...[hit.item.label, ...recent.filter((l) => l !== hit.item.label)].slice(0, 3))
    dialog.close()
    hit.item.run()
  }
  input.addEventListener('input', draw)
  dialog.addEventListener('keydown', (e) => {
    if (e.isComposing) return
    const page = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key]
    if (page) { e.preventDefault(); pick(Math.abs(page) === 1 ? at + page : Math.max(0, Math.min(shown.length - 1, at + page))) }
    if (e.key === 'Enter') { e.preventDefault(); choose(at) }
  })
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close())
  const open = () => { if (dialog.open) return; if (!dialog.isConnected) document.body.append(dialog); input.value = ''; draw(); dialog.showModal(); input.focus() }
  const keys = (e) => { if (shortcut && !e.repeat && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === shortcut) { e.preventDefault(); dialog.open ? dialog.close() : open() } }
  document.addEventListener('keydown', keys)
  return { open, close: () => dialog.close(), destroy: () => { document.removeEventListener('keydown', keys); dialog.remove() } }
}

// ---------------------------------------------------------------- mount

const PARTS = { '[data-d-glide]': glide, '[data-d-copy], [data-d-copy-from]': copy, '[data-d-hold]': hold, 'dialog[data-d-sheet]': sheet, '[data-d-code]': code, '[data-d-edges]': edges, '[data-d-limit]': limit, '.d-range': range, 'form[data-d-form]': form, 'form[data-d-dirty]': dirty }
const mounted = new WeakMap()
/** Wires every [data-d-*] under `root` once. Returns a function that takes it all off again (use it in a framework's cleanup). */
export function mount(root = document) {
  const life = new AbortController(), undo = []
  const once = (el, key, fn) => {
    const seen = mounted.get(el) ?? mounted.set(el, new Set()).get(el)
    if (seen.has(key)) return
    seen.add(key)
    const off = fn(el, life.signal)
    undo.push(() => { off?.(); seen.delete(key) })
  }
  for (const [selector, fn] of Object.entries(PARTS)) for (const el of [...(root.matches?.(selector) ? [root] : []), ...root.querySelectorAll(selector)]) once(el, selector, fn)
  once(document, 'tips', () => tips(document, life.signal))
  once(document, 'busy', () => busyGuard(document, life.signal))
  return () => { life.abort(); undo.splice(0).forEach((f) => f()) }
}

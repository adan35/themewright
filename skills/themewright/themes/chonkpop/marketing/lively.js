/* Chonkpop "lively" layer — the mouse, hover and scroll behaviours studied from sentry.io.
   Plain script, no dependencies: <script src="lively.js" defer></script>
   Every effect is opt-in with a data-* attribute and does nothing under prefers-reduced-motion.
   Mouse effects run only for a real mouse (hover: hover, pointer: fine). */
(() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)')
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const mouse = e => e.pointerType === 'mouse' && fine.matches
  const $$ = s => document.querySelectorAll(s)
  const onScreen = (el, cb) => new IntersectionObserver(([e]) => cb(e.isIntersecting)).observe(el)
  const kicks = new WeakMap()

  // 1. Cursor follow: sets --cursor-x / --cursor-y (-1..1) with exponential lag.
  //    data-cursor-follow="4" = follow speed (higher is snappier). CSS turns it into translate/tilt.
  function cursorFollow() {
    const items = [...$$('[data-cursor-follow]')].map(el => ({ el, k: +el.dataset.cursorFollow || 4, x: 0, y: 0, vis: false }))
    if (!items.length || !fine.matches) return
    const goal = { x: 0, y: 0 }
    let raf = 0, last = 0
    const tick = now => {
      const dt = Math.min((now - last) / 1000, 0.1); last = now
      let moving = false
      for (const it of items) {
        const a = 1 - Math.exp(-it.k * dt)
        it.x += (goal.x - it.x) * a; it.y += (goal.y - it.y) * a
        if (Math.abs(goal.x - it.x) + Math.abs(goal.y - it.y) > 1e-3) moving = true
        else { it.x = goal.x; it.y = goal.y }
        if (it.vis) { it.el.style.setProperty('--cursor-x', it.x.toFixed(4)); it.el.style.setProperty('--cursor-y', it.y.toFixed(4)) }
      }
      raf = moving ? requestAnimationFrame(tick) : 0
    }
    const go = (x, y) => { goal.x = x; goal.y = y; if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) } }
    addEventListener('pointermove', e => { if (e.pointerType !== 'touch') go(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1) }, { passive: true })
    document.documentElement.addEventListener('pointerleave', () => go(0, 0))
    for (const it of items) onScreen(it.el, v => { it.vis = v })
  }

  // 2. Zap: mouse enters -> .is-zapped + quick shrink pop; mouse leaves -> jelly wobble on --jolt (1 -> 0).
  function zap() {
    for (const el of $$('[data-zap]')) {
      el.addEventListener('pointerenter', e => {
        if (!mouse(e)) return
        el.classList.add('is-zapped')
        el.animate([{ scale: 0.88 }, { scale: 1 }], { duration: 320, easing: 'cubic-bezier(.05,.95,.1,1)' })
      })
      el.addEventListener('pointerleave', e => {
        if (e.pointerType !== 'mouse' || !el.classList.contains('is-zapped')) return
        el.classList.remove('is-zapped')
        if (calm.matches) return
        const ease = getComputedStyle(el).getPropertyValue('--ease-zap').trim()
        try { el.animate([{ '--jolt': 1 }, { '--jolt': 0 }], { duration: 450, easing: ease || 'cubic-bezier(.34,1.7,.5,1)' }) }
        catch { el.animate([{ '--jolt': 1 }, { '--jolt': 0 }], { duration: 450, easing: 'cubic-bezier(.34,1.7,.5,1)' }) }
      })
    }
  }

  // 3. Peek: mouse enters a card -> its character ducks (.is-hidden) fast, then CSS peeks it back after a delay.
  function peek() {
    for (const el of $$('[data-peek]')) {
      let until = 0, t = 0
      el.addEventListener('pointerenter', e => {
        if (!mouse(e)) return
        clearTimeout(t); el.classList.add('is-hidden'); until = performance.now() + 180
        kicks.get(el.closest('[data-scroll-inertia]'))?.(e.movementX < 0 ? -7 : 7)
      })
      el.addEventListener('pointerleave', e => {
        if (e.pointerType !== 'mouse') return
        clearTimeout(t); t = setTimeout(() => el.classList.remove('is-hidden'), Math.max(0, until - performance.now()))
      })
    }
  }

  // 4. Scroll inertia: scroll speed kicks a 3-stage spring chain -> --lean-1/2/3 (deg), so parts
  //    (antennas, legs, tags) lean and wobble with follow-through, settling when scrolling stops.
  //    data-wiggle children also kick it when the mouse brushes them.
  function scrollInertia() {
    for (const el of $$('[data-scroll-inertia]')) {
      let raf = 0, last = 0, y = scrollY, live = false
      let v = 0, a = 0, va = 0, b = 0, vb = 0, c = 0, vc = 0
      const paint = () => {
        el.style.setProperty('--lean-1', a.toFixed(3) + 'deg')
        el.style.setProperty('--lean-2', b.toFixed(3) + 'deg')
        el.style.setProperty('--lean-3', c.toFixed(3) + 'deg')
      }
      const tick = now => {
        const k = Math.min((now - last) / (1000 / 60), 2); last = now
        v *= 0.65 ** k
        va = (va + (v - a) * 0.22 * k) * 0.68 ** k; a += va * k
        vb = (vb + (a * 0.8 - b) * 0.14 * k) * 0.74 ** k; b += vb * k
        vc = (vc + (b * 0.78 - c) * 0.1 * k) * 0.78 ** k; c += vc * k
        const still = [v, a, va, b, vb, c, vc].every(n => Math.abs(n) < 0.01)
        if (still) { v = a = va = b = vb = c = vc = 0; raf = 0 } else raf = requestAnimationFrame(tick)
        paint()
      }
      const kick = imp => {
        if (calm.matches) return
        v = Math.max(-8, Math.min(8, v + imp))
        if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) }
      }
      kicks.set(el, kick)
      addEventListener('scroll', () => { const d = scrollY - y; y = scrollY; if (live && d) kick(-d * 0.14) }, { passive: true })
      onScreen(el, vis => { live = vis; y = scrollY })
      for (const w of el.querySelectorAll('[data-wiggle]')) {
        w.addEventListener('pointerenter', e => { if (mouse(e)) kick(e.movementY < 0 ? 7 : -7) })
      }
    }
  }

  // 5. Nav indicator: a pill slides under whichever link the mouse (or focus) is on.
  function navIndicator() {
    for (const nav of $$('[data-nav-indicator]')) {
      const move = el => {
        nav.style.setProperty('--ind-x', el.offsetLeft + 'px')
        nav.style.setProperty('--ind-w', el.offsetWidth + 'px')
        nav.classList.add('has-ind')
      }
      nav.addEventListener('pointerover', e => { const a = e.target.closest('a, button'); if (a && nav.contains(a)) move(a) })
      nav.addEventListener('focusin', e => move(e.target))
      nav.addEventListener('pointerleave', () => nav.classList.remove('has-ind'))
      nav.addEventListener('focusout', e => { if (!nav.contains(e.relatedTarget)) nav.classList.remove('has-ind') })
    }
  }

  // 6. Header fold: --fold goes 0 -> 1 over the first header-height of scroll; data-lined after 30px.
  function headerFold() {
    const h = document.querySelector('[data-header-fold]')
    if (!h) return
    let raf = 0
    const paint = () => {
      raf = 0
      h.style.setProperty('--fold', Math.min(scrollY / (h.offsetHeight || 72), 1).toFixed(3))
      h.toggleAttribute('data-lined', scrollY > 30)
    }
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(paint) }, { passive: true })
    paint()
  }

  // 7. Drag scroll: mouse-drag a horizontal scroller, it glides on with momentum; clicks after a drag are swallowed.
  function dragScroll() {
    for (const el of $$('[data-drag-scroll]')) {
      let id = null, x0 = 0, s0 = 0, v = 0, lastX = 0, lastT = 0, moved = false, raf = 0
      el.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'mouse' || e.button) return
        cancelAnimationFrame(raf); id = e.pointerId; x0 = lastX = e.clientX; s0 = el.scrollLeft; lastT = e.timeStamp; v = 0; moved = false
      })
      el.addEventListener('pointermove', e => {
        if (e.pointerId !== id) return
        const dx = e.clientX - x0
        if (!moved && Math.abs(dx) < 6) return
        if (!moved) { moved = true; el.setPointerCapture(id); el.classList.add('is-dragging') }
        el.scrollLeft = s0 - dx
        v = (lastX - e.clientX) / (e.timeStamp - lastT || 16); lastX = e.clientX; lastT = e.timeStamp
      })
      const end = () => {
        if (id === null) return
        id = null; el.classList.remove('is-dragging')
        if (!moved || calm.matches) return
        const glide = () => { el.scrollLeft += v * 16; v *= 0.94; if (Math.abs(v) > 0.02) raf = requestAnimationFrame(glide) }
        raf = requestAnimationFrame(glide)
      }
      el.addEventListener('pointerup', end)
      el.addEventListener('pointercancel', end)
      el.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false } }, true)
      el.addEventListener('dragstart', e => e.preventDefault())
    }
  }

  // 8. Copy: button[data-copy="#selector"] copies that element's text and flashes data-copied.
  function copy() {
    for (const btn of $$('[data-copy]')) {
      btn.addEventListener('click', async () => {
        if (btn.dataset.copied) return // a second click would save "Copied" as the label for good
        const src = document.querySelector(btn.dataset.copy)
        try { await navigator.clipboard.writeText(src?.innerText ?? '') } catch { return }
        btn.dataset.copied = 'true'
        const label = btn.textContent; btn.textContent = 'Copied'
        setTimeout(() => { delete btn.dataset.copied; btn.textContent = label }, 1600)
      })
    }
  }

  const init = () => { cursorFollow(); zap(); peek(); scrollInertia(); navIndicator(); headerFold(); dragScroll(); copy() }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init()
})()

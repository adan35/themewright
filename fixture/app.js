/* Fixture behaviour: theme picker, the app's own appearance toggle, motion pause,
   dialogs, drawer, menu, tabs, form validation, table selection + pagination, chart tooltip. */
(function () {
  var root = document.documentElement
  var $ = function (s, el) { return (el || document).querySelector(s) }
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)) }
  var store = {
    get: function (k) { try { return localStorage.getItem(k) } catch (e) { return null } },
    set: function (k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch (e) {} },
  }

  // ---- ThemeWright theme picker (manifest written by `themewright integrate --manifest themes.json`)
  var picker = $('[data-themewright-picker]')
  var motionBtn = $('#motion-toggle')
  var manifest = { storageKey: 'themewright.theme', motionKey: 'themewright.motion', themes: [] }
  function hasAmbientMotion() {
    return document.getAnimations().some(function (a) { return a.effect && a.effect.getTiming().iterations === Infinity && !(a.effect.target && a.effect.target.closest && a.effect.target.closest('.skeleton')) })
  }
  function syncMotionButton() {
    var paused = root.getAttribute('data-tw-motion') === 'paused'
    // Show the control only when the current theme has ambient motion (or it is paused).
    motionBtn.hidden = !(paused || hasAmbientMotion())
    motionBtn.setAttribute('aria-pressed', String(paused))
    motionBtn.setAttribute('aria-label', paused ? 'Resume background motion' : 'Pause background motion')
  }
  function applyTheme(id) {
    if (id) root.setAttribute('data-tw-theme', id)
    else root.removeAttribute('data-tw-theme')
    requestAnimationFrame(syncMotionButton)
  }
  fetch('themes.json').then(function (r) { return r.ok ? r.json() : manifest }).catch(function () { return manifest }).then(function (m) {
    manifest = m
    picker.innerHTML = '<option value="">Plain</option>' + m.themes.map(function (t) { return '<option value="' + t.id + '">' + t.name + '</option>' }).join('')
    picker.value = root.getAttribute('data-tw-theme') || ''
    syncMotionButton()
  })
  picker.addEventListener('change', function () {
    store.set(manifest.storageKey, picker.value || null)
    applyTheme(picker.value)
  })
  // ---- folding summary: in compact density the KPI cards fold to one line that still shows every number
  $('#summary-items').innerHTML = Array.prototype.map.call(document.querySelectorAll('.kpi'), function (k) { return '<span><span class="muted">' + k.querySelector('h2').textContent + '</span> <b>' + k.querySelector('.figure').textContent + '</b></span>' }).join('')
  var summaryBtn = $('#summary-toggle')
  function syncSummary() {
    var open = root.hasAttribute('data-summary-open')
    summaryBtn.setAttribute('aria-expanded', String(open))
    summaryBtn.querySelector('span').textContent = (open ? 'Hide' : 'Show') + ' key figures'
  }
  syncSummary()
  summaryBtn.addEventListener('click', function () {
    var open = !root.hasAttribute('data-summary-open')
    if (open) root.setAttribute('data-summary-open', '')
    else root.removeAttribute('data-summary-open')
    store.set('fixture.summaryOpen', open ? '1' : null)
    syncSummary()
  })
  var densityBtn = $('#density-toggle')
  densityBtn.setAttribute('aria-pressed', String(root.getAttribute('data-density') === 'compact'))
  densityBtn.addEventListener('click', function () {
    var compact = root.getAttribute('data-density') !== 'compact'
    if (compact) root.setAttribute('data-density', 'compact')
    else root.removeAttribute('data-density')
    densityBtn.setAttribute('aria-pressed', String(compact))
    store.set('fixture.density', compact ? 'compact' : null)
  })
  motionBtn.addEventListener('click', function () {
    var paused = root.getAttribute('data-tw-motion') !== 'paused'
    if (paused) root.setAttribute('data-tw-motion', 'paused')
    else root.removeAttribute('data-tw-motion')
    store.set(manifest.motionKey || 'themewright.motion', paused ? 'paused' : null)
    syncMotionButton()
  })
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) root.setAttribute('data-tw-hidden', '')
    else root.removeAttribute('data-tw-hidden')
  })

  // ---- the app's own light/dark (independent of ThemeWright)
  var appearanceBtn = $('#appearance-toggle')
  function syncAppearance() { appearanceBtn.setAttribute('aria-label', root.classList.contains('dark') ? 'Switch to light appearance' : 'Switch to dark appearance') }
  appearanceBtn.addEventListener('click', function () {
    var dark = !root.classList.contains('dark')
    root.classList.toggle('dark', dark)
    store.set('fixture.appearance', dark ? 'dark' : 'light')
    syncAppearance()
  })
  syncAppearance()

  // ---- navigation drawer under 1024px
  var sidebar = $('#sidebar'), navScrim = $('#nav-scrim'), menuToggle = $('#menu-toggle')
  function setNav(open) {
    sidebar.classList.toggle('open', open)
    navScrim.hidden = !open
    menuToggle.setAttribute('aria-expanded', String(open))
    if (open) $('a', sidebar).focus()
  }
  menuToggle.addEventListener('click', function () { setNav(!sidebar.classList.contains('open')) })
  navScrim.addEventListener('click', function () { setNav(false) })
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sidebar.classList.contains('open')) { setNav(false); menuToggle.focus() } })

  // ---- dialogs (native <dialog>: focus trap, Esc, focus return)
  function wireDialog(btnSel, dlgSel) {
    var btn = $(btnSel), dlg = $(dlgSel)
    btn.addEventListener('click', function () { dlg.showModal() })
    dlg.addEventListener('close', function () {
      btn.focus()
      if (dlg.returnValue === 'ok' || dlg.returnValue === 'apply') toast(dlg.returnValue === 'ok' ? 'Draft invoice created' : 'Filters applied')
    })
  }
  wireDialog('#open-dialog', '#invoice-dialog')
  wireDialog('#open-drawer', '#filter-drawer')

  // ---- toasts
  function toast(text) {
    var t = document.createElement('div')
    t.className = 'toast'
    t.innerHTML = '<svg class="t-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg><div><strong></strong><span class="muted">Just now</span></div>'
    $('strong', t).textContent = text
    $('#toasts').appendChild(t)
    setTimeout(function () { t.remove() }, 4000)
  }
  $('#retry').addEventListener('click', function () { toast('Stock alerts reloaded') })

  // ---- tabs and segmented controls (arrow keys)
  $$('[role=tablist]').forEach(function (list) {
    var tabs = $$('[role=tab]', list)
    function select(t) {
      tabs.forEach(function (x) { x.setAttribute('aria-selected', String(x === t)); x.tabIndex = x === t ? 0 : -1 })
      t.focus()
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t) })
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') select(tabs[(i + 1) % tabs.length])
        if (e.key === 'ArrowLeft') select(tabs[(i - 1 + tabs.length) % tabs.length])
      })
    })
  })
  $$('.seg[role=group]').forEach(function (g) {
    $$('button', g).forEach(function (b) { b.addEventListener('click', function () { $$('button', g).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)) }) }) })
  })

  // ---- form validation
  var form = $('#customer-form')
  form.addEventListener('submit', function (e) {
    e.preventDefault()
    var ok = true
    ;[['#f-name', 'Enter the customer’s name.'], ['#f-email', 'Enter an email like name@example.com.']].forEach(function (p) {
      var f = $(p[0]), msg = $('#' + f.getAttribute('aria-describedby'))
      msg.dataset.help = msg.dataset.help || msg.textContent
      var bad = !f.value.trim() || (f.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.value))
      f.setAttribute('aria-invalid', String(bad))
      msg.textContent = bad ? p[1] : msg.dataset.help
      if (bad && ok) { f.focus(); ok = false }
    })
    if (ok) { toast('Customer saved'); form.reset() }
  })

  // ---- table with selection, row menu, pagination
  var customers = ['Amna Traders', 'Bilal Medical Store', 'City Pharmacy (Gulberg branch, Lahore)', 'Dawood & Sons', 'Evergreen Clinic', 'Fatima Hospital Supplies', 'Green Leaf Organics', 'Hassan Bros', 'Iqbal Wholesale', 'Javed Electronics', 'Khan General Store', 'Lahore Dental Care']
  var statuses = ['paid', 'due', 'overdue', 'paid', 'paid', 'due']
  var rows = customers.map(function (c, i) { return { id: 'INV-' + (20431 + i), customer: c, date: (i % 28 + 1) + ' Oct 2026', status: statuses[i % statuses.length], amount: ((i * 7919) % 90000 + 1250.5).toLocaleString('en-US', { minimumFractionDigits: 2 }) } })
  var page = 0, per = 5, menu = $('#row-menu'), menuFor = null
  function render() {
    var q = $('#t-filter').value.toLowerCase()
    var list = rows.filter(function (r) { return !q || (r.id + r.customer).toLowerCase().indexOf(q) !== -1 })
    var pages = Math.max(1, Math.ceil(list.length / per))
    page = Math.min(page, pages - 1)
    var tb = $('#invoice-rows')
    tb.innerHTML = ''
    if (!list.length) { tb.innerHTML = '<tr><td colspan="7" class="muted" style="height:96px;text-align:center">No invoices match “' + q.replace(/[<&"]/g, '') + '”.</td></tr>' }
    list.slice(page * per, page * per + per).forEach(function (r) {
      var tr = document.createElement('tr')
      tr.setAttribute('aria-selected', 'false')
      tr.innerHTML = '<td class="check"><label class="hit"><input type="checkbox" aria-label="Select ' + r.id + '"></label></td><td class="inv"><strong>' + r.id + '</strong></td><td data-label="Customer"></td><td data-label="Date">' + r.date + '</td><td data-label="Status"><span class="badge ' + r.status + '">' + r.status[0].toUpperCase() + r.status.slice(1) + '</span></td><td class="num">' + r.amount + '</td><td class="actions"><button class="btn btn-ghost btn-sm icon-only row-action" aria-haspopup="menu" aria-label="Actions for ' + r.id + '"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg></button></td>'
      tr.children[2].textContent = r.customer
      $('input', tr).addEventListener('change', function (e) { tr.setAttribute('aria-selected', String(e.target.checked)) })
      $('.row-action', tr).addEventListener('click', function (e) { openMenu(e.currentTarget) })
      tb.appendChild(tr)
    })
    $('#pager-info').textContent = list.length ? 'Showing ' + (page * per + 1) + '–' + Math.min(list.length, page * per + per) + ' of ' + list.length : ''
    var pb = $('#pager-buttons')
    pb.innerHTML = ''
    function pbtn(label, target, opts) {
      var b = document.createElement('button')
      b.className = 'btn btn-sm ' + (target === page && !(opts && opts.icon) ? 'btn-primary' : 'btn-secondary') + (opts && opts.icon ? ' icon-only' : '')
      b.textContent = label
      if (opts && opts.aria) b.setAttribute('aria-label', opts.aria)
      if (target === page && !(opts && opts.icon)) b.setAttribute('aria-current', 'page')
      b.disabled = target < 0 || target >= pages
      b.addEventListener('click', function () { page = target; render() })
      pb.appendChild(b)
    }
    pbtn('‹', page - 1, { icon: true, aria: 'Previous page' })
    for (var i = 0; i < pages; i++) pbtn(String(i + 1), i, { aria: 'Page ' + (i + 1) })
    pbtn('›', page + 1, { icon: true, aria: 'Next page' })
  }
  $('#t-filter').addEventListener('input', function () { page = 0; render() })
  $('#select-all').addEventListener('change', function (e) { $$('#invoice-rows input').forEach(function (c) { c.checked = e.target.checked; c.dispatchEvent(new Event('change')) }) })
  function openMenu(btn) {
    var r = btn.getBoundingClientRect()
    menu.hidden = false
    menu.style.top = (window.scrollY + r.bottom + 6) + 'px'
    menu.style.left = Math.max(8, Math.min(window.scrollX + r.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 8)) + 'px'
    menuFor = btn
    btn.setAttribute('aria-expanded', 'true')
    $('button', menu).focus()
  }
  function closeMenu(focus) {
    if (menu.hidden) return
    menu.hidden = true
    menuFor.setAttribute('aria-expanded', 'false')
    if (focus) menuFor.focus()
  }
  menu.addEventListener('keydown', function (e) {
    var items = $$('[role=menuitem]', menu), i = items.indexOf(document.activeElement)
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus() }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus() }
    if (e.key === 'Escape' || e.key === 'Tab') closeMenu(e.key === 'Escape')
  })
  menu.addEventListener('click', function (e) { if (e.target.matches('[role=menuitem]')) { toast(e.target.textContent + ' — ' + menuFor.getAttribute('aria-label').replace('Actions for ', '')); closeMenu(true) } })
  document.addEventListener('click', function (e) { if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('.row-action')) closeMenu(false) })
  render()

  // ---- chart (SVG, keyboard-focusable bars with tooltip)
  var days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], a = [182, 154, 201, 176, 248, 312, 129], b = [160, 171, 188, 150, 230, 280, 141]
  var W, H, bw, pad = { l: 40, r: 8, t: 8, b: 28 }, max = 350
  var chart = $('#chart'), tip = $('#chart-tip')
  var x = function (i) { return pad.l + i * bw }
  var y = function (v) { return pad.t + (H - pad.t - pad.b) * (1 - v / max) }
  // Drawn at the size it is shown at: a stretched viewBox squashes the axis labels.
  function draw() {
    W = chart.clientWidth; H = chart.clientHeight; bw = (W - pad.l - pad.r) / days.length
    if (bw <= 0) return
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="false"><g class="grid">'
    ;[0, 100, 200, 300].forEach(function (v) { svg += '<line x1="' + pad.l + '" x2="' + (W - pad.r) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>' })
    svg += '</g><g class="axis">'
    ;[0, 100, 200, 300].forEach(function (v) { svg += '<text x="' + (pad.l - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + 'k</text>' })
    days.forEach(function (d, i) { svg += '<text x="' + (x(i) + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + d + '</text>' })
    svg += '</g>'
    days.forEach(function (d, i) {
      var w = bw * 0.32
      svg += '<rect class="bar2" x="' + (x(i) + bw * 0.16) + '" y="' + y(b[i]) + '" width="' + w + '" height="' + (y(0) - y(b[i])) + '" rx="3" data-tip="' + d + ' last week: ' + b[i] + ',000.00"/>'
      svg += '<rect class="bar1" x="' + (x(i) + bw * 0.52) + '" y="' + y(a[i]) + '" width="' + w + '" height="' + (y(0) - y(a[i])) + '" rx="3" data-tip="' + d + ' this week: ' + a[i] + ',000.00"/>'
    })
    svg += '</svg>'
    chart.innerHTML = svg
    $$('rect', chart).forEach(function (el) {
      el.addEventListener('mouseenter', function () { showTip(el) })
      el.addEventListener('mouseleave', function () { tip.hidden = true })
    })
  }
  $('#chart-rows').innerHTML = days.map(function (d, i) { return '<tr><td>' + d + '</td><td class="num">' + a[i] + ',000.00</td><td class="num">' + b[i] + ',000.00</td></tr>' }).join('')
  function showTip(el) {
    var r = el.getBoundingClientRect(), c = chart.parentElement.getBoundingClientRect()
    tip.textContent = el.getAttribute('data-tip')
    tip.hidden = false
    tip.style.left = Math.max(8, Math.min(r.left - c.left - 40, c.width - tip.offsetWidth - 8)) + 'px'
    tip.style.top = (r.top - c.top - tip.offsetHeight - 8) + 'px'
  }
  chart.parentElement.style.position = 'relative'
  new ResizeObserver(draw).observe(chart)
})()

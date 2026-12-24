// One registry for every shortcut in an app: matching, clashes, user changes, visible chips and a cheat sheet.
// No dependencies. The functions above createKeys() are pure, so a server can validate stored keys with the same code.

const NAMES = { esc: 'Escape', escape: 'Escape', enter: 'Enter', tab: 'Tab', space: 'Space', del: 'Delete', delete: 'Delete', backspace: 'Backspace', home: 'Home', end: 'End', pgup: 'PageUp', pageup: 'PageUp', pgdn: 'PageDown', pagedown: 'PageDown', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowleft: 'ArrowLeft', arrowright: 'ArrowRight' }
/** Keys the browser or the system owns: a page cannot count on receiving them. */
const RESERVED = new Set(['Mod+W', 'Mod+T', 'Mod+N', 'Mod+L', 'Mod+Shift+T', 'Mod+Shift+N', 'Mod+Shift+I', 'Mod+Tab', 'Alt+D', 'Alt+F4', 'F5', 'F6', 'F11', 'F12'])
const EDITING = new Set(['Mod+A', 'Mod+C', 'Mod+V', 'Mod+X', 'Mod+Z', 'Mod+Y', 'Mod+Shift+Z'])

/** 'ctrl+shift+k' -> 'Mod+Shift+K'. Grammar: [Mod+][Alt+][Shift+]Key. Throws on anything it cannot express. */
export function normalize(combo) {
  const parts = String(combo).trim().split(/\s*\+\s*/)
  const key = parts.pop()
  const mods = new Set(parts.map((p) => ({ mod: 'Mod', ctrl: 'Mod', cmd: 'Mod', '⌘': 'Mod', alt: 'Alt', option: 'Alt', shift: 'Shift' })[p.toLowerCase()] ?? p))
  if ([...mods].some((m) => !['Mod', 'Alt', 'Shift'].includes(m)) || mods.size !== parts.length) throw new Error(`cannot read the shortcut "${combo}"`)
  const name = NAMES[key.toLowerCase()] ?? (/^f([1-9]|1[0-2])$/i.test(key) || [...key].length === 1 ? key.toUpperCase() : null)
  if (!name || name === ' ') throw new Error(`cannot read the shortcut "${combo}"`)
  // Shift is already part of a symbol such as "?": nobody types Shift+?, and layouts differ.
  if (mods.has('Shift') && [...name].length === 1 && !/[A-Z0-9]/.test(name)) mods.delete('Shift')
  return [...['Mod', 'Alt', 'Shift'].filter((m) => mods.has(m)), name].join('+')
}

/** The combo a keydown event stands for, or null for a bare modifier, a dead key, typing through an IME or AltGr. */
export function comboOf(e, mac = false) {
  if (e.isComposing || ['Dead', 'Process', 'Unidentified', 'Control', 'Shift', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return null
  if (e.getModifierState?.('AltGraph')) return null
  if (mac ? e.ctrlKey : e.metaKey) return null // Control on a Mac and the Windows key are the system's
  const mod = mac ? e.metaKey : e.ctrlKey
  // With Alt held a Mac reports the typed symbol ("ñ"): read the physical key instead.
  if (e.key === '+') return null // the separator of the grammar
  const key = e.key === ' ' ? 'Space' : e.altKey && /^(Key[A-Z]|Digit\d)$/.test(e.code ?? '') ? e.code.at(-1) : e.key
  try { return normalize([mod && 'Mod', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean).concat(key).join('+')) } catch { return null }
}

/** For people: 'Mod+Shift+K' -> 'Ctrl+Shift+K', or '⇧⌘K' on a Mac. */
export function show(combo, mac = false) {
  if (!combo) return ''
  const small = { Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', PageUp: 'PgUp', PageDown: 'PgDn', Delete: 'Del' }
  const parts = combo.split('+'), key = small[parts.at(-1)] ?? parts.at(-1)
  if (!mac) return [...parts.slice(0, -1).map((p) => (p === 'Mod' ? 'Ctrl' : p)), key].join('+')
  return ['Alt', 'Shift', 'Mod'].filter((m) => parts.includes(m)).map((m) => ({ Alt: '⌥', Shift: '⇧', Mod: '⌘' })[m]).join('') + key
}

const overlap = (a, b) => a === 'app' || b === 'app' || a === b
/**
 * Defaults plus what the user changed. A later action marked `yields` steps back when a user already gave its key away.
 * @param {{ id: string, context?: string, combo?: string|null|{ mac?: string|null, other?: string|null }, yields?: boolean }[]} actions
 * @param {Record<string, string|null>} overrides
 */
export function effective(actions, overrides = {}, mac = false) {
  const fallback = (a) => { const c = a.combo && typeof a.combo === 'object' ? a.combo[mac ? 'mac' : 'other'] : a.combo; return c ? normalize(c) : null }
  const map = new Map(actions.map((a) => [a.id, a.id in overrides ? (overrides[a.id] ? normalize(overrides[a.id]) : null) : fallback(a)]))
  for (const a of actions) {
    if (!a.yields || a.id in overrides || !map.get(a.id)) continue
    if (actions.some((b) => b.id !== a.id && b.id in overrides && map.get(b.id) === map.get(a.id) && overlap(a.context ?? 'app', b.context ?? 'app'))) map.set(a.id, null)
  }
  return map
}

/** What is wrong with a key map: [{ kind: 'clash' | 'reserved' | 'editing' | 'letter', ids, combo }]. Empty is good. */
export function problems(actions, overrides = {}, mac = false) {
  const map = effective(actions, overrides, mac), out = []
  actions.forEach((a, i) => {
    const combo = map.get(a.id)
    if (!combo) return
    if (RESERVED.has(combo)) out.push({ kind: 'reserved', ids: [a.id], combo })
    if (EDITING.has(combo)) out.push({ kind: 'editing', ids: [a.id], combo })
    if (/^[A-Z0-9]$/.test(combo) && (a.context ?? 'app') === 'app') out.push({ kind: 'letter', ids: [a.id], combo })
    for (const b of actions.slice(i + 1)) if (map.get(b.id) === combo && overlap(a.context ?? 'app', b.context ?? 'app')) out.push({ kind: 'clash', ids: [a.id, b.id], combo })
  })
  return out
}

const TEXT = 'input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=range], [type=color], [type=file]), textarea, select, [contenteditable]:not([contenteditable=false])'
/** May this combo act while the cursor is in a text box? Typing always wins: only Mod/Alt combos and F-keys may. */
export const allowedInText = (combo) => (/^(Mod|Alt)\+/.test(combo) && !EDITING.has(combo)) || /^F\d+$/.test(combo) || combo === 'Escape'

/**
 * createKeys({ actions, load, store }) where an action is
 *   { id, label, group, context: 'app', combo: 'Mod+K', run(event) {}, when() {}, repeat: false }
 * `run` returning false lets the key through. `context` is live while an element with data-keys="<context>" holds the
 * focus or is marked data-keys-on; 'app' is always live, except under an open dialog that has a context of its own.
 */
export function createKeys({ actions, load = () => ({}), store = () => {}, mac = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? ''), root = document }) {
  let overrides = { ...load() }
  let map = effective(actions, overrides, mac)
  const life = new AbortController()
  const live = () => {
    const dialog = [...root.querySelectorAll('dialog:modal')].pop()
    const from = root.activeElement?.closest?.('[data-keys]')
    const on = new Set([...(dialog ?? root).querySelectorAll('[data-keys-on]')].map((el) => el.dataset.keys))
    for (let el = from; el; el = el.parentElement?.closest('[data-keys]')) on.add(el.dataset.keys)
    if (dialog?.dataset.keys) on.add(dialog.dataset.keys)
    else if (!dialog) on.add('app')
    return on
  }
  const onKey = (e) => {
    if (e.defaultPrevented) return
    const combo = comboOf(e, mac)
    if (!combo || (e.target.closest?.(TEXT) && !allowedInText(combo))) return
    const contexts = live()
    // The nearest context first: a list's own Enter beats the page's.
    const hit = actions.filter((a) => map.get(a.id) === combo && contexts.has(a.context ?? 'app') && (a.when?.() ?? true)).sort((a, b) => (a.context ?? 'app') === 'app' ? 1 : (b.context ?? 'app') === 'app' ? -1 : 0)[0]
    if (!hit || (e.repeat && !hit.repeat)) { if (hit) e.preventDefault(); return }
    if (hit.run(e) !== false) e.preventDefault()
  }
  /** Writes the current key onto every [data-key="<id>"]: a chip people can see and aria-keyshortcuts for the rest. */
  const paint = (scope = root) => {
    for (const el of scope.querySelectorAll('[data-key]')) {
      const combo = map.get(el.dataset.key)
      combo ? el.setAttribute('data-key-chip', show(combo, mac)) : el.removeAttribute('data-key-chip')
      combo ? el.setAttribute('aria-keyshortcuts', combo.replace('Mod', mac ? 'Meta' : 'Control')) : el.removeAttribute('aria-keyshortcuts')
    }
  }
  root.addEventListener('keydown', onKey, { signal: life.signal })
  // Compact screens hide the chips; holding Ctrl or ⌘ for a moment shows them all.
  let hint
  const html = root.documentElement
  const calm = () => { clearTimeout(hint); html.removeAttribute('data-keys-hint') }
  root.addEventListener('keydown', (e) => { clearTimeout(hint); if (e.key === (mac ? 'Meta' : 'Control') && !e.repeat) hint = setTimeout(() => html.setAttribute('data-keys-hint', ''), 500); else if (e.key !== (mac ? 'Meta' : 'Control')) calm() }, { signal: life.signal })
  root.addEventListener('keyup', calm, { signal: life.signal })
  globalThis.addEventListener?.('blur', calm, { signal: life.signal })
  paint()

  const set = (id, combo) => {
    if (!actions.some((a) => a.id === id)) throw new Error(`no action "${id}"`)
    const next = { ...overrides }
    if (combo === undefined) delete next[id]
    else next[id] = combo === null ? null : normalize(combo)
    const wrong = problems(actions, next, mac).filter((p) => p.ids.includes(id))
    if (wrong.length) return wrong // nothing is stored until the user has solved it
    overrides = next
    map = effective(actions, overrides, mac)
    store(overrides)
    paint()
    return []
  }
  return {
    /** The key of an action as people read it. */
    key: (id) => show(map.get(id), mac),
    paint,
    /** set(id, 'Alt+N') changes a key, set(id, null) removes it, set(id) goes back to the default. Returns problems; [] = stored. */
    set,
    reset: () => { overrides = {}; map = effective(actions, overrides, mac); store(overrides); paint() },
    /** Press-to-record for a settings screen: resolves with the next combo, or null after Escape. */
    record: (el) => new Promise((resolve) => {
      const done = new AbortController()
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') { done.abort(); resolve(null); return }
        e.preventDefault(); e.stopPropagation()
        const combo = comboOf(e, mac)
        if (combo) { done.abort(); resolve(combo === 'Escape' ? null : combo) }
      }, { capture: true, signal: done.signal })
      el.addEventListener('blur', () => { done.abort(); resolve(null) }, { signal: done.signal })
    }),
    /** What to list on a cheat sheet or in a command palette, with what works right now marked. */
    list: () => { const on = live(); return actions.filter((a) => map.get(a.id)).map((a) => ({ id: a.id, label: a.label, group: a.group ?? '', keys: show(map.get(a.id), mac), live: on.has(a.context ?? 'app') && (a.when?.() ?? true), run: () => a.run() })) },
    /** Opens a searchable cheat sheet. Bind it to "?" with an action of your own. */
    sheet() {
      const items = this.list(), el = (tag, props, ...kids) => { const n = Object.assign(root.createElement(tag), props); n.append(...kids); return n }
      const search = el('input', { type: 'search', placeholder: 'Search keys', ariaLabel: 'Search keys' }), body = el('div', { className: 'keys-body' })
      const dialog = el('dialog', { className: 'keys-sheet', ariaLabel: 'Keyboard shortcuts' }, search, body)
      const draw = () => {
        const q = search.value.trim().toLowerCase(), groups = new Map()
        for (const i of items) if (`${i.label} ${i.keys} ${i.group}`.toLowerCase().includes(q)) groups.set(i.group, [...(groups.get(i.group) ?? []), i])
        body.replaceChildren(...[...groups].map(([name, list]) => el('section', {}, el('h2', { textContent: name || 'Everywhere' }), el('dl', {}, ...list.map((i) => el('div', { className: i.live ? '' : 'is-elsewhere' }, el('dt', { textContent: i.label }), el('dd', {}, el('kbd', { textContent: i.keys }))))))))
        if (!groups.size) body.append(el('p', { textContent: 'No key for that.' }))
      }
      search.addEventListener('input', draw)
      dialog.addEventListener('click', (e) => e.target === dialog && dialog.close())
      dialog.addEventListener('close', () => dialog.remove())
      root.body.append(dialog)
      draw()
      dialog.showModal()
      return dialog
    },
    destroy: () => { calm(); life.abort() },
  }
}

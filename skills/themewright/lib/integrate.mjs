// Deterministic, idempotent integration helpers for the "attribute on <html>" adapter:
// <html data-tw-theme="<id>"> selects the theme; light/dark stays the app's own concern.
// Every write goes between ThemeWright markers and is replaced in place, so a
// repeated run never duplicates a boot script, stylesheet link, import or state entry.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'

export const STORAGE_KEY = 'themewright.theme'
export const MOTION_KEY = 'themewright.motion'

const MARK = {
  html: (name) => [`<!-- themewright:${name} -->`, `<!-- /themewright:${name} -->`],
  css: (name) => [`/* themewright:${name} */`, `/* /themewright:${name} */`],
}

/** Replaces the marked block in `text`, or inserts it before `anchor` (or at the end). */
export function upsertBlock(text, [open, close], body, anchor) {
  const block = `${open}\n${body}\n${close}`
  const start = text.indexOf(open)
  if (start !== -1) {
    const end = text.indexOf(close, start)
    if (end === -1) throw new Error(`unterminated ThemeWright block ${open}`)
    return text.slice(0, start) + block + text.slice(end + close.length)
  }
  const at = anchor ? text.indexOf(anchor) : -1
  return at === -1 ? `${text.replace(/\s*$/, '')}\n${block}\n` : `${text.slice(0, at)}${block}\n${text.slice(at)}`
}

/**
 * First-paint boot script. Applies the saved theme class before CSS paints.
 * - Never writes storage: an existing user's saved choice (or "no theme") is left alone.
 * - `initial` is shown only when nothing was ever saved (new installs); 'none' = plain.
 */
export function bootScript({ themes, initial = 'none', storageKey = STORAGE_KEY, motionKey = MOTION_KEY }) {
  const list = JSON.stringify(themes)
  return `<script>
  /* ThemeWright boot: generated, edit with \`themewright integrate\` */
  (function () {
    var root = document.documentElement, themes = ${list}, saved = null, motion = null
    try { saved = localStorage.getItem(${JSON.stringify(storageKey)}); motion = localStorage.getItem(${JSON.stringify(motionKey)}) } catch (e) {}
    var pick = saved === null ? ${JSON.stringify(initial === 'none' ? null : initial)} : saved
    if (pick && themes.indexOf(pick) !== -1) root.setAttribute('data-tw-theme', pick)
    if (motion === 'paused') root.setAttribute('data-tw-motion', 'paused')
    // Low-power devices: themes drop costly effects (blur, large shadows) under [data-tw-lite].
    if ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 2) root.setAttribute('data-tw-lite', '')
  })()
</script>`
}

/**
 * Integrates `themes` into a project. Options:
 *  projectDir, themes (ids), html (path to index.html), cssHrefs (id -> href, link tags) or
 *  cssEntry (path to a CSS entry file) + cssImports (id -> import path), manifest (path for a JSON theme list),
 *  registry (for display names), initial ('none' | id).
 * Installed themes from earlier runs are kept (union), unless `remove` lists them.
 */
export function integrate(opts) {
  const { projectDir, registry, html, cssEntry, manifest, initial = 'none', remove = [] } = opts
  const stateFile = join(projectDir, '.themewright', 'state.json')
  const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : { version: 1, installed: [] }
  const installed = [...new Set([...state.installed, ...opts.themes])].filter((id) => !remove.includes(id)).sort()
  for (const id of installed) if (!registry.themes.has(id)) throw new Error(`unknown theme "${id}"`)
  if (initial !== 'none' && !installed.includes(initial)) throw new Error(`initial theme "${initial}" is not installed`)
  const written = []
  const edit = (path, fn) => {
    const before = existsSync(path) ? readFileSync(path, 'utf8') : ''
    const after = fn(before)
    if (after !== before) {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, after)
      written.push(path)
    }
  }
  const href = opts.cssHref ?? ((id) => `themes/${id}.css`)
  if (html) {
    edit(html, (t) => upsertBlock(t, MARK.html('boot'), bootScript({ themes: installed, initial, storageKey: opts.storageKey }), '</head>'))
    if (!cssEntry) edit(html, (t) => upsertBlock(t, MARK.html('styles'), installed.map((id) => `<link rel="stylesheet" href="${href(id)}" data-themewright="${id}">`).join('\n'), '</head>'))
  }
  if (cssEntry) {
    const imp = opts.cssImport ?? ((id) => `./themes/${id}.css`)
    edit(cssEntry, (t) => upsertBlock(t, MARK.css('imports'), installed.map((id) => `@import '${imp(id)}';`).join('\n')))
  }
  if (manifest) {
    const list = installed.map((id) => ({ id, name: registry.themes.get(id).name }))
    edit(manifest, () => JSON.stringify({ storageKey: opts.storageKey ?? STORAGE_KEY, motionKey: MOTION_KEY, themes: list }, null, 2) + '\n')
  }
  edit(stateFile, () => JSON.stringify({ ...state, version: 1, installed, initial }, null, 2) + '\n')
  return { installed, written }
}

export function installedThemes(projectDir) {
  const f = join(projectDir, '.themewright', 'state.json')
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).installed : []
}

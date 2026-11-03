// Theme registry: discovers theme.json files, validates them against the
// versioned theme contract, and resolves names/aliases to stable ids.
// Adding a theme = adding a directory. Nothing here lists theme names.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const TOOLKIT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const BUILTIN_THEMES_DIR = join(TOOLKIT_ROOT, 'themes')
export const SUPPORTED_CONTRACT_VERSIONS = [1]

const ID_RE = /^[a-z][a-z0-9-]{1,31}$/
const SEMVER_RE = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/
const PLACEHOLDER_RE = /\bTODO\b|<fill[^>]*>/i

// Every field a theme must define, with the check applied to it.
const str = (v) => typeof v === 'string' && v.trim().length > 0
const strList = (v) => Array.isArray(v) && v.length > 0 && v.every(str)
const obj = (keys) => (v) => v && typeof v === 'object' && keys.every((k) => str(v[k]) || strList(v[k]))
export const REQUIRED_FIELDS = {
  contract: (v) => Number.isInteger(v),
  id: (v) => str(v),
  name: str,
  version: (v) => str(v) && SEMVER_RE.test(v),
  aliases: (v) => Array.isArray(v) && v.every(str),
  intent: str,
  characteristics: strList,
  tokens: obj(['palette', 'semantic', 'surfaces']),
  typography: obj(['display', 'body', 'numerals']),
  geometry: obj(['radius', 'border', 'controlHeights', 'elevation']),
  components: obj(['buttons', 'inputs', 'tables', 'charts', 'overlays', 'navigation']),
  states: obj(['hover', 'pressed', 'focus', 'selected', 'disabled', 'error']),
  appearance: obj(['strategy', 'light', 'dark']),
  motion: obj(['default', 'reduced']),
  accessibility: obj(['contrast', 'fallbacks', 'forcedColors']),
  performance: strList,
  antiPatterns: strList,
  acceptance: strList,
  evals: strList,
  spec: str,
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

/** Lists theme.json paths under a themes directory (one level: <dir>/<id>/theme.json). */
function themeFiles(dir) {
  if (!dir || !existsSync(dir)) return []
  return readdirSync(dir)
    .map((name) => join(dir, name, 'theme.json'))
    .filter((f) => existsSync(f) && statSync(f).isFile())
    .sort()
}

/** Validates one theme object. Returns a list of problems (empty = valid). */
export function validateTheme(theme, { dir } = {}) {
  const problems = []
  if (!theme || typeof theme !== 'object') return ['theme.json is not an object']
  for (const [field, ok] of Object.entries(REQUIRED_FIELDS)) {
    if (theme[field] === undefined) problems.push(`missing field "${field}"`)
    else if (!ok(theme[field])) problems.push(`invalid field "${field}"`)
  }
  if (Number.isInteger(theme.contract) && !SUPPORTED_CONTRACT_VERSIONS.includes(theme.contract)) {
    problems.push(`unsupported contract version ${theme.contract} (supported: ${SUPPORTED_CONTRACT_VERSIONS.join(', ')})`)
  }
  if (typeof theme.id === 'string' && !ID_RE.test(theme.id)) {
    problems.push(`invalid id "${theme.id}" (lowercase letters, digits, hyphens; 2-32 chars; starts with a letter)`)
  }
  if (dir && typeof theme.spec === 'string') {
    if (!existsSync(join(dir, theme.spec))) problems.push(`broken reference: spec "${theme.spec}" not found`)
    else if (PLACEHOLDER_RE.test(readFileSync(join(dir, theme.spec), 'utf8'))) problems.push(`spec "${theme.spec}" still has TODO placeholders`)
  }
  for (const ref of theme.references ?? []) {
    if (dir && !existsSync(join(dir, ref))) problems.push(`broken reference: "${ref}" not found`)
  }
  if (PLACEHOLDER_RE.test(JSON.stringify(theme))) problems.push('theme.json still has TODO placeholders')
  return problems
}

/**
 * Loads built-in themes plus any project themes (<project>/.themewright/themes).
 * Returns { themes: Map(id -> theme), problems: [{file, problem}] }.
 * Invalid themes are reported and left out; collisions are reported and the later one is left out.
 */
export function loadRegistry({ projectDir, builtinDir = BUILTIN_THEMES_DIR } = {}) {
  const themes = new Map()
  const names = new Map() // lowercased id/alias/name -> id
  const problems = []
  const sources = [
    ...themeFiles(builtinDir).map((f) => ({ f, origin: 'builtin' })),
    ...themeFiles(projectDir && join(projectDir, '.themewright', 'themes')).map((f) => ({ f, origin: 'project' })),
  ]
  for (const { f, origin } of sources) {
    let theme
    try {
      theme = readJson(f)
    } catch (e) {
      problems.push({ file: f, problem: `unreadable JSON: ${e.message}` })
      continue
    }
    const errs = validateTheme(theme, { dir: dirname(f) })
    if (errs.length) {
      errs.forEach((problem) => problems.push({ file: f, problem }))
      continue
    }
    const keys = [theme.id, theme.name, ...theme.aliases].map(normalizeName)
    const clash = [...new Set(keys)].find((k) => names.has(k))
    if (clash) {
      problems.push({ file: f, problem: `name/alias collision: "${clash}" already belongs to theme "${names.get(clash)}"` })
      continue
    }
    keys.forEach((k) => names.set(k, theme.id))
    themes.set(theme.id, { ...theme, origin, dir: dirname(f) })
  }
  return { themes, names, problems }
}

export function normalizeName(s) {
  return String(s).toLowerCase().replace(/[\s_/]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '')
}

/** Resolves a user-facing name or alias to a theme id, or null. */
export function resolveThemeName(registry, name) {
  return registry.names.get(normalizeName(name)) ?? null
}

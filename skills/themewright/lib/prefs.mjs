// Preference memory with explicit boundaries.
// Layers, weakest first: toolkit defaults < personal (~/.config/themewright) < project (<project>/.themewright).
// Within a layer, explicit records beat inferred ones; theme/component-scoped records apply only to that scope.
// Records are never deleted silently: setting a key supersedes the previous record (kept for history).
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { homedir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { TOOLKIT_ROOT } from './registry.mjs'

export const PREFS_VERSION = 1

export function personalPrefsFile(env = process.env) {
  const base = env.THEMEWRIGHT_HOME || join(env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'themewright')
  return join(base, 'preferences.json')
}
export const projectPrefsFile = (projectDir) => join(projectDir, '.themewright', 'preferences.json')
export const defaultsFile = () => join(TOOLKIT_ROOT, 'presets', 'defaults.json')

function load(file) {
  if (!existsSync(file)) return { version: PREFS_VERSION, records: [] }
  const data = JSON.parse(readFileSync(file, 'utf8'))
  if (data.version !== PREFS_VERSION) throw new Error(`${file}: unsupported preferences version ${data.version}`)
  return data
}
function save(file, data) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
}

const sameScope = (a, b) => a.key === b.key && (a.theme ?? null) === (b.theme ?? null) && (a.component ?? null) === (b.component ?? null)
const active = (records) => records.filter((r) => !r.supersededBy)

function fileFor(level, { projectDir, env }) {
  if (level === 'personal') return personalPrefsFile(env)
  if (level === 'project') {
    if (!projectDir) throw new Error('project preferences need --project <dir>')
    return projectPrefsFile(projectDir)
  }
  throw new Error(`unknown preference level "${level}" (personal | project)`)
}

/** Adds a record; an older active record with the same key and scope is superseded, not lost. */
export function setPreference({ key, value, level = 'project', theme = null, component = null, explicit = true, source = 'user', now = new Date() }, ctx) {
  if (!key || value === undefined || value === '') throw new Error('a preference needs a key and a value')
  const file = fileFor(level, ctx)
  const data = load(file)
  const record = { id: randomUUID(), key, value, level, theme, component, explicit, source, createdAt: now.toISOString(), supersedes: null }
  const prev = active(data.records).find((r) => sameScope(r, record))
  if (prev) {
    // An inferred guess never replaces an explicit choice.
    if (prev.explicit && !explicit) return { record: null, skipped: `explicit preference ${prev.id} kept; inference not recorded` }
    prev.supersededBy = record.id
    record.supersedes = prev.id
  }
  data.records.push(record)
  save(file, data)
  return { record, file }
}

/** Forgets (removes) active records matching key [+ scope]. Returns how many. */
export function forgetPreference({ key, level = 'project', theme, component }, ctx) {
  const file = fileFor(level, ctx)
  const data = load(file)
  const match = (r) => r.key === key && (theme === undefined || (r.theme ?? null) === theme) && (component === undefined || (r.component ?? null) === component)
  const gone = data.records.filter(match)
  data.records = data.records.filter((r) => !match(r))
  save(file, data)
  return gone.length
}

/** Deletes a whole layer's preference file. */
export function resetPreferences(level, ctx) {
  const file = fileFor(level, ctx)
  if (existsSync(file)) rmSync(file)
  return file
}

/** Imports a preset (e.g. presets/creator.json) into the personal or project layer. */
export function importPreset(presetFile, level, ctx) {
  const preset = JSON.parse(readFileSync(presetFile, 'utf8'))
  return preset.preferences.map((p) => setPreference({ ...p, level, source: `preset:${preset.id}`, explicit: p.explicit ?? true }, ctx).record)
}

/** All active records across layers, with provenance, weakest first. */
export function listPreferences({ projectDir, env = process.env } = {}) {
  const defaults = JSON.parse(readFileSync(defaultsFile(), 'utf8')).preferences.map((p) => ({ ...p, level: 'default', explicit: true, source: 'toolkit' }))
  const personal = active(load(personalPrefsFile(env)).records)
  const project = projectDir ? active(load(projectPrefsFile(projectDir)).records) : []
  return [...defaults, ...personal, ...project]
}

/**
 * Effective values for a scope ({theme, component}): key -> { value, level, explicit, tentative }.
 * Strength: layer (project > personal > default), then explicit > inferred, then narrower scope.
 */
export function effectivePreferences({ projectDir, env, theme = null, component = null } = {}) {
  const rank = { default: 0, personal: 1, project: 2 }
  const applies = (r) => (r.theme == null || r.theme === theme) && (r.component == null || r.component === component)
  const score = (r) => rank[r.level] * 100 + (r.explicit ? 10 : 0) + (r.theme ? 2 : 0) + (r.component ? 1 : 0)
  const out = {}
  for (const r of listPreferences({ projectDir, env }).filter(applies)) {
    if (!out[r.key] || score(r) >= out[r.key].score) out[r.key] = { value: r.value, level: r.level, explicit: r.explicit, tentative: !r.explicit, score: score(r) }
  }
  for (const v of Object.values(out)) delete v.score
  return out
}

/** Flat map key -> value of explicit preferences only (inferences stay tentative and are not used as defaults). */
export function explicitValues(opts) {
  return Object.fromEntries(Object.entries(effectivePreferences(opts)).filter(([, v]) => v.explicit).map(([k, v]) => [k, v.value]))
}

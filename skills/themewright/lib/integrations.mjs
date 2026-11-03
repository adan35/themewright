// Finds optional design skills on disk. Reports only what is actually present;
// skills installed in another host (e.g. Claude Desktop) are invisible here and reported missing.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

export const CAPABILITIES = [
  { id: 'frontend-design', role: 'art direction, distinctive visual choices', names: ['frontend-design'] },
  { id: 'taste', role: 'anti-generic critique, look-and-fix loop on screenshots', names: ['design-taste-frontend', 'taste', 'tasteskill'] },
  { id: 'ui-ux-pro-max', role: 'usability/accessibility checklist, palettes, chart guidance', names: ['ui-ux-pro-max'] },
  { id: 'shadcn', role: 'shadcn/ui component conventions (React)', names: ['shadcn', 'shadcn-ui', 'shadcn-ui-components'] },
  { id: 'impeccable', role: 'audit, critique, polish passes, anti-pattern detection', names: ['impeccable'] },
]

export function defaultRoots(projectDir, env = process.env) {
  const home = env.HOME || homedir()
  return [
    projectDir && join(projectDir, '.claude', 'skills'),
    projectDir && join(projectDir, '.agents', 'skills'),
    join(home, '.claude', 'skills'),
    join(home, '.claude', 'plugins'),
    '/mnt/skills',
    ...(env.THEMEWRIGHT_SKILL_ROOTS ? env.THEMEWRIGHT_SKILL_ROOTS.split(':') : []),
  ].filter(Boolean)
}

function* skillFiles(dir, depth = 0) {
  if (depth > 8 || !existsSync(dir)) return
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return
  }
  for (const e of entries) {
    if (e === 'node_modules' || e === '.git') continue
    const p = join(dir, e)
    let st
    try {
      st = statSync(p)
    } catch {
      continue
    }
    if (st.isDirectory()) yield* skillFiles(p, depth + 1)
    else if (e === 'SKILL.md') yield p
  }
}

function frontmatter(file) {
  const m = readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---/)
  const out = {}
  for (const line of m?.[1].split('\n') ?? []) {
    const kv = line.match(/^([a-zA-Z-]+):\s*['"]?(.*?)['"]?\s*$/)
    if (kv) out[kv[1]] = kv[2]
  }
  return out
}

/** Returns one row per capability: { id, role, status: 'available'|'missing', name, version, license, path }. */
export function discoverIntegrations({ projectDir, roots = defaultRoots(projectDir) } = {}) {
  const found = []
  for (const root of roots) for (const f of skillFiles(root)) found.push({ path: f, ...frontmatter(f) })
  return CAPABILITIES.map((cap) => {
    const hit = found.find((s) => cap.names.includes(s.name))
    return hit
      ? { id: cap.id, role: cap.role, status: 'available', name: hit.name, version: hit.version ?? null, license: hit.license ?? null, path: hit.path }
      : { id: cap.id, role: cap.role, status: 'missing' }
  })
}

#!/usr/bin/env node
// ThemeWright CLI — deterministic half of the toolkit. The agent skill (SKILL.md)
// does the design and code work; this tool decides scope, validates themes,
// keeps preferences and checkpoints, and makes integration edits idempotent.
import { parseArgs } from 'node:util'
import { readFileSync, existsSync, cpSync, rmSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve, relative } from 'node:path'
import { homedir } from 'node:os'
import { loadRegistry, validateTheme, TOOLKIT_ROOT, BUILTIN_THEMES_DIR, resolveThemeName } from '../lib/registry.mjs'
import { parseRequest, resolveIntent } from '../lib/scope.mjs'
import * as prefs from '../lib/prefs.mjs'
import * as runs from '../lib/checkpoint.mjs'
import { integrate, installedThemes } from '../lib/integrate.mjs'
import { discoverIntegrations } from '../lib/integrations.mjs'
import { scaffoldTheme } from '../lib/scaffold.mjs'

const VERSION = JSON.parse(readFileSync(join(TOOLKIT_ROOT, 'version.json'), 'utf8')).version
const HELP = `ThemeWright ${VERSION} — Crafted themes. Exceptional experiences.

Usage: themewright <command> [options]

  plan "<request>"            Interpret a request and print the resolved plan (read-only)
  resolve --intent <file>     Validate an agent-written intent JSON and print the plan
  themes                      List registered themes (built-in + project)
  show <theme>                Print a theme's spec (accepts aliases)
  validate [<theme-dir>...]   Validate the registry or specific theme folders
  scaffold <Name>             Create a new theme folder (project: .themewright/themes)
  prefs <list|effective|set|forget|reset|import> ...
  run <start|update|show> ... Project-local checkpoints for long runs
  resume                      Show the newest unfinished run and what to re-check
  integrate --themes a,b ...  Idempotent boot script / stylesheet / manifest wiring
  integrations                Report which optional design skills are on disk
  install --project <dir>     Copy this skill into <dir>/.claude/skills/themewright
  uninstall --project <dir>   Remove that copy (project data in .themewright is kept)

Common options: --project <dir> (default: cwd)  --json
`

const { positionals, values: o } = parseArgs({
  allowPositionals: true,
  strict: false,
  options: {
    project: { type: 'string' }, json: { type: 'boolean' }, intent: { type: 'string' },
    level: { type: 'string' }, theme: { type: 'string' }, component: { type: 'string' },
    inferred: { type: 'boolean' }, source: { type: 'string' }, builtin: { type: 'boolean' },
    themes: { type: 'string' }, html: { type: 'string' }, 'css-entry': { type: 'string' },
    manifest: { type: 'string' }, initial: { type: 'string' }, remove: { type: 'string' },
    'css-href': { type: 'string' }, 'storage-key': { type: 'string' },
    step: { type: 'string' }, status: { type: 'string' }, note: { type: 'string' }, decision: { type: 'string' },
    pending: { type: 'string' }, blocker: { type: 'string' }, evidence: { type: 'string' }, check: { type: 'string' },
    integration: { type: 'string' }, done: { type: 'string' },
    force: { type: 'boolean' }, 'dry-run': { type: 'boolean' }, personal: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    version: { type: 'boolean', short: 'v' },
  },
})
const [cmd, ...args] = positionals
const projectDir = resolve(o.project ?? process.cwd())
const env = process.env
const out = (data, text) => console.log(o.json ? JSON.stringify(data, null, 2) : (text ?? JSON.stringify(data, null, 2)))
const fail = (msg, code = 1) => {
  console.error(`themewright: ${msg}`)
  process.exit(code)
}
const registry = () => loadRegistry({ projectDir })
const listOpt = (s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : [])

function planText(p) {
  const lines = [
    `action:     ${p.action}${p.readOnly ? ' (read-only: do not modify application code)' : ''}`,
    `themes:     ${p.themes.join(', ') || '(none)'}`,
  ]
  if (p.excluded.length) lines.push(`excluded:   ${p.excluded.join(', ')}`)
  if (p.comparedOnly.length) lines.push(`compared:   ${p.comparedOnly.join(', ')} (reference only, not implemented)`)
  if (p.preserveThemes.length) lines.push(`preserve:   ${p.preserveThemes.join(', ')} (installed, leave untouched)`)
  if (p.removeThemes.length) lines.push(`remove:     ${p.removeThemes.join(', ')}`)
  if (p.components.length) lines.push(`components: ${p.components.join(', ')}`)
  if (p.preserve.length) lines.push(`keep as-is: ${p.preserve.join(', ')}`)
  if (p.newTheme) lines.push(`new theme:  ${p.newTheme.name} (id ${p.newTheme.id})`)
  if (p.preference) lines.push(`preference: ${p.preference.key} = "${p.preference.value}" (${p.preference.level}${p.preference.theme ? `, theme ${p.preference.theme}` : ''})`)
  p.notes.forEach((n) => lines.push(`note:       ${n}`))
  return lines.join('\n')
}

function printPlan(result) {
  if (!result.ok) {
    out(result, `${planText(result.plan)}\n\nerrors:\n${result.errors.map((e) => `  - ${e}`).join('\n')}`)
    process.exit(2)
  }
  out(result, planText(result.plan))
}

function ctx() {
  const reg = registry()
  return { registry: reg, installed: installedThemes(projectDir), prefs: prefs.explicitValues({ projectDir, env }) }
}

function walk(dir) {
  return readdirSync(dir).flatMap((e) => (statSync(join(dir, e)).isDirectory() ? walk(join(dir, e)) : [join(dir, e)]))
}

switch (cmd) {
  case undefined:
    if (o.version) console.log(VERSION)
    else console.log(HELP)
    break
  case 'help':
    console.log(HELP)
    break

  case 'plan': {
    const request = args.join(' ')
    if (!request) fail('plan needs a request, e.g. themewright plan "apply Glass and Aurora only"')
    const c = ctx()
    const intent = parseRequest(request, c.registry)
    printPlan({ intent, ...resolveIntent(intent, c) })
    break
  }
  case 'resolve': {
    if (!o.intent) fail('resolve needs --intent <file.json>')
    const intent = JSON.parse(readFileSync(o.intent, 'utf8'))
    printPlan({ intent, ...resolveIntent(intent, ctx()) })
    break
  }

  case 'themes': {
    const reg = registry()
    const rows = [...reg.themes.values()].map((t) => ({ id: t.id, name: t.name, version: t.version, origin: t.origin, aliases: t.aliases }))
    out({ themes: rows, problems: reg.problems }, rows.map((r) => `${r.id.padEnd(14)} ${r.name.padEnd(14)} v${r.version.padEnd(7)} ${r.origin.padEnd(8)} aka ${r.aliases.join(', ')}`).join('\n') +
      (reg.problems.length ? `\n\n${reg.problems.length} problem(s): run themewright validate` : ''))
    break
  }
  case 'show': {
    const reg = registry()
    const id = resolveThemeName(reg, args.join(' '))
    if (!id) fail(`unknown theme "${args.join(' ')}"`)
    const t = reg.themes.get(id)
    if (o.json) out(t)
    else console.log(`${readFileSync(join(t.dir, t.spec), 'utf8')}\n---\ntheme.json: ${join(t.dir, 'theme.json')}`)
    break
  }
  case 'validate': {
    if (args.length) {
      let bad = 0
      for (const d of args) {
        const f = join(d, 'theme.json')
        const problems = existsSync(f) ? validateTheme(JSON.parse(readFileSync(f, 'utf8')), { dir: d }) : ['theme.json not found']
        // collisions are checked against the full registry
        const reg = registry()
        if (existsSync(f) && !problems.length) {
          const t = JSON.parse(readFileSync(f, 'utf8'))
          const loaded = reg.themes.get(t.id)
          if (!loaded || resolve(loaded.dir) !== resolve(d)) problems.push(...reg.problems.filter((p) => resolve(p.file) === resolve(f)).map((p) => p.problem))
          if (!problems.length && (!loaded || resolve(loaded.dir) !== resolve(d))) {
            const clash = [t.id, t.name, ...t.aliases].map((n) => resolveThemeName(reg, n)).find((x) => x && resolve(reg.themes.get(x).dir) !== resolve(d))
            if (clash) problems.push(`name/alias collision with theme "${clash}"`)
          }
        }
        console.log(problems.length ? `✗ ${d}\n${problems.map((p) => `    - ${p}`).join('\n')}` : `✓ ${d}`)
        bad += problems.length ? 1 : 0
      }
      process.exit(bad ? 1 : 0)
    }
    const reg = registry()
    for (const t of reg.themes.values()) console.log(`✓ ${t.id} (${t.origin}) v${t.version}`)
    for (const p of reg.problems) console.log(`✗ ${relative(process.cwd(), p.file)}: ${p.problem}`)
    process.exit(reg.problems.length ? 1 : 0)
  }
  case 'scaffold': {
    const name = args.join(' ')
    if (!name) fail('scaffold needs a theme name')
    const dir = o.builtin ? BUILTIN_THEMES_DIR : join(projectDir, '.themewright', 'themes')
    const r = scaffoldTheme({ name, dir, registry: registry() })
    out(r, `Created ${r.dir}\nNext: fill every TODO in theme.json and spec.md, then: themewright validate ${r.dir}`)
    break
  }

  case 'prefs': {
    const [sub, key, ...rest] = args
    const pctx = { projectDir, env }
    const level = o.personal ? 'personal' : (o.level ?? 'project')
    if (sub === 'list') {
      const rows = prefs.listPreferences(pctx)
      out(rows, rows.map((r) => `${r.level.padEnd(8)} ${r.explicit ? 'explicit' : 'inferred'} ${r.key}${r.theme ? `[theme=${r.theme}]` : ''}${r.component ? `[component=${r.component}]` : ''} = ${JSON.stringify(r.value)}${r.createdAt ? `  (${r.source}, ${r.createdAt})` : ''}`).join('\n'))
    } else if (sub === 'effective') {
      out(prefs.effectivePreferences({ ...pctx, theme: o.theme ?? null, component: o.component ?? null }))
    } else if (sub === 'set') {
      if (!key || !rest.length) fail('usage: prefs set <key> <value> [--level project|personal] [--theme id] [--component name] [--inferred]')
      let value = rest.join(' ')
      try {
        value = JSON.parse(value)
      } catch {}
      const theme = o.theme ? resolveThemeName(registry(), o.theme) ?? fail(`unknown theme ${o.theme}`) : null
      const r = prefs.setPreference({ key, value, level, theme, component: o.component ?? null, explicit: !o.inferred, source: o.source ?? 'user' }, pctx)
      out(r, r.record ? `saved ${key} (${level}) -> ${r.file}` : r.skipped)
    } else if (sub === 'forget') {
      if (!key) fail('usage: prefs forget <key> [--level] [--theme] [--component]')
      const n = prefs.forgetPreference({ key, level, theme: o.theme, component: o.component }, pctx)
      out({ removed: n }, `removed ${n} record(s)`)
    } else if (sub === 'reset') {
      out({ file: prefs.resetPreferences(level, pctx) }, `reset ${level} preferences`)
    } else if (sub === 'import') {
      const file = existsSync(key ?? '') ? key : join(TOOLKIT_ROOT, 'presets', `${key}.json`)
      if (!existsSync(file)) fail(`preset "${key}" not found`)
      const recs = prefs.importPreset(file, level, pctx)
      out(recs, `imported ${recs.length} preference(s) from ${key} into ${level}`)
    } else fail('prefs needs list | effective | set | forget | reset | import')
    break
  }

  case 'run': {
    const [sub, runId] = args
    if (sub === 'start') {
      const request = args.slice(1).join(' ')
      const c = ctx()
      const intent = parseRequest(request, c.registry)
      const r = resolveIntent(intent, c)
      if (!r.ok) fail(r.errors.join('; '), 2)
      const cp = runs.startRun(projectDir, { request, plan: r.plan })
      out(cp, `run ${cp.runId} started\n${planText(r.plan)}`)
    } else if (sub === 'update') {
      if (!runId) fail('run update <runId> [--step s --status done --note ...] [--decision|--pending|--blocker|--evidence|--check|--integration text] [--done pendingText]')
      const patch = {}
      for (const k of ['step', 'status', 'note', 'decision', 'pending', 'blocker', 'evidence', 'done', 'integration', 'check']) if (o[k] !== undefined) patch[k] = o[k]
      for (const k of ['check', 'integration']) if (patch[k]) try { patch[k] = JSON.parse(patch[k]) } catch {}
      out(runs.updateRun(projectDir, runId, patch), `updated ${runId}`)
    } else if (sub === 'show') {
      const id = runId ?? runs.listRuns(projectDir).at(-1)
      if (!id) fail('no runs in this project')
      out(runs.readRun(projectDir, id))
    } else fail('run needs start | update | show')
    break
  }
  case 'resume': {
    const r = runs.resumeRun(projectDir)
    if (!r) {
      out(null, 'No unfinished ThemeWright run in this project.')
      break
    }
    out(r, [
      `run ${r.runId}: "${r.request}"`,
      `themes: ${r.plan.themes.join(', ')}  action: ${r.plan.action}`,
      `done (claimed): ${r.done.join(', ') || 'nothing'}`,
      `next step: ${r.nextStep}`,
      r.pending.length ? `pending:\n${r.pending.map((p) => `  - ${p}`).join('\n')}` : 'pending: none recorded',
      r.blockers.length ? `blockers:\n${r.blockers.map((p) => `  - ${p}`).join('\n')}` : '',
      r.checksToRerun.length ? `re-run before relying on them: ${r.checksToRerun.map((c) => c.name ?? JSON.stringify(c)).join(', ')}` : '',
    ].filter(Boolean).join('\n'))
    break
  }

  case 'integrate': {
    const reg = registry()
    const themes = listOpt(o.themes).map((n) => resolveThemeName(reg, n) ?? fail(`unknown theme "${n}"`))
    const r = integrate({
      projectDir, registry: reg, themes, html: o.html && resolve(projectDir, o.html), cssEntry: o['css-entry'] && resolve(projectDir, o['css-entry']),
      manifest: o.manifest && resolve(projectDir, o.manifest), initial: o.initial ?? 'none',
      remove: listOpt(o.remove).map((n) => resolveThemeName(reg, n) ?? n), storageKey: o['storage-key'],
      cssHref: o['css-href'] && ((id) => o['css-href'].replace('{id}', id)),
    })
    out(r, `installed: ${r.installed.join(', ')}\n${r.written.length ? `wrote: ${r.written.map((f) => relative(projectDir, f)).join(', ')}` : 'no changes (already up to date)'}`)
    break
  }
  case 'integrations': {
    const rows = discoverIntegrations({ projectDir })
    out(rows, rows.map((r) => `${r.status === 'available' ? '✓' : '·'} ${r.id.padEnd(16)} ${r.status.padEnd(9)} ${r.name ? `${r.name}${r.version ? ` v${r.version}` : ''}` : ''}  — ${r.role}`).join('\n') +
      '\n\nOnly skills visible on this filesystem are listed. Record each as used / unnecessary / missing / blocked in the run checkpoint.')
    break
  }

  case 'install':
  case 'uninstall': {
    const base = o.personal ? join(homedir(), '.claude', 'skills') : o.project ? join(projectDir, '.claude', 'skills') : fail('say where: --project <dir> or --personal')
    const target = join(base, 'themewright')
    const marker = join(target, '.themewright-skill')
    if (cmd === 'uninstall') {
      if (!existsSync(target)) fail(`nothing installed at ${target}`)
      if (!existsSync(marker)) fail(`${target} was not installed by ThemeWright; refusing to remove it`)
      if (!o['dry-run']) rmSync(target, { recursive: true })
      out({ removed: target }, `${o['dry-run'] ? 'would remove' : 'removed'} ${target} (project data in .themewright/ was kept)`)
      break
    }
    if (existsSync(target) && !existsSync(marker)) fail(`${target} exists and is not a ThemeWright install; refusing to overwrite`)
    if (existsSync(target) && !o.force) fail(`${target} already exists; re-run with --force to update it`)
    const files = walk(TOOLKIT_ROOT).filter((f) => !f.includes('node_modules')).map((f) => relative(TOOLKIT_ROOT, f))
    if (!o['dry-run']) {
      if (existsSync(target)) rmSync(target, { recursive: true })
      cpSync(TOOLKIT_ROOT, target, { recursive: true, filter: (s) => !s.includes('node_modules') })
      writeFileSync(marker, `ThemeWright ${VERSION}\n`)
    }
    out({ target, files }, `${o['dry-run'] ? 'would copy' : 'copied'} ${files.length} files to ${target}\nNothing else was changed. Remove with: themewright uninstall ${o.personal ? '--personal' : `--project ${projectDir}`}`)
    break
  }

  default:
    fail(`unknown command "${cmd}"\n\n${HELP}`)
}

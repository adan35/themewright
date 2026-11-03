import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { loadRegistry } from '../skills/themewright/lib/registry.mjs'
import { integrate, upsertBlock } from '../skills/themewright/lib/integrate.mjs'
import * as runs from '../skills/themewright/lib/checkpoint.mjs'
import { discoverIntegrations } from '../skills/themewright/lib/integrations.mjs'

const tmp = () => mkdtempSync(join(tmpdir(), 'tw-rt-'))
const CLI = new URL('../skills/themewright/bin/themewright.mjs', import.meta.url).pathname
const registry = loadRegistry({ projectDir: '/nonexistent' })

test('integrate is idempotent and preserves unrelated content', () => {
  const p = tmp()
  const html = '<html><head><title>x</title><script>/* app */</script>\n</head><body>hi</body></html>'
  writeFileSync(join(p, 'index.html'), html)
  writeFileSync(join(p, 'main.css'), 'body { color: red }\n')
  const opts = { projectDir: p, registry, themes: ['glass', 'aurora'], html: join(p, 'index.html'), cssEntry: join(p, 'main.css') }
  integrate(opts)
  const a = readFileSync(join(p, 'index.html'), 'utf8')
  const css = readFileSync(join(p, 'main.css'), 'utf8')
  const second = integrate(opts)
  assert.deepEqual(second.written, [])
  assert.equal(readFileSync(join(p, 'index.html'), 'utf8'), a)
  assert.equal(readFileSync(join(p, 'main.css'), 'utf8'), css)
  assert.ok(a.includes('/* app */') && a.includes('<body>hi</body>'))
  assert.ok(css.startsWith('body { color: red }'))
  assert.equal((css.match(/@import/g) ?? []).length, 2)
})

test('integrate keeps earlier themes, honours remove, rejects unknown/uninstalled initial', () => {
  const p = tmp()
  integrate({ projectDir: p, registry, themes: ['glass'] })
  assert.deepEqual(integrate({ projectDir: p, registry, themes: ['aurora'] }).installed, ['aurora', 'glass'])
  assert.deepEqual(integrate({ projectDir: p, registry, themes: [], remove: ['glass'] }).installed, ['aurora'])
  assert.throws(() => integrate({ projectDir: p, registry, themes: ['vaporwave'] }), /unknown theme/)
  assert.throws(() => integrate({ projectDir: p, registry, themes: [], initial: 'glass' }), /not installed/)
})

test('boot script never writes storage', () => {
  const p = tmp()
  writeFileSync(join(p, 'index.html'), '<head></head>')
  integrate({ projectDir: p, registry, themes: ['neubrutalism'], html: join(p, 'index.html'), initial: 'neubrutalism' })
  const boot = readFileSync(join(p, 'index.html'), 'utf8')
  assert.ok(!/setItem|removeItem/.test(boot))
  assert.ok(boot.includes('saved === null ? "neubrutalism"'))
})

test('upsertBlock rejects a damaged block instead of duplicating', () => {
  assert.throws(() => upsertBlock('<!-- themewright:x -->oops', ['<!-- themewright:x -->', '<!-- /themewright:x -->'], 'y'), /unterminated/)
})

test('checkpoints resume after interruption and demand re-checks', () => {
  const p = tmp()
  const cp = runs.startRun(p, { request: 'apply Glass', plan: { themes: ['glass'], action: 'apply' } })
  for (const step of ['interpret', 'inspect', 'discover']) runs.updateRun(p, cp.runId, { step })
  runs.updateRun(p, cp.runId, { pending: 'style date picker popover', check: { name: 'contrast 1440', status: 'passed' }, evidence: 'shots/glass-1440.png' })
  // a new session starts here
  const r = runs.resumeRun(p)
  assert.equal(r.runId, cp.runId)
  assert.equal(r.nextStep, 'load-specs')
  assert.deepEqual(r.pending, ['style date picker popover'])
  assert.equal(r.checksToRerun[0].status, 'needs re-check')
  runs.updateRun(p, cp.runId, { step: 'report' })
  assert.equal(runs.resumeRun(p), null)
  assert.throws(() => runs.updateRun(p, cp.runId, { step: 'deploy' }), /unknown step/)
})

test('integration discovery reports only what is on disk', () => {
  const root = tmp()
  mkdirSync(join(root, 'impeccable'), { recursive: true })
  writeFileSync(join(root, 'impeccable', 'SKILL.md'), "---\nname: impeccable\nversion: '4.8.0'\nlicense: Apache 2.0\n---\n")
  const rows = discoverIntegrations({ roots: [root] })
  assert.equal(rows.find((r) => r.id === 'impeccable').status, 'available')
  assert.equal(rows.find((r) => r.id === 'impeccable').version, '4.8.0')
  for (const id of ['frontend-design', 'taste', 'ui-ux-pro-max', 'shadcn']) assert.equal(rows.find((r) => r.id === id).status, 'missing')
})

test('CLI: audit plan exits 0 and says read-only; bad request exits 2', () => {
  const out = execFileSync(process.execPath, [CLI, 'plan', 'audit all themes', '--project', tmp()], { encoding: 'utf8' })
  assert.match(out, /read-only/)
  assert.throws(() => execFileSync(process.execPath, [CLI, 'plan', 'apply two themes', '--project', tmp()], { stdio: 'pipe' }), (e) => e.status === 2)
})

test('CLI: install is transparent, refuses foreign folders, uninstall removes only its copy', () => {
  const p = tmp()
  const out = execFileSync(process.execPath, [CLI, 'install', '--project', p], { encoding: 'utf8' })
  assert.match(out, /copied \d+ files/)
  assert.ok(existsSync(join(p, '.claude/skills/themewright/SKILL.md')))
  assert.throws(() => execFileSync(process.execPath, [CLI, 'install', '--project', p], { stdio: 'pipe' }), /already exists/)
  const q = tmp()
  mkdirSync(join(q, '.claude/skills/themewright'), { recursive: true })
  writeFileSync(join(q, '.claude/skills/themewright/SKILL.md'), 'someone else')
  assert.throws(() => execFileSync(process.execPath, [CLI, 'install', '--project', q, '--force'], { stdio: 'pipe' }), /not a ThemeWright install/)
  assert.equal(readFileSync(join(q, '.claude/skills/themewright/SKILL.md'), 'utf8'), 'someone else')
  mkdirSync(join(p, '.themewright'), { recursive: true })
  execFileSync(process.execPath, [CLI, 'uninstall', '--project', p])
  assert.ok(!existsSync(join(p, '.claude/skills/themewright')))
  assert.ok(existsSync(join(p, '.themewright')))
})

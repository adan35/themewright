import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadRegistry } from '../skills/themewright/lib/registry.mjs'
import { parseRequest, resolveIntent, planRequest } from '../skills/themewright/lib/scope.mjs'

const registry = loadRegistry({ projectDir: '/nonexistent' })
const { cases } = JSON.parse(readFileSync(new URL('../evals/scope-cases.json', import.meta.url)))
const sorted = (a) => [...a].sort()

for (const c of cases) {
  test(`scope: ${c.request}${c.installed ? ` (installed: ${c.installed.join(',') || 'none'})` : ''}`, () => {
    const r = planRequest(c.request, { registry, installed: c.installed ?? [] })
    if (c.error) {
      assert.equal(r.ok, false)
      assert.ok(r.errors.some((e) => e.includes(c.error)), r.errors.join('; '))
      return
    }
    assert.equal(r.ok, true, r.errors.join('; '))
    const p = r.plan
    assert.equal(p.action, c.action)
    if (c.themes) assert.deepEqual(sorted(p.themes), sorted(c.themes))
    assert.deepEqual(sorted(p.excluded), sorted(c.excluded ?? []))
    assert.deepEqual(sorted(p.comparedOnly), sorted(c.comparedOnly ?? []))
    if (c.readOnly !== undefined) assert.equal(p.readOnly, c.readOnly)
    if (c.preserve) assert.deepEqual(p.preserve, c.preserve)
    if (c.components) assert.deepEqual(sorted(p.components), sorted(c.components))
    if (c.newTheme) assert.equal(p.newTheme.id, c.newTheme)
    if (c.preferenceKey) assert.equal(p.preference.key, c.preferenceKey)
    if (c.preferenceLevel) assert.equal(p.preference.level, c.preferenceLevel)
    if (c.preserveThemes) assert.deepEqual(p.preserveThemes, c.preserveThemes)
    // compared/excluded themes are never implemented
    for (const id of [...p.comparedOnly, ...p.excluded]) assert.ok(!p.themes.includes(id))
  })
}

test('explicit instruction overrides a saved single-theme preference', () => {
  const prefs = { 'selection.defaultSingle': 'aurora' }
  assert.deepEqual(planRequest('create one premium theme', { registry, prefs }).plan.themes, ['aurora'])
  assert.deepEqual(planRequest('create a glass theme', { registry, prefs }).plan.themes, ['glass'])
})

test('installed themes outside the request are preserved, not touched', () => {
  const r = planRequest('apply Aurora only', { registry, installed: ['glass', 'neubrutalism'] })
  assert.deepEqual(r.plan.themes, ['aurora'])
  assert.deepEqual(r.plan.preserveThemes, ['glass', 'neubrutalism'])
})

test('agent-written intents go through the same validation', () => {
  const ok = resolveIntent({ action: 'apply', include: ['Frosted Glass', 'mesh gradients'] }, { registry })
  assert.deepEqual(ok.plan.themes, ['glass', 'aurora'])
  const bad = resolveIntent({ action: 'paint', include: ['Vaporwave'] }, { registry })
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.some((e) => e.includes('unknown action')))
  assert.ok(bad.errors.some((e) => e.includes('unknown theme "Vaporwave"')))
})

test('audit is read-only and does not implement', () => {
  const p = planRequest('audit all themes', { registry }).plan
  assert.equal(p.readOnly, true)
  assert.equal(p.implements, false)
})

test('parseRequest keeps comparisons out of include', () => {
  const i = parseRequest('Something like Glass or Aurora but warmer', registry)
  assert.deepEqual(i.include, [])
  assert.deepEqual(sorted(i.compare), ['aurora', 'glass'])
})

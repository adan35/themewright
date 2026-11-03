import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import * as prefs from '../skills/themewright/lib/prefs.mjs'

const tmp = () => mkdtempSync(join(tmpdir(), 'tw-pref-'))
const env = () => ({ THEMEWRIGHT_HOME: tmp() })

test('project preferences do not leak into another project', () => {
  const e = env()
  const a = tmp()
  const b = tmp()
  prefs.setPreference({ key: 'geometry.radius', value: 'smaller' }, { projectDir: a, env: e })
  assert.equal(prefs.effectivePreferences({ projectDir: a, env: e })['geometry.radius'].value, 'smaller')
  assert.equal(prefs.effectivePreferences({ projectDir: b, env: e })['geometry.radius'], undefined)
  assert.ok(existsSync(prefs.projectPrefsFile(a)))
})

test('layers: project > personal > defaults; explicit request handled by resolver', () => {
  const e = env()
  const p = tmp()
  assert.equal(prefs.effectivePreferences({ projectDir: p, env: e })['selection.defaultSingle'].value, 'neubrutalism')
  prefs.setPreference({ key: 'selection.defaultSingle', value: 'glass', level: 'personal' }, { projectDir: p, env: e })
  assert.equal(prefs.explicitValues({ projectDir: p, env: e })['selection.defaultSingle'], 'glass')
  prefs.setPreference({ key: 'selection.defaultSingle', value: 'aurora' }, { projectDir: p, env: e })
  assert.equal(prefs.explicitValues({ projectDir: p, env: e })['selection.defaultSingle'], 'aurora')
})

test('inferred preferences stay tentative and never replace explicit ones', () => {
  const e = env()
  const p = tmp()
  const ctx = { projectDir: p, env: e }
  prefs.setPreference({ key: 'density', value: 'compact', explicit: false }, ctx)
  const eff = prefs.effectivePreferences(ctx).density
  assert.equal(eff.tentative, true)
  assert.notEqual(prefs.explicitValues(ctx).density, 'compact')
  prefs.setPreference({ key: 'density', value: 'comfortable' }, ctx)
  const r = prefs.setPreference({ key: 'density', value: 'compact', explicit: false }, ctx)
  assert.equal(r.record, null)
  assert.equal(prefs.explicitValues(ctx).density, 'comfortable')
})

test('records carry provenance and supersession; forget and reset work', () => {
  const e = env()
  const p = tmp()
  const ctx = { projectDir: p, env: e }
  const first = prefs.setPreference({ key: 'geometry.radius', value: 'smaller' }, ctx).record
  const second = prefs.setPreference({ key: 'geometry.radius', value: 'much smaller' }, ctx).record
  assert.equal(second.supersedes, first.id)
  for (const k of ['value', 'level', 'explicit', 'source', 'createdAt']) assert.ok(k in second)
  const all = JSON.parse(readFileSync(prefs.projectPrefsFile(p), 'utf8')).records
  assert.equal(all.find((r) => r.id === first.id).supersededBy, second.id)
  prefs.setPreference({ key: 'geometry.radius', value: '4px', theme: 'neubrutalism' }, ctx)
  assert.equal(prefs.effectivePreferences({ ...ctx, theme: 'neubrutalism' })['geometry.radius'].value, '4px')
  assert.equal(prefs.effectivePreferences({ ...ctx, theme: 'glass' })['geometry.radius'].value, 'much smaller')
  assert.equal(prefs.forgetPreference({ key: 'geometry.radius' }, ctx), 3)
  prefs.setPreference({ key: 'x', value: 'y' }, ctx)
  prefs.resetPreferences('project', ctx)
  assert.ok(!existsSync(prefs.projectPrefsFile(p)))
})

test('creator preset is opt-in and imports as explicit personal records', () => {
  const e = env()
  const p = tmp()
  assert.equal(prefs.listPreferences({ projectDir: p, env: e }).some((r) => r.source?.startsWith('preset:creator')), false)
  const recs = prefs.importPreset(new URL('../skills/themewright/presets/creator.json', import.meta.url).pathname, 'personal', { projectDir: p, env: e })
  assert.ok(recs.length >= 5)
  assert.ok(recs.every((r) => r.explicit && r.level === 'personal'))
})

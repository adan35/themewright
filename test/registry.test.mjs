import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { loadRegistry, validateTheme, BUILTIN_THEMES_DIR, resolveThemeName } from '../skills/themewright/lib/registry.mjs'
import { scaffoldTheme } from '../skills/themewright/lib/scaffold.mjs'

const builtin = (id) => JSON.parse(readFileSync(join(BUILTIN_THEMES_DIR, id, 'theme.json'), 'utf8'))
const tmp = () => mkdtempSync(join(tmpdir(), 'tw-reg-'))
function writeTheme(dir, theme, spec = '# spec\n') {
  mkdirSync(join(dir, theme.id), { recursive: true })
  writeFileSync(join(dir, theme.id, 'theme.json'), JSON.stringify(theme))
  writeFileSync(join(dir, theme.id, 'spec.md'), spec)
  return join(dir, theme.id)
}

test('all eight built-in themes are valid and distinct', () => {
  const reg = loadRegistry({ projectDir: '/nonexistent' })
  assert.deepEqual(reg.problems, [])
  assert.deepEqual([...reg.themes.keys()].sort(), ['aurora', 'chonkpop', 'excel', 'glass', 'halo', 'liquid-metal', 'neubrutalism', 'soft-ui'])
  const intents = new Set([...reg.themes.values()].map((t) => t.intent))
  assert.equal(intents.size, 8)
})

test('aliases resolve to ids', () => {
  const reg = loadRegistry({ projectDir: '/nonexistent' })
  for (const [name, id] of [['Neo-Brutalism', 'neubrutalism'], ['frosted glass', 'glass'], ['Neumorphism', 'soft-ui'], ['mesh gradients', 'aurora'], ['liquid chrome', 'liquid-metal'], ['playful brutalism', 'chonkpop'], ['Chonk Pop', 'chonkpop'], ['MS Excel', 'excel'], ['Excel-like', 'excel'], ['Soft UI', 'soft-ui'], ['Liquid Glass', 'halo'], ['Apple-style', 'halo']]) {
    assert.equal(resolveThemeName(reg, name), id, name)
  }
})

test('validator reports missing fields, invalid id, unsupported version, broken reference and placeholders', () => {
  const t = builtin('glass')
  delete t.antiPatterns
  t.id = 'Glass Theme!'
  t.contract = 9
  t.spec = 'missing.md'
  t.intent = 'TODO later'
  const dir = tmp()
  const problems = validateTheme(t, { dir })
  for (const want of ['missing field "antiPatterns"', 'invalid id', 'unsupported contract version 9', 'broken reference: spec "missing.md"', 'TODO placeholders']) {
    assert.ok(problems.some((p) => p.includes(want)), `${want} in ${problems.join(' | ')}`)
  }
})

test('project themes are discovered without code changes; collisions are rejected', () => {
  const project = tmp()
  const themes = join(project, '.themewright', 'themes')
  const editorial = { ...builtin('glass'), id: 'editorial', name: 'Editorial', aliases: ['magazine'] }
  writeTheme(themes, editorial)
  const clash = { ...builtin('glass'), id: 'glassy', name: 'Glassy', aliases: ['frosted'] } // alias owned by glass
  writeTheme(themes, clash)
  const reg = loadRegistry({ projectDir: project })
  assert.equal(reg.themes.get('editorial').origin, 'project')
  assert.equal(resolveThemeName(reg, 'magazine'), 'editorial')
  assert.ok(!reg.themes.has('glassy'))
  assert.ok(reg.problems.some((p) => p.problem.includes('collision') && p.problem.includes('frosted')))
})

test('scaffold creates an invalid-until-authored theme, refuses duplicates', () => {
  const project = tmp()
  const reg = loadRegistry({ projectDir: project })
  const { dir, id } = scaffoldTheme({ name: 'Editorial', dir: join(project, '.themewright', 'themes'), registry: reg })
  assert.equal(id, 'editorial')
  const problems = validateTheme(JSON.parse(readFileSync(join(dir, 'theme.json'), 'utf8')), { dir })
  assert.ok(problems.some((p) => p.includes('TODO')))
  assert.throws(() => scaffoldTheme({ name: 'Glassmorphism', dir: join(project, '.themewright', 'themes'), registry: reg }), /already exists/)
  assert.throws(() => scaffoldTheme({ name: '!!', dir: join(project, '.themewright', 'themes'), registry: reg }), /valid theme id/)
})

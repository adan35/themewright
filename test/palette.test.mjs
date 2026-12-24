import { test } from 'node:test'
import assert from 'node:assert/strict'
import { palette, contrast, css, PAIRS } from '../skills/studio/bin/palette.mjs'

test('every pair holds for any brand colour, in light and dark, with every neutral', () => {
  const step = ['00', '55', 'aa', 'ff']
  for (const r of step) for (const g of step) for (const b of step) for (const neutral of ['tinted', 'pure', 'warm', 'cool']) {
    const p = palette(`#${r}${g}${b}`, { neutral })
    for (const t of [p.light, p.dark]) for (const [a, on, min] of PAIRS) assert.ok(contrast(t[a], t[on]) >= min, `#${r}${g}${b} ${neutral}: ${a} on ${on}`)
  }
})
test('a brand colour that already works is kept; one that does not says so', () => {
  assert.deepEqual(palette('#0f766e').light.accent, [175, 77, 26.1])
  assert.deepEqual(palette('#0f766e').notes, [])
  assert.match(palette('#ffcc00').notes[0], /darken/)
  assert.match(palette('#d92626').notes.join(), /errors/)
})
test('names every token the foundation colours with', () => {
  const out = css(palette('#0f766e'))
  for (const k of ['bg', 'surface', 'surface-2', 'text', 'muted', 'border', 'rule', 'accent', 'accent-text', 'select', 'select-bg', 'select-text', 'danger', 'success', 'warning', 'ring', 'chart-1', 'chart-2']) assert.equal(out.split(`--th-${k}:`).length, 3, k)
})
test('bad input is refused', () => {
  assert.throws(() => palette('teal'), /not a hex colour/)
  assert.throws(() => palette('#fff', { neutral: 'x' }), /tinted/)
})

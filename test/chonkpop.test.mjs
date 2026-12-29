import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { movingRules, rules, selectorsOf } from '../skills/themewright/lib/motion.mjs'

// A control moved by a transform lands on a compositor layer, where Chrome gives up sub-pixel text rendering and
// resamples the label: on a 100%-scaled screen every label in a Chonkpop button went soft for as long as the pointer
// stayed on it (reported on a till in a production point-of-sale app). So nothing that holds text may move
// by a transform, and what cancels the app's own motion must stay. Ported from the test that guards the fix there. This reads the
// stylesheets as text; the live counterpart is bin/frames.mjs (headed Chrome, real hover and press).

const THEMES = fileURLToPath(new URL('../fixture/themes/', import.meta.url))
const stylesheet = (id) => readFileSync(join(THEMES, `${id}.css`), 'utf8')
const themeIds = readdirSync(THEMES).filter((f) => f.endsWith('.css')).map((f) => f.slice(0, -4)).sort()
const value = (rule, property) => rule.declarations[property]
const where = (rule) => [rule.scope, rule.selector].filter(Boolean).join(' / ')
const chonkpop = () => rules(stylesheet('chonkpop'))

const LIGHT = ":root[data-tw-theme='chonkpop']"
const DARK = ":root[data-tw-theme='chonkpop'].dark"
const block = (selector) => chonkpop().find((rule) => rule.selector === selector).declarations
// A token the dark block does not set (the label colour) is inherited from the light block, as in the cascade.
const token = (declarations, name) => {
  const v = declarations[name] ?? block(LIGHT)[name]
  const ref = /var\((--[\w-]+)\)/.exec(v)
  return ref ? token(declarations, ref[1]) : v
}
const rgb = (hsl) => {
  const [h, s, l] = hsl.replace(/%/g, '').trim().split(/\s+/).map(Number)
  const c = (1 - Math.abs((l / 100) * 2 - 1)) * (s / 100)
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l / 100 - c / 2
  return [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h / 60) % 6].map((v) => (v + m) * 255)
}
const lum = ([r, g, b]) => [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)

test('every theme stylesheet: nothing that holds text moves', () => {
  assert.deepEqual(themeIds, ['aurora', 'chonkpop', 'excel', 'glass', 'halo', 'liquid-metal', 'neubrutalism', 'soft-ui'])
  for (const id of themeIds) {
    assert.deepEqual(movingRules(stylesheet(id)), [], `${id}.css moves something that may hold text`)
  }
})

test("every theme stylesheet cancels the app's own motion on buttons", () => {
  // base.css presses every .btn with `transform: var(--th-press)` and sets the token to translateY(1px). A theme that
  // never sets the token keeps that press, and the label moves.
  for (const id of themeIds) {
    const all = rules(stylesheet(id))
    const sets = all.filter((rule) => value(rule, '--th-press') !== undefined)
    assert.ok(sets.length, `${id}.css never sets --th-press, so its buttons keep the app's 1px press`)
    for (const rule of sets) assert.equal(value(rule, '--th-press'), 'none', where(rule))
    // It also brightens a hovered primary button with `filter: brightness(1.06)`, which draws the label on a filtered
    // layer (Soft UI, Excel and Liquid Metal measured 72–83% of their sharpness at rest there). The theme turns that
    // filter off, and never sets one of its own.
    const filters = all.filter((rule) => rule.selector.includes('.btn-primary') && rule.selector.includes(':hover')).map((rule) => value(rule, 'filter')).filter((f) => f !== undefined)
    assert.ok(filters.includes('none'), `${id}.css never turns off the app's filter on a hovered primary button`)
    assert.ok(filters.every((f) => f === 'none'), `${id}.css filters a hovered primary button: ${filters.find((f) => f !== 'none')}`)
  }
})

test('chonkpop: a button sinks into its shadow by layout, never by a transform', () => {
  const all = chonkpop()
  const sinks = (state) => all.filter((rule) => rule.selector.includes('.btn') && rule.selector.includes(state) && value(rule, '--cp-sink')).map((rule) => value(rule, '--cp-sink'))
  assert.deepEqual(sinks(':hover'), ['var(--cp-half)'], 'hover goes halfway')
  assert.deepEqual(sinks(':active'), ['var(--cp-lift)'], 'press goes all the way')
  const btn = all.find((rule) => rule.selector.endsWith(' .btn') && value(rule, '--cp-sink') !== undefined)
  assert.equal(value(btn, 'top'), 'var(--cp-sink)')
  assert.equal(value(btn, 'left'), 'var(--cp-sink)')
  assert.doesNotMatch(value(btn, 'transition'), /\b(transform|translate|rotate|scale|filter|all)\b/)
  for (const rule of all.filter((rule) => rule.selector.includes('.btn') && rule.selector.includes(':active'))) assert.ok([undefined, 'none'].includes(value(rule, 'transform')), where(rule))
})

test('chonkpop: a toggle that is on stays readable while it is hovered and held down', () => {
  const all = chonkpop()
  const selected = (selector) => /:is\(\[aria-pressed='true'\], \[aria-selected='true'\](, \[aria-checked='true'\])?\)/.test(selector)

  // A ghost button has no shadow to press into, so the press is a wash. Such a toggle is blurple with a white label:
  // the grey wash under white is 1.7:1, so the wash must skip it, and it must keep a blurple fill of its own.
  const wash = all.find((rule) => rule.selector.includes('.btn-ghost') && rule.selector.includes(':active') && (value(rule, 'background') ?? value(rule, 'background-color')) !== undefined)
  assert.ok(wash, 'no press rule for ghost buttons')
  assert.ok(wash.selector.includes(':not('), `${where(wash)} does not exclude toggles that are on`)
  assert.match(wash.selector.slice(wash.selector.indexOf(':not(')), /\[aria-pressed='true'\]/)
  assert.match(wash.selector.slice(wash.selector.indexOf(':not(')), /\[aria-selected='true'\]/)

  const pressing = all.filter((rule) => rule.selector.includes(':active') && selected(rule.selector.slice(0, rule.selector.indexOf(':not(') < 0 ? undefined : rule.selector.indexOf(':not('))))
  assert.ok(pressing.length, 'no press rule for toggles that are on')
  for (const rule of pressing) {
    assert.equal(value(rule, 'transform'), 'none', where(rule))
    assert.equal(value(rule, 'background-color'), 'hsl(var(--cp-blurple-deep))', where(rule))
  }

  // And that fill still carries the white label at 4.5:1 in light and dark.
  for (const [appearance, selector] of [['light', LIGHT], ['dark', DARK]]) {
    const declarations = block(selector)
    for (const fill of ['--th-select-bg', '--cp-blurple-deep']) {
      const contrast = ratio(rgb(token(declarations, '--th-select-text')), rgb(token(declarations, fill)))
      assert.ok(contrast >= 4.5, `${appearance}: white on ${fill} is ${contrast.toFixed(2)}:1`)
    }
  }
})

test('chonkpop app components: nothing that holds text moves', () => {
  assert.deepEqual(movingRules(readFileSync(new URL('../skills/themewright/themes/chonkpop/app/components.css', import.meta.url), 'utf8')), [])
})

test('chonkpop dark: words keep 4.5:1, control outlines and the focus ring 3:1', () => {
  const dark = (name) => rgb(token(block(DARK), name))
  const pairs = [
    [4.5, ['--th-text', '--th-muted', '--cp-link', '--th-danger', '--th-success', '--th-warning'], ['--th-bg', '--th-surface', '--th-surface-2']],
    [4.5, ['--th-text', '--th-muted', '--cp-link', '--cp-link-hover'], ['--cp-tint']],
    [4.5, ['--cp-link'], ['--cp-blurple-deep']],
    [4.5, ['--th-accent-text'], ['--th-accent']],
    [3, ['--cp-outline', '--th-ring', '--th-chart-1'], ['--th-bg', '--th-surface', '--th-surface-2']],
    [3, ['--th-chart-2'], ['--th-surface']],
  ]
  for (const [need, words, grounds] of pairs) for (const word of words) for (const ground of grounds) {
    const contrast = ratio(dark(word), dark(ground))
    assert.ok(contrast >= need, `${word} on ${ground} is ${contrast.toFixed(2)}:1, needs ${need}`)
  }
})

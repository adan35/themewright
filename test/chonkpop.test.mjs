import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { movingRules, rules, selectorsOf } from '../skills/themewright/lib/motion.mjs'

// A control moved by a transform lands on a compositor layer, where Chrome gives up sub-pixel text rendering and
// resamples the label: on a 100%-scaled screen every label in a Chonkpop button went soft for as long as the pointer
// stayed on it (reported on a till in a production point-of-sale app). So nothing that holds text may move,
// and what cancels the app's own motion must stay. Ported from the test that guards the fix there. This reads the
// stylesheets as text; the live counterpart is bin/frames.mjs (headed Chrome, real hover and press).

const THEMES = fileURLToPath(new URL('../fixture/themes/', import.meta.url))
const stylesheet = (id) => readFileSync(join(THEMES, `${id}.css`), 'utf8')
const themeIds = readdirSync(THEMES).filter((f) => f.endsWith('.css')).map((f) => f.slice(0, -4)).sort()
const value = (rule, property) => rule.declarations[property]
const where = (rule) => [rule.scope, rule.selector].filter(Boolean).join(' / ')
const chonkpop = () => rules(stylesheet('chonkpop'))

test('every theme stylesheet: nothing that holds text moves', () => {
  assert.deepEqual(themeIds, ['aurora', 'chonkpop', 'excel', 'glass', 'liquid-metal', 'neubrutalism', 'soft-ui'])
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

test("chonkpop: hover and press leave every button where it is", () => {
  const all = chonkpop()
  // The app's rule is `.btn:active { transform: var(--th-press) }`: every :active rule on a button says none.
  const pressing = all.filter((rule) => rule.selector.includes('.btn') && rule.selector.includes(':active'))
  assert.ok(pressing.length, 'no :active rule for buttons')
  for (const rule of pressing) assert.equal(value(rule, 'transform'), 'none', where(rule))
  for (const rule of all.filter((rule) => rule.selector.includes('.btn-primary') && rule.selector.includes(':hover'))) assert.equal(value(rule, 'transform'), 'none', where(rule))
  // The app lists transform and filter in the button's transition. The theme sets that transition itself, without them.
  const transitions = all.filter((rule) => rule.selector.endsWith(' .btn') && Object.keys(rule.declarations).some((p) => p.startsWith('transition')))
  assert.ok(transitions.length, 'the theme must set the transition of .btn itself')
  const listed = transitions.flatMap((rule) => Object.entries(rule.declarations).filter(([p]) => p.startsWith('transition')).map(([, v]) => v))
  assert.doesNotMatch(listed.join(' '), /\b(transform|translate|rotate|scale|filter|all)\b/)
})

test('chonkpop: the spring is kept only where no text rides it', () => {
  // The overshooting curve belongs to the switch knob and to how dialogs and menus open, nowhere else.
  const spring = chonkpop().filter((rule) => Object.values(rule.declarations).some((v) => /cubic-bezier\(\.34,\s*1\.7/.test(v)))
  assert.ok(spring.length >= 2, 'the knob and the overlays should still spring')
  for (const rule of spring) {
    for (const selector of selectorsOf(rule.selector)) assert.match(selector, /\.switch-track::after$|\bdialog\[open\]$|\.menu:not\(\[hidden\]\)$/, where(rule))
  }
})

test('chonkpop: a toggle that is on stays readable while it is hovered and held down', () => {
  const all = chonkpop()
  const selected = (selector) => /:is\(\[aria-pressed='true'\], \[aria-selected='true'\]\)/.test(selector)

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
    assert.match(value(rule, 'background-color') ?? '', /--th-select-bg/, `${where(rule)} must keep the blurple fill`)
  }

  // And that fill, at the alpha it keeps while held, still carries the white label at 4.5:1 in light and dark.
  const alpha = Number(/\/\s*(\.\d+)\)/.exec(pressing.map((rule) => value(rule, 'background-color')).find((v) => /--th-select-bg/.test(v)))[1])
  const LIGHT = ":root[data-tw-theme='chonkpop']"
  const DARK = ":root[data-tw-theme='chonkpop'].dark"
  const block = (selector) => all.find((rule) => rule.selector === selector).declarations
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
  // Worst case is what sits behind the toggle: the segment group (surface) and, for a ghost button, the canvas.
  for (const [appearance, selector] of [['light', LIGHT], ['dark', DARK]]) {
    const declarations = block(selector)
    const fill = rgb(token(declarations, '--th-select-bg'))
    const text = rgb(token(declarations, '--th-select-text'))
    for (const behind of ['--th-surface', '--th-bg']) {
      const base = rgb(token(declarations, behind))
      const held = fill.map((v, i) => v * alpha + base[i] * (1 - alpha))
      const contrast = ratio(text, held)
      assert.ok(contrast >= 4.5, `${appearance}: white on the held toggle over ${behind} is ${contrast.toFixed(2)}:1`)
    }
  }
})

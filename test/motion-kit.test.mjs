import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { spring, toLinear, project, rubberband } from '../skills/motion/kit/spring.js'
import { rank } from '../skills/motion/kit/details.js'

const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url))
const close = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`)

test('spring: solves its own differential equation, for every kind of damping', () => {
  for (const [duration, bounce, v0] of [[0.4, 0, 0], [0.5, 0.3, 0], [0.5, -0.3, 0], [0.4, 0, 8], [0.5, 0.2, -4]]) {
    const s = spring({ duration, bounce }), dt = 1e-5
    let x = 0, v = v0
    for (let i = 0; i < 0.3 / dt; i += 1) { v += (s.stiffness * (1 - x) - s.damping * v) * dt; x += v * dt }
    close(s.value(0.3, v0), x, 2e-3)
  }
})

test('spring: bounce 0 never overshoots, bounce above 0 does, and settle is long enough', () => {
  const peak = (o) => Math.max(...Array.from({ length: 400 }, (_, i) => spring(o).value(i / 200)))
  assert.ok(peak({ duration: 0.4 }) <= 1)
  assert.ok(peak({ duration: 0.4, bounce: 0.2 }) > 1.01)
  const s = spring({ duration: 0.4, bounce: 0.3 })
  for (let t = s.settle(); t < 2; t += 0.01) close(s.value(t), 1, 1.1e-3)
  assert.throws(() => spring({ duration: 0 }), RangeError)
  assert.throws(() => spring({ bounce: 1 }), RangeError)
})

test('toLinear: starts at 0, ends at 1, stays within tolerance of the real spring', () => {
  const o = { duration: 0.45, bounce: 0.25 }, { easing, ms } = toLinear(o), s = spring(o)
  const stops = easing.slice(7, -1).split(', ').map((p, i, all) => { const [v, at] = p.split(' '); return [i === 0 ? 0 : i === all.length - 1 ? 1 : parseFloat(at) / 100, Number(v)] })
  assert.deepEqual([stops[0], stops.at(-1)], [[0, 0], [1, 1]])
  for (let i = 1; i < stops.length; i += 1) for (const f of [0, 0.5]) {
    const at = stops[i - 1][0] + (stops[i][0] - stops[i - 1][0]) * f, v = stops[i - 1][1] + (stops[i][1] - stops[i - 1][1]) * f
    close(v, s.value((at * ms) / 1000), 0.006)
  }
})

test('gesture maths: a flick lands further than it was let go, an edge gives less and less', () => {
  close(project(1000), 499)
  assert.ok(rubberband(100, 500) < 100 && rubberband(200, 500) - rubberband(100, 500) < rubberband(100, 500))
  assert.equal(rubberband(-100, 500), -rubberband(100, 500))
})

test('spring.mjs prints CSS and refuses nonsense; details.css carries the springs it says it does', () => {
  const cli = (...a) => execFileSync(process.execPath, [path('skills/motion/bin/spring.mjs'), ...a], { encoding: 'utf8', stdio: 'pipe' })
  assert.match(cli('--duration', '0.4', '--name', 'pop'), /--pop: linear\(0, .*, 1\);/)
  assert.throws(() => cli('--duration', 'fast'))
  const css = readFileSync(path('skills/motion/kit/details.css'), 'utf8')
  for (const [name, o] of [['quick', { duration: 0.25 }], ['smooth', { duration: 0.4 }], ['lively', { duration: 0.45, bounce: 0.2 }]]) {
    const { easing, ms } = toLinear(o)
    assert.ok(css.includes(`--d-${name}: ${easing};`) && css.includes(`--d-${name}-ms: ${ms}ms;`), name)
  }
})

test('palette ranking: whole words first, initials next, no match is null', () => {
  const best = (q, labels) => labels.map((l) => [l, rank(q, l)]).filter(([, r]) => r).sort((a, b) => b[1].score - a[1].score).map(([l]) => l)
  assert.deepEqual(best('inv', ['Convert invoice', 'Invite someone', 'Main view']), ['Invite someone', 'Convert invoice', 'Main view'])
  assert.equal(best('ni', ['United', 'New invoice'])[0], 'United') // letters next to each other beat initials
  assert.equal(best('si', ['Basic view', 'Send invoice'])[0], 'Basic view')
  assert.equal(best('sei', ['Save editing', 'Send invoice'])[0], 'Send invoice')
  assert.equal(rank('xyz', 'New invoice'), null)
  assert.deepEqual(rank('inv', 'New invoice').at, [4, 5, 6])
})

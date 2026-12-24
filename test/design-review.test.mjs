import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { lint, collect, RULES } from '../skills/design-review/bin/lint.mjs'

const BIN = fileURLToPath(new URL('../skills/design-review/bin/lint.mjs', import.meta.url))
const calm = '@media (prefers-reduced-motion: reduce) { * { animation: none } }'
const css = (text) => lint([{ path: 'a.css', text: `${text}\n${calm}` }]).map((f) => f.rule)
const html = (text) => lint([{ path: 'a.html', text }]).map((f) => f.rule)

/** rule: [what it must find, what it must leave alone] */
const CSS_CASES = {
  'transition-all': ['.a { transition: all .2s }', '.a { transition: color .2s, opacity .2s }'],
  'outline-gone': ['.a:focus { outline: none }', '.a:focus { outline: none; box-shadow: 0 0 0 2px blue }\n.b:focus { outline: none }\n.b:focus-visible { outline: 2px solid }\nmain:focus { outline: 0 }'],
  'low-contrast': ['.a { color: #999; background: #fff }', '.a { color: #fff; background: hsl(220 80% 30%) }\n.b { color: #888; background: #fff; font-size: 28px }\n.c:disabled { color: #ccc; background: #fff }'],
  'tiny-text': ['.a { font-size: .6rem }', '.a { font-size: 11px }'],
  'label-moves': ['.card, .btn-primary:hover:not(:disabled) { transform: translateY(-2px) }', '.btn:hover svg { translate: 2px 0 }\n.btn:active { transform: none }'],
  'animates-layout': ['.a { transition: opacity .2s, max-height .3s }', '.a { transition: border-width .2s }'],
  'ease-in': ['.a { transition: opacity .2s ease-in }', '.a { transition: opacity .2s ease-in-out }'],
  'slow-motion': ['.a { transition: opacity 1.2s ease }', '.a { transition: clip-path 1200ms linear }\n.b { transition: opacity 400ms }'],
  'from-nothing': ['@keyframes a { from { transform: scale(0) } }', '@keyframes a { from { transform: scale(.95) } }'],
  'viewport-height': ['.a { min-height: 100vh }', '.a { height: 100vh; height: 100dvh }'],
  'z-index-war': ['.a { z-index: 9999 }', '.a { z-index: 20 }'],
  'purple-gradient': ['.a { background: linear-gradient(90deg, #6366f1, #a855f7) }', '.a { background: linear-gradient(#fff, #0f766e) }'],
  'gradient-text': ['.a { background: linear-gradient(red, blue); -webkit-background-clip: text }', '.a { background: linear-gradient(red, blue) }'],
  'side-stripe': ['.a { border-left: 4px solid red; border-radius: 8px }', '.a { border-left: 1px solid red; border-radius: 8px }'],
  'stock-font': [":root { font-family: 'Inter', sans-serif }", ':root { font-family: system-ui }'],
}
for (const [rule, [bad, good]] of Object.entries(CSS_CASES)) test(`css: ${rule}`, () => {
  assert.ok(css(bad).includes(rule), `should find it in: ${bad}`)
  assert.ok(!css(good).includes(rule), `should not find it in: ${good}`)
})

const MARKUP_CASES = {
  'image-alt': ['<img src="a.png">', '<img src="a.png" alt=""><img {...props}>'],
  'zoom-blocked': ['<meta name="viewport" content="width=device-width, user-scalable=no">', '<meta name="viewport" content="width=device-width, initial-scale=1">'],
  'nameless-button': ['<button onClick={() => close()}><svg><path d="M1 1"/></svg></button>', '<button aria-label="Close"><svg/></button><button><X /> Close</button><button>{label}</button>'],
  'click-on-div': ['<div onClick={() => a > b && go()}>Go</div>', '<div role="button" tabIndex={0} onClick={go}>Go</div><div class="backdrop" onClick={close}></div>'],
  'transition-all': ['<a className="px-2 transition-all">Go</a>', '<a className="px-2 transition-colors">Go</a>'],
  'outline-gone': ['<button className="outline-none">Go</button>', '<button className="outline-none focus-visible:ring-2">Go</button>'],
  'label-moves': ['<button class="hover:scale-105">Buy</button>', '<img class="hover:scale-105" alt="">'],
  'purple-gradient': ['<div class="bg-gradient-to-r from-purple-500 to-blue-500"></div>', '<div class="from-teal-500"></div>'],
  'emoji-icon': ['<h3>🚀 Fast</h3>', '<p>Fast © 2026</p>'],
  'numbered-sections': ['<b>01</b><b>02</b><b>03</b>', '<b>01</b>'],
  'stock-copy': ['<p>Supercharge your workflow</p>', '<p>Send an invoice in two clicks</p>'],
}
for (const [rule, [bad, good]] of Object.entries(MARKUP_CASES)) test(`markup: ${rule}`, () => {
  assert.ok(html(bad).includes(rule), `should find it in: ${bad}`)
  assert.ok(!html(good).includes(rule), `should not find it in: ${good}`)
})

test('reduced motion is judged over the whole project', () => {
  const a = { path: 'a.css', text: '@keyframes x { to { opacity: 1 } }' }
  assert.deepEqual(lint([a]).map((f) => f.rule), ['reduced-motion'])
  assert.deepEqual(lint([a, { path: 'b.css', text: calm }]), [])
})
test('repeated habits only: one small label in capitals is a decision, three are a tell', () => {
  const label = '.a { text-transform: uppercase; letter-spacing: .1em; font-size: 12px }\n'
  assert.deepEqual(css(label), [])
  assert.equal(css(label.repeat(3)).length, 3)
})
test('a style block in a page keeps its line numbers; comments are not read; an ignore comment counts', () => {
  const [f, ...rest] = lint([{ path: 'a.html', text: '<p>hi</p>\n<!-- <img src=x> -->\n<style>\n.a { z-index: 5000 }\n</style>' }])
  assert.deepEqual([f.rule, f.line, rest.length], ['z-index-war', 4, 0])
  assert.deepEqual(css('/* over the host page. design-review-ignore: z-index-war */\n.a { z-index: 5000 }'), [])
})
test('nested rules and unusual text do not break it', () => {
  assert.deepEqual(css(".a { color: red; &:hover { transition: all .1s } content: '}{'; background: url(data:x;y) }"), ['transition-all'])
  assert.doesNotThrow(() => css('.a { color: red'))
})
test('cli: exit codes, json and unknown rules', () => {
  assert.equal(JSON.parse(execFileSync('node', [BIN, 'skills/keyboard-first/kit', '--json'], { encoding: 'utf8' })).errors, 0)
  assert.equal(spawnSync('node', [BIN, 'no-such-place']).status, 2)
  assert.equal(spawnSync('node', [BIN, 'fixture', '--allow', 'nope']).status, 2)
  assert.equal(execFileSync('node', [BIN, '--rules'], { encoding: 'utf8' }).trim().split('\n').length, Object.keys(RULES).length)
})
test('our own screens have no errors, and the motion kit has no findings at all', () => {
  assert.deepEqual(lint(collect(['fixture', 'skills/studio/kit'])).filter((f) => f.level === 'error'), [])
  assert.deepEqual(lint(collect(['skills/motion'])), [])
})
test('the shipped copies of the stylesheets are up to date', () => {
  execFileSync('node', ['scripts/sync-kit.mjs', '--check'])
})

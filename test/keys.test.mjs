import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalize, comboOf, show, effective, problems, allowedInText } from '../skills/keyboard-first/kit/keys.js'

const press = (key, o = {}) => ({ key, code: '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...o })

test('keys: one spelling per combo, nonsense is refused', () => {
  for (const [a, b] of [['ctrl+k', 'Mod+K'], ['Shift + Alt+n', 'Alt+Shift+N'], ['esc', 'Escape'], ['f2', 'F2'], ['Shift+?', '?'], ['mod+pgdn', 'Mod+PageDown']]) assert.equal(normalize(a), b)
  for (const bad of ['', 'Mod+', 'Hyper+K', 'Mod+Banana', 'Mod+Mod+K', 'F13']) assert.throws(() => normalize(bad), /cannot read/, bad)
})

test('keys: events become combos; IME, AltGr, dead keys and the system key do not', () => {
  assert.equal(comboOf(press('k', { ctrlKey: true })), 'Mod+K')
  assert.equal(comboOf(press('k', { metaKey: true }), true), 'Mod+K')
  assert.equal(comboOf(press('?', { shiftKey: true })), '?')
  assert.equal(comboOf(press('ñ', { altKey: true, code: 'KeyN' }), true), 'Alt+N')
  assert.equal(comboOf(press(' ')), 'Space')
  for (const e of [press('k', { isComposing: true }), press('Dead'), press('Shift'), press('k', { metaKey: true }), press('+'), press('@', { ctrlKey: true, altKey: true, getModifierState: (m) => m === 'AltGraph' })]) assert.equal(comboOf(e), null, e.key)
})

test('keys: shown as each platform writes them', () => {
  assert.equal(show('Mod+Shift+K'), 'Ctrl+Shift+K')
  assert.equal(show('Mod+Shift+K', true), '⇧⌘K')
  assert.equal(show(null), '')
})

test('keys: overrides win, per-platform defaults work, a newcomer yields to a key the user gave away', () => {
  const actions = [{ id: 'new', combo: { mac: 'Mod+J', other: 'Alt+N' } }, { id: 'find', combo: 'Mod+K' }, { id: 'print', combo: 'Alt+P', yields: true }]
  assert.equal(effective(actions).get('new'), 'Alt+N')
  assert.equal(effective(actions, {}, true).get('new'), 'Mod+J')
  const mine = effective(actions, { find: 'alt+p' })
  assert.deepEqual([mine.get('find'), mine.get('print')], ['Alt+P', null])
  assert.equal(effective(actions, { find: null }).get('find'), null)
})

test('keys: clashes only where both can be live; reserved, editing and bare letters are reported', () => {
  const kinds = (actions) => problems(actions).map((p) => p.kind)
  assert.deepEqual(kinds([{ id: 'a', context: 'list', combo: 'F2' }, { id: 'b', context: 'editor', combo: 'F2' }]), [])
  assert.deepEqual(kinds([{ id: 'a', combo: 'F2' }, { id: 'b', context: 'editor', combo: 'F2' }]), ['clash'])
  assert.deepEqual(kinds([{ id: 'a', combo: 'Mod+W' }, { id: 'b', combo: 'Mod+C' }, { id: 'c', combo: 'J' }]), ['reserved', 'editing', 'letter'])
})

test('keys: typing always wins', () => {
  assert.deepEqual(['N', 'Shift+N', '?', 'Delete', 'Mod+Z', 'Mod+A'].map(allowedInText), Array(6).fill(false))
  assert.deepEqual(['Mod+K', 'Alt+N', 'F2', 'Escape'].map(allowedInText), Array(4).fill(true))
})

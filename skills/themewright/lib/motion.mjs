// Static check for "text never rides a moving layer" (quality-contract.md, Motion).
// A control moved by a transform lands on a compositor layer, where Chrome gives up sub-pixel text
// rendering and resamples the label: on a 100%-scaled screen every label went soft for as long as
// the pointer stayed on a Chonkpop button. So a theme stylesheet may move only what holds no text.
// Ported from the test that guards the fix in a production point-of-sale app. Pure text analysis: no browser needed.

/** What may move: carries no text meant to be read. Every selector of a rule must match one of these. */
export const MAY_MOVE = [
  ['the switch knob', /(\[role=['"]?switch['"]?\]|\.switch-track|\.knob)\s*>\s*(span|::after)|\.knob(?![\w-])/],
  ['a tick or decoration drawn by ::before / ::after', /::?(before|after)\b/],
  ['an icon', /\bsvg\b|\[class\*=['"]?(icon|chevron|arrow|lift)|\.(icon|chevron|arrow)(?![\w-])/],
  ['an image', /\b(img|picture|video|canvas)\b|\.avatar(?![\w-])/],
  // Class names must end where the name ends: `.menu-item` holds text, `.menu` is the floating list.
  ['a floating layer as it opens', /\bdialog(?![\w-])|\[role=['"]?(alert)?dialog['"]?\]|\[role=['"]?(menu|listbox|tooltip)['"]?\]|\.menu(?![\w-])|\.drawer(?![\w-])|\.toast(?![\w-])/],
]

const TRANSFORM_FUNCTION = /\b(translate[xyz]?|rotate[xyz]?|scale[xyz]?|matrix3?d?|skew[xy]?|perspective)\(/
const TRANSITION_MOVES = /\b(transform|translate|rotate|scale|offset-path|all)\b/

/** Index of the brace that closes the one at `open`. */
function closeOf(text, open) {
  let depth = 0
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1
    else if (text[i] === '}' && --depth === 0) return i
  }
  throw new Error('unbalanced braces')
}

/** Splits at `sep` outside quotes, parentheses and brackets. */
function splitOutside(text, sep) {
  const out = ['']
  let depth = 0
  let quote = ''
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (quote) {
      if (ch === '\\' && quote !== "'") i += 1
      else if (ch === quote) quote = ''
    } else if (ch === '"' || ch === "'") quote = ch
    else if (ch === '(' || ch === '[') depth += 1
    else if (ch === ')' || ch === ']') depth -= 1
    if (depth === 0 && text.startsWith(sep, i)) {
      out.push('')
      i += sep.length - 1
    } else out[out.length - 1] += ch
  }
  return out
}

/** Declarations of one rule body: `{ property: value }`, `!important` and comments removed. */
function declarations(body) {
  const out = {}
  for (const part of splitOutside(body.replace(/\/\*[\s\S]*?\*\//g, ''), ';')) {
    const colon = part.indexOf(':')
    if (colon > 0 && !part.slice(0, colon).includes('{')) out[part.slice(0, colon).trim()] = part.slice(colon + 1).replace(/\s*!important\s*$/, '').trim()
  }
  return out
}

/**
 * Every `selector { property: value; }` rule of a stylesheet. A rule inside a conditional group
 * (`@media`, `@supports`, …) carries that condition as its scope; `@keyframes` and `@font-face` are skipped.
 * CSS nesting is refused loudly: it hides rules from this scan (and Chrome 109 cannot read it).
 * @returns {{ scope: string, selector: string, declarations: Record<string, string> }[]} */
export function rules(text, scope = '') {
  const out = []
  const css = text.replace(/\/\*[\s\S]*?\*\//g, '')
  let start = 0
  while (start < css.length) {
    const open = css.indexOf('{', start)
    if (open < 0) break
    const close = closeOf(css, open)
    const head = css.slice(start, open).trim()
    const body = css.slice(open + 1, close)
    if (/^@(media|supports|container|layer|document)\b/.test(head)) out.push(...rules(body, [scope, head].filter(Boolean).join(' / ')))
    else if (!head.startsWith('@')) {
      if (body.includes('{')) throw new Error(`nested rule inside "${head}": not allowed here (this scan cannot read it, and neither can Chrome 109)`)
      out.push({ scope, selector: head, declarations: declarations(body) })
    }
    start = close + 1
  }
  return out
}

/** The selectors of one rule: split at the commas that separate them, not at those inside `:is(…)`. */
export function selectorsOf(selector) {
  return splitOutside(selector, ',').map((part) => part.trim()).filter(Boolean)
}

/**
 * Why a rule moves something, or null. Moves = geometry other than `none`, a custom property that
 * holds a transform function (the move happens where it is consumed), a transition that covers the
 * transform properties (named, or `all`), or a keyframe animation. `none` is the opposite: it cancels a move.
 * @returns {string|null}
 */
export function movement({ declarations }) {
  for (const [property, value] of Object.entries(declarations)) {
    if (['transform', 'translate', 'rotate', 'scale', 'offset-path'].includes(property) && value !== 'none') return `${property}: ${value}`
    if (property.startsWith('--') && TRANSFORM_FUNCTION.test(value)) return `${property}: ${value}`
    if (property.startsWith('transition') && TRANSITION_MOVES.test(value)) return `${property}: ${value}`
    if ((property === 'animation' || property === 'animation-name') && value !== 'none') return `${property}: ${value}`
  }
  return null
}

/**
 * Rules of a stylesheet that move something which may hold text.
 * @param {string} css
 * @param {[string, RegExp][]} allow what may move; every selector of a rule must match one entry
 * @returns {{ scope: string, selector: string, why: string }[]} */
export function movingRules(css, allow = MAY_MOVE) {
  return rules(css)
    .map((rule) => ({ ...rule, why: movement(rule) }))
    .filter((rule) => rule.why && !selectorsOf(rule.selector).every((selector) => allow.some(([, re]) => re.test(selector))))
    .map(({ scope, selector, why }) => ({ scope, selector, why }))
}

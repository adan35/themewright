// Request -> intent -> plan.
//
// parseRequest() turns a natural-language request into a structured intent.
// It reads clauses, not keywords: a theme named after "without", "except",
// "like", "instead of", "rather than", "compared to" ... is an exclusion or a
// comparison, never a request to build it.
// An agent may also write the intent itself; resolveIntent() validates either
// source the same deterministic way and applies the selection rules.
import { normalizeName, resolveThemeName } from './registry.mjs'

export const ACTIONS = ['apply', 'improve', 'audit', 'add', 'remove', 'remember', 'forget', 'resume']
// resume continues whatever the checkpointed plan was, so it is not read-only by itself.
const READ_ONLY = new Set(['audit', 'remember', 'forget'])
export const DEFAULT_SINGLE = 'neubrutalism'
export const MODES = ['all', 'one', 'named', 'existing', 'count']

// Markers that turn following theme names into exclusions / comparisons.
const EXCLUDE_MARKERS = [
  'without', 'except', 'except for', 'excluding', 'exclude', 'but not', 'not', 'no', 'skip', 'minus',
  'leave out', 'drop', 'other than', 'apart from', 'never', "don't want", "don't use", "don't include",
  'do not want', 'do not use', 'do not include', 'avoid', 'besides', 'all but', 'everything but', 'anything but',
  'but no', 'but without', 'rest but', 'others but',
]
const COMPARE_MARKERS = [
  'like', 'similar to', 'inspired by', 'instead of', 'rather than', 'unlike', 'compared to', 'compared with',
  'vs', 'versus', 'than', 'as opposed to', 'reminiscent of', 'not like', "don't like", 'hate', 'dislike',
]
// Words that may sit between list items without ending a marker's reach.
const LIST_GLUE = new Set(['and', 'or', 'nor', 'the', 'theme', 'themes', 'style', 'styles', 'look', 'either', 'any', 'of', '&', '/'])

const COMPONENT_WORDS = {
  forms: ['form', 'forms', 'input', 'inputs', 'field', 'fields', 'select', 'selects', 'validation', 'checkbox', 'checkboxes', 'radio', 'radios', 'switch', 'switches'],
  tables: ['table', 'tables', 'grid', 'grids', 'pagination', 'rows'],
  charts: ['chart', 'charts', 'graph', 'graphs', 'legend', 'legends', 'visualization', 'visualizations'],
  buttons: ['button', 'buttons', 'toolbar', 'toolbars', 'links'],
  navigation: ['navigation', 'nav', 'sidebar', 'sidebars', 'header', 'headers', 'tabs', 'menu', 'menus'],
  overlays: ['dialog', 'dialogs', 'modal', 'modals', 'drawer', 'drawers', 'toast', 'toasts', 'notifications', 'popover', 'popovers', 'tooltips', 'overlays'],
  cards: ['card', 'cards', 'surfaces', 'panels'],
  states: ['loading', 'empty', 'error', 'states', 'skeletons'],
}
const PRESERVE_WORDS = ['layout', 'layouts', 'structure', 'markup', 'colors', 'colours', 'palette', 'typography', 'fonts', 'spacing', 'copy', 'behavior', 'behaviour', 'logic']
const PREF_KEYS = [
  [/touch target|tap target|hit area|target size|bigger targets/, 'geometry.targets'],
  [/corner|radius|radii|rounded/, 'geometry.radius'],
  [/shadow|elevation|depth/, 'geometry.elevation'],
  [/border|outline/, 'geometry.border'],
  [/font|typeface|typography|heading/, 'typography'],
  [/dense|density|compact|spacing|padding|roomy/, 'density'],
  [/motion|animation|animate/, 'motion'],
  [/colou?r|accent|palette/, 'palette'],
  [/default theme|single theme|one theme/, 'selection.defaultSingle'],
]

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s[—–]\s|—|–/g, ' , ')
    .match(/[a-z0-9'&/-]+|[.,;:!?()"]/g) ?? []
}

// A theme name can also be a product ("the Excel export page", "export to Excel"): not a theme request then.
const FILE_WORDS = new Set(['export', 'exports', 'import', 'imports', 'download', 'downloads', 'upload', 'uploads'])
const isFileMention = (tokens, start, end) =>
  FILE_WORDS.has(tokens[end]) || (['to', 'from', 'as', 'in'].includes(tokens[start - 1]) && FILE_WORDS.has(tokens[start - 2]))

/** Finds theme mentions (longest alias first) as token spans. */
function findMentions(tokens, registry) {
  const phrases = []
  for (const [key, id] of registry.names) phrases.push({ words: key.split('-'), id })
  // also allow the hyphen-split forms of names (e.g. "soft-ui" written "soft ui")
  phrases.sort((a, b) => b.words.length - a.words.length)
  const mentions = []
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens.slice(i).map((t) => normalizeName(t))
    const hit = phrases.find((p) => p.words.every((w, k) => tok[k] === w || (k === p.words.length - 1 && tok[k] === `${w}s`)) ||
      p.words.join('-') === tok[0])
    if (hit) {
      const len = hit.words.join('-') === tok[0] && hit.words.length > 1 ? 1 : hit.words.length
      if (!isFileMention(tokens, i, i + len)) mentions.push({ id: hit.id, start: i, end: i + len })
      i += len - 1
    }
  }
  return mentions
}

function markerBefore(tokens, start, markers) {
  // Longest marker ending right before `start`, skipping list glue and earlier list items.
  for (const m of [...markers].sort((a, b) => b.split(' ').length - a.split(' ').length)) {
    const words = m.split(' ')
    if (words.every((w, k) => tokens[start - words.length + k] === w)) return m
  }
  return null
}

function classifyMentions(tokens, mentions) {
  for (const m of mentions) m.role = 'include'
  // Walk mentions in order; a marker governs a run of mentions joined only by list glue.
  for (const m of mentions) {
    let p = m.start
    while (p > 0 && (LIST_GLUE.has(tokens[p - 1]) || tokens[p - 1] === ',')) p--
    const prev = mentions.find((o) => o.end === p)
    if (prev && prev !== m && tokens.slice(p, m.start).some((t) => LIST_GLUE.has(t) || t === ',')) {
      m.role = prev.role
      continue
    }
    // A marker may end anywhere between the walked-back point and the mention ("instead of the Glass").
    let neg = null
    let cmp = null
    for (let q = m.start; q >= p && !neg && !cmp; q--) {
      neg = markerBefore(tokens, q, EXCLUDE_MARKERS)
      cmp = markerBefore(tokens, q, COMPARE_MARKERS)
    }
    // "not like X" / "don't like X" are comparisons (rejections), not exclusion lists.
    if (cmp && (!neg || cmp.split(' ').length >= neg.split(' ').length)) m.role = 'compare'
    else if (neg) m.role = 'exclude'
  }
  return mentions
}

const CLAUSE_BREAK = new Set(['.', ',', ';', ':', '!', '?', '(', ')', 'but', 'however', 'though'])
const ACTION_VERBS = new Set(['add', 'apply', 'build', 'create', 'make', 'do', 'use', 'implement', 'include', 'give', 'want', 'install', 'ship', 'set', 'turn'])
const COMPARE_CUES = new Set(['like', 'liked', 'love', 'loved', 'similar', 'inspired', 'reminiscent', 'vibe', 'feel', 'feels', 'remind', 'reminds'])
const NEGATIONS = new Set(["don't", 'dont', 'not', 'never', 'no', "won't", "shouldn't", 'without'])

/**
 * Clause-level reading on top of the marker pass:
 * - a clause that negates an action verb ("don't actually add Aurora") excludes its themes;
 * - a clause that only expresses taste ("I liked how the old Glass looked") compares, not includes.
 */
function classifyClauses(tokens, mentions) {
  let start = 0
  for (let i = 0; i <= tokens.length; i++) {
    if (i < tokens.length && !CLAUSE_BREAK.has(tokens[i])) continue
    const inClause = mentions.filter((m) => m.start >= start && m.end <= i && m.role === 'include')
    if (inClause.length) {
      const words = tokens.slice(start, i)
      const negatedAction = words.some((w, k) => NEGATIONS.has(w) && words.slice(k + 1, k + 4).some((x) => ACTION_VERBS.has(x)))
      const hasAction = words.some((w) => ACTION_VERBS.has(w))
      const tasteOnly = !hasAction && words.some((w) => COMPARE_CUES.has(w))
      if (negatedAction) inClause.forEach((m) => (m.role = 'exclude'))
      else if (tasteOnly) inClause.forEach((m) => (m.role = 'compare'))
    }
    start = i + 1
  }
  return mentions
}

function has(text, re) {
  return re.test(text)
}

/** Natural-language request -> intent (no registry rules applied yet). */
export function parseRequest(request, registry) {
  const text = String(request).replace(/^\s*themewright\s*[:,-]?\s*/i, '').trim()
  const lower = text.toLowerCase()
  const tokens = tokenize(text)
  const mentions = classifyClauses(tokens, classifyMentions(tokens, findMentions(tokens, registry)))
  const include = [...new Set(mentions.filter((m) => m.role === 'include').map((m) => m.id))]
  const exclude = [...new Set(mentions.filter((m) => m.role === 'exclude').map((m) => m.id))]
  const compare = [...new Set(mentions.filter((m) => m.role === 'compare').map((m) => m.id))].filter((id) => !include.includes(id))

  const intent = { action: 'apply', mode: 'all', include, exclude, compare, components: [], preserve: [], notes: [] }

  // New theme: "add/create a (new) theme called|named X" where X is not a known theme.
  const named = text.match(/\btheme\s+(?:called|named)\s+["'“]?([A-Za-z][\w -]{0,40}?)["'”]?(?:\s+(?:with|that|for|which|to|and)\b|[.,;!?]|$)/i) ??
    text.match(/\bnew\s+theme\s*[:,-]?\s+["'“]?([A-Z][\w-]{1,31})/)
  if (named && !resolveThemeName(registry, named[1])) {
    intent.action = 'add'
    intent.newTheme = { name: named[1].trim(), id: normalizeName(named[1]) }
  } else if (named) {
    if (!intent.include.includes(resolveThemeName(registry, named[1]))) intent.include.push(resolveThemeName(registry, named[1]))
  }

  if (intent.action !== 'add') {
    if (has(lower, /^(please\s+)?(resume|continue|pick up)\b|\b(resume|continue)\b.*\b(previous|last|interrupted|earlier|unfinished)\b/)) intent.action = 'resume'
    else if (has(lower, /\b(forget|reset|clear|drop)\b.*\b(preference|preferences|memory|remembered)\b|\bforget\b/)) intent.action = 'forget'
    else if (has(lower, /\b(remember|from now on|going forward|always (use|prefer|make)|note that i prefer|i prefer)\b/)) intent.action = 'remember'
    else if (has(lower, /\b(remove|uninstall|delete|get rid of)\b/) && include.length) intent.action = 'remove'
    else if (has(lower, /\b(audit|review|inspect|assess|evaluate|critique|report on|plan|check)\b/) &&
      !has(lower, /\b(fix|apply|implement|then (improve|polish|fix)|and (improve|polish|fix|apply))\b/)) intent.action = 'audit'
    else if (has(lower, /\b(improve|refine|polish|tweak|tune|fix|upgrade|harden|tighten)\b/)) intent.action = 'improve'
  }

  // How many themes: "one/a/single theme" without a name -> one; explicit names -> named.
  if (intent.include.length) intent.mode = 'named'
  else if (has(lower, /\b(one|a|an|single|1)\s+(premium\s+|new\s+|nice\s+|good\s+|beautiful\s+|modern\s+|clean\s+)*theme\b/) && !has(lower, /\b(all|every)\b/)) intent.mode = 'one'
  else if (has(lower, /\b(two|three|four|2|3|4)\s+(\w+\s+)?themes\b/)) intent.mode = 'count'

  if (intent.action === 'improve' && !intent.include.length) intent.mode = 'existing'
  if (has(lower, /\b(existing|current|installed)\s+themes?\b/)) intent.mode = intent.include.length ? 'named' : 'existing'

  for (const [group, words] of Object.entries(COMPONENT_WORDS)) {
    if (tokens.some((t) => words.includes(t))) intent.components.push(group)
  }
  // "without changing/touching layout", "keep the layout", "don't change colours"
  for (const w of PRESERVE_WORDS) {
    const re = new RegExp(`\\b(without (changing|touching|altering|modifying)|keep(ing)?|preserve|preserving|don'?t (change|touch)|do not (change|touch)|leave)\\b[\\w\\s,]*\\b${w}\\b`)
    if (re.test(lower)) intent.preserve.push(w.replace(/s$/, '').replace('colour', 'color').replace('behaviour', 'behavior'))
  }
  intent.preserve = [...new Set(intent.preserve)]

  if (intent.action === 'remember' || intent.action === 'forget') {
    const key = PREF_KEYS.find(([re]) => re.test(lower))?.[1] ?? 'note'
    const level = has(lower, /\b(all (my )?(projects|apps)|everywhere|globally|wherever|every project|always, everywhere|personal)\b/) ? 'personal' : 'project'
    const value = text.replace(/^(please\s+)?(remember|from now on|going forward|i prefer|note that i prefer)\s*[:,-]?\s*(that\s*)?(i\s+(prefer|like|want)\s+)?/i, '').replace(/\s*(for|in) (this|the) (project|app|repo)\.?$/i, '').trim()
    intent.preference = { key, value, level, theme: intent.include[0] ?? null, component: intent.components[0] ?? null }
  }
  if (compare.length) intent.notes.push(`mentioned for comparison only (design reference, not implemented): ${compare.join(', ')}`)
  return intent
}

/**
 * Validates an intent (parsed or agent-written) and applies the selection rules.
 * ctx: { registry, installed: string[], prefs: effective preference map }
 * Returns { ok, errors, plan }.
 */
export function resolveIntent(intent, { registry, installed = [], prefs = {} }) {
  const errors = []
  const notes = [...(intent.notes ?? [])]
  if (!ACTIONS.includes(intent.action)) errors.push(`unknown action "${intent.action}" (expected one of ${ACTIONS.join(', ')})`)
  const toId = (name) => {
    const id = resolveThemeName(registry, name)
    if (!id) errors.push(`unknown theme "${name}" (known: ${[...registry.themes.keys()].join(', ')})`)
    return id
  }
  const include = (intent.include ?? []).map(toId).filter(Boolean)
  const exclude = (intent.exclude ?? []).map(toId).filter(Boolean)
  const compare = (intent.compare ?? []).map(toId).filter(Boolean)
  const all = [...registry.themes.keys()]
  const known = installed.filter((id) => registry.themes.has(id))
  const both = include.filter((id) => exclude.includes(id))
  if (both.length) errors.push(`theme(s) both requested and excluded: ${both.join(', ')}`)

  let themes = []
  const mode = intent.mode ?? (include.length ? 'named' : 'all')
  if (!MODES.includes(mode)) errors.push(`unknown mode "${mode}" (expected one of ${MODES.join(', ')})`)
  if (intent.preference && !['personal', 'project'].includes(intent.preference.level ?? 'project')) errors.push(`unknown preference level "${intent.preference.level}" (personal | project)`)
  if (intent.action === 'add') {
    const id = intent.newTheme?.id && normalizeName(intent.newTheme.id)
    if (!id) errors.push('add needs newTheme.name')
    else if (registry.themes.has(id) || resolveThemeName(registry, id)) errors.push(`theme "${id}" already exists; use improve`)
    themes = id ? [id] : []
  } else if (mode === 'named') {
    themes = include
  } else if (mode === 'one') {
    // Explicit instruction > saved preference > toolkit default.
    const order = [prefs['selection.defaultSingle'], DEFAULT_SINGLE, ...all].filter((id) => id && registry.themes.has(id))
    themes = [order.find((id) => !exclude.includes(id))].filter(Boolean)
    if (prefs['selection.defaultSingle'] && themes[0] === prefs['selection.defaultSingle'] && themes[0] !== DEFAULT_SINGLE) notes.push(`single theme from saved preference: ${themes[0]}`)
  } else if (mode === 'existing') {
    themes = known.filter((id) => !exclude.includes(id))
    if (!themes.length) errors.push('no ThemeWright themes are installed in this project yet; name the theme(s) to work on')
  } else if (mode === 'count') {
    errors.push('a number of unnamed themes was requested; name them or say "all"')
  } else if (intent.action === 'audit' || intent.action === 'resume') {
    themes = (known.length ? known : all).filter((id) => !exclude.includes(id))
  } else {
    themes = all.filter((id) => !exclude.includes(id))
  }
  if (intent.action === 'resume') notes.push('continue the plan stored in the newest unfinished checkpoint (themewright resume)')
  if (['remember', 'forget', 'resume'].includes(intent.action)) themes = intent.action === 'remember' || intent.action === 'forget' ? include : []

  const plan = {
    action: intent.action,
    mode,
    themes,
    excluded: exclude,
    comparedOnly: compare,
    // Installed themes not being worked on stay untouched, unless the action removes them.
    preserveThemes: intent.action === 'remove' ? known.filter((id) => !themes.includes(id)) : known.filter((id) => !themes.includes(id)),
    removeThemes: intent.action === 'remove' ? themes : [],
    readOnly: READ_ONLY.has(intent.action),
    implements: ['apply', 'improve', 'add'].includes(intent.action),
    components: intent.components ?? [],
    preserve: intent.preserve ?? [],
    newTheme: intent.newTheme ?? null,
    preference: intent.preference ?? null,
    notes,
  }
  return { ok: errors.length === 0, errors, plan }
}

export function planRequest(request, ctx) {
  const intent = parseRequest(request, ctx.registry)
  return { intent, ...resolveIntent(intent, ctx) }
}

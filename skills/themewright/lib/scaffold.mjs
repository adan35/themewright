// Creates a new theme directory that satisfies the contract's shape but is
// deliberately invalid (TODO placeholders) until every field is authored.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { REQUIRED_FIELDS, normalizeName, resolveThemeName } from './registry.mjs'

const T = 'TODO'
const TEMPLATE = {
  aliases: [],
  intent: `${T}: one sentence on the feeling and the job of this theme`,
  characteristics: [`${T}: 3-5 distinguishing traits that make it unlike the other themes`],
  tokens: { palette: `${T}: light and dark values`, semantic: `${T}: semantic roles`, surfaces: `${T}: surface hierarchy` },
  typography: { display: T, body: T, numerals: T },
  geometry: { radius: T, border: T, controlHeights: T, elevation: T },
  components: { buttons: T, inputs: T, tables: T, charts: T, overlays: T, navigation: T },
  states: { hover: T, pressed: T, focus: T, selected: T, disabled: T, error: T },
  appearance: { strategy: T, light: T, dark: T },
  motion: { default: T, reduced: T },
  accessibility: { contrast: T, fallbacks: T, forcedColors: T },
  performance: [T],
  antiPatterns: [T],
  acceptance: [T],
  evals: [T],
}

export function scaffoldTheme({ name, dir, registry }) {
  const id = normalizeName(name)
  if (!/^[a-z][a-z0-9-]{1,31}$/.test(id)) throw new Error(`"${name}" does not make a valid theme id`)
  if (resolveThemeName(registry, name)) throw new Error(`a theme called "${name}" already exists (${resolveThemeName(registry, name)})`)
  const target = join(dir, id)
  if (existsSync(target)) throw new Error(`${target} already exists`)
  mkdirSync(target, { recursive: true })
  const theme = { contract: 1, id, name: name.trim(), version: '0.1.0', ...TEMPLATE, spec: 'spec.md' }
  // keep key order identical to the contract for easy review
  const ordered = Object.fromEntries(Object.keys(REQUIRED_FIELDS).map((k) => [k, theme[k]]))
  writeFileSync(join(target, 'theme.json'), JSON.stringify(ordered, null, 2) + '\n')
  writeFileSync(join(target, 'spec.md'), `# ${name.trim()} — implementation spec (v0.1.0)

${T}: replace every section, then run \`themewright validate\`.

## Design intent
## Tokens (light / dark table, ThemeWright --th-* vocabulary)
## Surfaces
## Typography
## Components (buttons, inputs, selection controls, tabs, tables, charts, overlays, navigation, states)
## Appearance (light / dark)
## Motion and reduced motion
## Accessibility and rendering fallbacks
## Performance
## Anti-patterns
## Acceptance checks
`)
  return { id, dir: target }
}

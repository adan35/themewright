#!/usr/bin/env node
// The stylesheets the browser harness tests (fixture/) are the ones the plugin ships. This copies them into the skills;
// `--check` fails when a copy is out of date.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const pairs = readdirSync(join(ROOT, 'fixture/themes')).filter((f) => f.endsWith('.css'))
  .map((f) => [`fixture/themes/${f}`, `skills/themewright/themes/${f.slice(0, -4)}/theme.css`])
pairs.push(['fixture/base.css', 'skills/studio/kit/foundation.css'])
for (const f of readdirSync(join(ROOT, 'fixture/fonts'))) pairs.push([`fixture/fonts/${f}`, `skills/themewright/themes/fonts/${f}`])

// The fixture keeps an app's own 1px press on purpose, to prove that themes cancel it. New screens start without it and with the system font.
const source = (from) => { const b = readFileSync(join(ROOT, from)); return from === 'fixture/base.css' ? Buffer.from(b.toString().replace('--th-press: translateY(1px)', '--th-press: none').replaceAll("'Inter Display', Inter, ", '').replaceAll('Inter, ', '').replace('Fixture base: a plain', 'Foundation: a plain')) : b }
const stale = pairs.filter(([from, to]) => !existsSync(join(ROOT, to)) || !source(from).equals(readFileSync(join(ROOT, to))))
if (process.argv.includes('--check')) {
  if (stale.length) { console.error(`out of date, run "npm run sync": ${stale.map(([, to]) => to).join(', ')}`); process.exit(1) }
} else for (const [from, to] of stale) { mkdirSync(dirname(join(ROOT, to)), { recursive: true }); writeFileSync(join(ROOT, to), source(from)); console.log(to) }

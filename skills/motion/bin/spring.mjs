#!/usr/bin/env node
// Prints a spring as CSS: node spring.mjs --duration 0.4 --bounce 0.15 [--name snappy]
import { toLinear, spring } from '../kit/spring.js'

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] }
if (process.argv.includes('--help')) {
  console.log('spring.mjs --duration <seconds, 0.4> --bounce <-1..1, 0> [--name <token name, spring>]\nPrints --<name> and --<name>-ms for CSS, with a cubic-bezier fallback, and the stiffness/damping for JS libraries.')
  process.exit(0)
}
try {
  const options = { duration: Number(arg('duration', 0.4)), bounce: Number(arg('bounce', 0)) }
  const name = arg('name', 'spring')
  if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`"${name}" is not a token name (lowercase letters, digits, hyphens)`)
  const { easing, ms } = toLinear(options)
  const s = spring(options)
  const fallback = options.bounce > 0.05 ? 'cubic-bezier(.34, 1.3, .64, 1)' : 'cubic-bezier(.22, 1, .36, 1)'
  console.log(`/* spring: duration ${options.duration}s, bounce ${options.bounce} (JS libraries: mass 1, stiffness ${s.stiffness.toFixed(1)}, damping ${s.damping.toFixed(1)}) */
:root { --${name}: ${fallback}; --${name}-ms: ${ms}ms; }
@supports (transition-timing-function: linear(0, 1)) { :root { --${name}: ${easing}; } }`)
} catch (e) {
  console.error(e.message)
  process.exit(1)
}

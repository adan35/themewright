// Spring maths for interfaces. No dependencies, no DOM: works in the browser and in Node.
// `duration` is the perceived length in seconds, `bounce` runs from -1 (heavy) over 0 (no overshoot) to 1.
// Same two numbers as SwiftUI's Spring(duration:bounce:), so values carry over from native specs.

/** @returns {{ value(t: number, v0?: number): number, settle(v0?: number): number, stiffness: number, damping: number }} */
export function spring({ duration = 0.4, bounce = 0 } = {}) {
  if (!(duration > 0)) throw new RangeError('duration must be above 0 seconds')
  if (!(bounce > -1 && bounce < 1)) throw new RangeError('bounce must be between -1 and 1')
  const w = (2 * Math.PI) / duration
  const z = bounce >= 0 ? 1 - bounce : 1 / (1 + bounce)
  /** Progress 0 -> 1 after `t` seconds, entering with speed `v0` (in distances per second). */
  const value = (t, v0 = 0) => {
    if (t <= 0) return 0
    if (Math.abs(z - 1) < 1e-6) return 1 - Math.exp(-w * t) * (1 + (w - v0) * t)
    if (z < 1) {
      const wd = w * Math.sqrt(1 - z * z)
      return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w - v0) / wd) * Math.sin(wd * t))
    }
    const s = w * Math.sqrt(z * z - 1)
    const [a, b] = [-z * w + s, -z * w - s]
    const k = (-v0 - b) / (a - b)
    return 1 - (k * Math.exp(a * t) + (1 - k) * Math.exp(b * t))
  }
  /** Seconds until it stays within 0.1% of the target: the number CSS needs as its duration. */
  const settle = (v0 = 0) => {
    let last = 0
    for (let t = 0; t < 10; t += 0.005) if (Math.abs(1 - value(t, v0)) > 0.001) last = t
    return last + 0.005
  }
  return { value, settle, stiffness: w * w, damping: 2 * z * w }
}

/** The same spring as a CSS easing: `{ easing: 'linear(…)', ms }`. Use both together, or the shape is wrong. */
export function toLinear(options, { v0 = 0, tolerance = 0.004 } = {}) {
  const s = spring(options)
  const end = s.settle(v0)
  const n = 160
  const points = Array.from({ length: n + 1 }, (_, i) => [i / n, s.value((i / n) * end, v0)])
  points[n][1] = 1
  // Keep only the points a straight line cannot replace (Ramer-Douglas-Peucker).
  const keep = (a, b) => {
    let worst = tolerance, at = -1
    for (let i = a + 1; i < b; i += 1) {
      const line = points[a][1] + ((points[b][1] - points[a][1]) * (i - a)) / (b - a)
      if (Math.abs(points[i][1] - line) > worst) { worst = Math.abs(points[i][1] - line); at = i }
    }
    return at < 0 ? [] : [...keep(a, at), at, ...keep(at, b)]
  }
  const num = (v) => String(Number(v.toFixed(4)))
  const stops = [0, ...keep(0, n), n].map((i) => (i === 0 || i === n ? num(points[i][1]) : `${num(points[i][1])} ${num(points[i][0] * 100)}%`))
  return { easing: `linear(${stops.join(', ')})`, ms: Math.round(end * 1000) }
}

/** Where a flick ends: `position + project(velocity)`. Velocity in px per second; `rate` is the scroll deceleration. */
export const project = (velocity, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate)

/** Past an edge, follow the finger less and less: `over` px dragged in a box of `size` px. */
export const rubberband = (over, size, give = 0.55) => Math.sign(over) * (1 - 1 / ((Math.abs(over) * give) / size + 1)) * size

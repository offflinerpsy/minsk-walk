import survey from '../data/kupala-theatre-shapes.json' with { type: 'json' }
const [ox, oz] = survey.origin,
  [c, s] = survey.basis
export const toKupala = (x, z) => [
  (x - ox) * c + (z - oz) * s,
  (z - oz) * c - (x - ox) * s,
]
export const fromKupala = (u, v) => [ox + u * c - v * s, oz + u * s + v * c]
export const kupalaOrigin = survey.origin
export const kupalaBasis = survey.basis
export const kupalaParts = survey.parts
export const kupalaSteps = Object.freeze([
  { width: 3.1, from: -0.424, to: 1.34, rise: 0.285 },
  { width: 3.26, from: 1.34, to: 1.86, rise: 0.145 },
])
export function kupalaFloor(x, z, terrain) {
  if (Math.abs(x - ox) > 4 || z < oz - 1 || z > oz + 3) return null
  const [u, v] = toKupala(x, z)
  const tread = kupalaSteps.find(
    (p) => Math.abs(u) <= p.width * 0.5 && v >= p.from && v <= p.to,
  )
  return tread ? Math.max(terrain(x, z), terrain(ox, oz) + tread.rise) : null
}
const outline = survey.parts[survey.outerWay].ring
export function kupalaBlocked(x, z) {
  if (x < 351 || x > 407 || z < 648 || z > 724) return false
  const [u, v] = toKupala(x, z)
  // Gate-side plinth, plaque brackets and rustication reach 0.238 m in front
  // of the survey plane. Include the visitor shoulder margin, only outside
  // the opening; the public tread, approach and street remain open.
  if (Math.abs(u) >= 1.065 && Math.abs(u) <= 6.77 && v > 0 && v < 0.414) return true
  let inside = false
  for (let i = 0; i < outline.length; i++) {
    const [a, b] = outline[i],
      [p, q] = outline[(i + 1) % outline.length]
    if (b > v !== q > v && u < ((p - a) * (v - b)) / (q - b) + a)
      inside = !inside
    const dx = p - a,
      dz = q - b,
      t = Math.max(
        0,
        Math.min(1, ((u - a) * dx + (v - b) * dz) / (dx * dx + dz * dz)),
      )
    if (Math.hypot(u - a - t * dx, v - b - t * dz) < 0.24) return true
  }
  return inside
}

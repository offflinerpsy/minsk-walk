import forms from '../data/circus-shapes.json' with { type: 'json' }

// Metro-scale visitor coordinates shared by the drawing and the walking surface.
export const center = [710.51, 326.257],
  stageDatum = 5.56,
  toRad = (d) => (d * Math.PI) / 180
export const xy = (r, d) => [center[0] + r * Math.sin(toRad(d)), center[1] + r * Math.cos(toRad(d))]
export const polar = (x, z) => [
  Math.hypot(x - center[0], z - center[1]),
  (Math.atan2(x - center[0], z - center[1]) * 180) / Math.PI,
]
export const ring = (id) => forms[id].ring
export const centroid = (id) =>
  ring(id).reduce((a, p) => [a[0] + p[0] / ring(id).length, a[1] + p[1] / ring(id).length], [0, 0])
export const porticoColumns = Array.from({ length: 10 }, (_, i) => centroid(1147371544 + i))
export const insideRing = (p, x, z) => {
  let yes = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i],
      [c, d] = p[j]
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) yes = !yes
  }
  return yes
}
export const stepSector = (d) => d >= -179.7 && d <= -99.1
export function circusFloor(x, z, terrain) {
  if (x < 670 || x > 712 || z < 284 || z > 328) return null
  const [r, d] = polar(x, z)
  if (!stepSector(d) || r > 38.65 || r < 25.0) return null
  const outer = terrain(...xy(38.65, d))
  const i = Math.max(1, Math.min(6, Math.ceil((38.65 - r) / 0.64)))
  return outer + ((stageDatum - outer) * i) / 6
}
export function circusBlocked(x, z) {
  if (x < 674 || x > 786 || z < 268 || z > 399) return false
  if (x > 727 && x < 751 && z > 268 && z < 291) {
    const ticket = ring(155145676)
    if (
      insideRing(ticket, x, z) ||
      ticket.some(([a, b], i) => {
        const [u, v] = ticket[(i + 1) % ticket.length],
          dx = u - a,
          dz = v - b,
          t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)))
        return Math.hypot(x - a - t * dx, z - b - t * dz) < 0.84
      })
    )
      return true
  }
  const [r, d] = polar(x, z)
  for (const side of [-178, -99.8]) {
    const [a, b] = xy(31, side),
      f = toRad(side),
      X = x - a,
      Z = z - b
    if (
      Math.abs(X * Math.cos(f) - Z * Math.sin(f)) <= 1.38 &&
      Math.abs(X * Math.sin(f) + Z * Math.cos(f)) <= 3.29
    )
      return true
  }
  if (stepSector(d) && r > 26.1 && r < 40) {
    return porticoColumns.some(([u, v]) => Math.hypot(x - u, z - v) < 1.13)
  }
  return r < 29.18 || insideRing(ring(1118730334), x, z)
}

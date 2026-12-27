import city from '../data/city.json' with { type: 'json' }
import levels from '../data/heights.json' with { type: 'json' }
import points from '../data/places.json' with { type: 'json' }
export { city, points }
export const R = city.r,
  edge = R - 140,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const project = (lat, lon) => [(lon - 27.557) * 65700, (53.907 - lat) * 111300]
export const samples = Math.sqrt(levels.length)
const half = (samples - 1) / 2
export function ground(x, z) {
  let a = clamp((x / R + 1) * half, 0, samples - 1.001),
    b = clamp((z / R + 1) * half, 0, samples - 1.001),
    i = Math.floor(a) + Math.floor(b) * samples
  a %= 1
  b %= 1
  return (
    0.1 *
    ((levels[i] * (1 - a) + levels[i + 1] * a) * (1 - b) +
      (levels[i + samples] * (1 - a) + levels[i + samples + 1] * a) * b)
  )
}
export function inside(x, z, path) {
  let c = false
  for (let i = 0, j = path.length - 2; i < path.length; j = i, i += 2) {
    const y = path[i + 1],
      yy = path[j + 1]
    if (y > z != yy > z && x < ((path[j] - path[i]) * (z - y)) / (yy - y) + path[i]) c = !c
  }
  return c
}
const contains = (x, z, p) => inside(x, z, p[0]) && !p.slice(1).some((r) => inside(x, z, r))
const index = new Map(),
  cell = (x, z) => Math.floor(x / 40) * 1000 + Math.floor(z / 40)
for (let b of city.buildings) {
  let p = b[1][0],
    xs = p.filter((v, i) => !(i % 2)),
    zs = p.filter((v, i) => i % 2)
  b.cx = (Math.min(...xs) + Math.max(...xs)) / 2
  b.cz = (Math.min(...zs) + Math.max(...zs)) / 2
  for (let i = Math.floor(Math.min(...xs) / 40); i <= Math.floor(Math.max(...xs) / 40); i++)
    for (let j = Math.floor(Math.min(...zs) / 40); j <= Math.floor(Math.max(...zs) / 40); j++) {
      let id = i * 1000 + j
      if (!index.has(id)) index.set(id, [])
      index.get(id).push(b)
    }
}
const bridges = city.roads.filter((r) => r[2])
function bridge(x, z) {
  for (let [, w, , p] of bridges) {
    for (let i = 2; i < p.length; i += 2) {
      const u = p[i] - p[i - 2],
        v = p[i + 1] - p[i - 1],
        a = x - p[i - 2],
        b = z - p[i - 1],
        t = clamp((a * u + b * v) / (u * u + v * v || 1), 0, 1)
      if ((a - t * u) ** 2 + (b - t * v) ** 2 < (w / 2 + 0.5) ** 2) return true
    }
  }
  return false
}
export const houseAt = (x, z) => index.get(cell(x, z))?.find((b) => contains(x, z, b[1]))
// The importer unions the rivers first. Even/odd scans count islands as land.
// Bucket edges by latitude to keep walking and large reachability checks cheap.
const banks = new Map()
for (const poly of city.water)
  for (const ring of poly) {
    for (let i = 2; i < ring.length; i += 2) {
      const x = ring[i - 2],
        z = ring[i - 1],
        v = ring[i + 1]
      if (z === v) continue
      const edge = [x, z, v, (ring[i] - x) / (v - z)]
      for (let j = Math.floor(Math.min(z, v) / 20); j <= Math.floor(Math.max(z, v) / 20); j++) {
        if (!banks.has(j)) banks.set(j, [])
        banks.get(j).push(edge)
      }
    }
  }
export function inRiver(x, z) {
  let c = false
  const edges = banks.get(Math.floor(z / 20))
  if (edges) for (const [u, a, b, slope] of edges) if (a > z !== b > z && x < u + slope * (z - a)) c = !c
  return c
}
export const wet = (x, z) => inRiver(x, z) && !bridge(x, z)
export const pass = (x, z) => Math.abs(x) < edge && Math.abs(z) < edge && !houseAt(x, z) && !wet(x, z)
export function landing(x, z) {
  x = clamp(x, -edge + 1, edge - 1)
  z = clamp(z, -edge + 1, edge - 1)
  if (pass(x, z)) return [x, z]
  for (let r = 1; r < 250; r += 1.5)
    for (let i = 0; i < 32; i++) {
      let a = x + r * Math.cos((i * Math.PI) / 16),
        b = z + r * Math.sin((i * Math.PI) / 16)
      if (pass(a, b)) return [a, b]
    }
  return [-111, 367]
}
for (let p of points) [p.x, p.z] = project(p.lat, p.lon)
export const rand = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

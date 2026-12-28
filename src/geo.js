import { createUnderpasses } from './underpasses.js'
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
// The untagged pathway width for way 258255181 is a generic import default.
// Match its mapped centreline, then use the same curved profile for the
// camera, pedestrians, collision and geometry. Measurements above water are estimates.
// Keep the last mapped axis if a new extract renumbers or splits this way.
// The bridge test alerts contributors when the import needs reconciling.
export const islandSpan = bridges.find((r) => r[7] === 258255181 && r[3].length === 4) ?? [
  0,
  2,
  1,
  [-71.2, -296.7, -121.4, -313.4],
  '',
  0,
  0,
  258255181,
]
export const spanWidth = 4.8
// Shared with the visible rows; the collision strip accounts for the curb and
// a small walking clearance. The end faces remain open between the two rails.
export const spanRailOffset = spanWidth / 2 - 0.07
const railClearance = 0.13, railInner = spanRailOffset - railClearance, railOuter = spanRailOffset + railClearance
const [ax, az, bx, bz] = islandSpan[3]
export const lengthOfSpan = Math.hypot(bx - ax, bz - az)
const dx = (bx - ax) / lengthOfSpan,
  dz = (bz - az) / lengthOfSpan
const y0 = ground(ax, az),
  y1 = ground(bx, bz)
export const deckAt = (t) => y0 + (y1 - y0) * t + 0.042 + 2.23 * 4 * t * (1 - t)
export function onSpan(x, z) {
  const u = x - ax,
    v = z - az
  if (Math.abs(u) + Math.abs(v) > 80) return -1
  if (Math.abs(u * dz - v * dx) > spanWidth / 2 - 0.18) return -1
  const t = (u * dx + v * dz) / lengthOfSpan
  return t < 0 || t > 1 ? -1 : t
}
// Terrain is triangles, not a bilinear patch: match PlaneGeometry's b–d diagonal.
export const terrainStep = 2 * R / (samples - 1)
export function groundTriangle(x,z) {
  const u=clamp((x+R)/terrainStep,0,samples-1.000001), v=clamp((z+R)/terrainStep,0,samples-1.000001)
  const i=Math.floor(u)+Math.floor(v)*samples, a=u%1, b=v%1
  return .1 * (a+b <= 1
    ? (1-a-b)*levels[i] + a*levels[i+1] + b*levels[i+samples]
    : (a+b-1)*levels[i+samples+1] + (1-a)*levels[i+samples] + (1-b)*levels[i+1])
}
// Modelled short transition between the level kerb end and the sloping shore.
export const apronLength = 2.6
export function spanPoint(s, side = 0) {
  return [ax + s * dx - side * dz, az + s * dz + side * dx]
}
export function approachY(s, side) {
  const end = s < lengthOfSpan/2 ? 0 : lengthOfSpan, u = Math.min(1, Math.abs(s-end) / apronLength)
  const [x,z] = spanPoint(s, side)
  return deckAt(end ? 1 : 0) * (1-u) + groundTriangle(x,z) * u
}
export function surface(x, z) {
  const t = onSpan(x, z)
  if (t >= 0) return deckAt(t)
  const s = (x-ax)*dx + (z-az)*dz, side = -(x-ax)*dz + (z-az)*dx
  if (Math.abs(side) <= 2.24 && ((s >= -apronLength && s <= 0) || (s >= lengthOfSpan && s <= lengthOfSpan+apronLength)))
    return approachY(s, side)
  return ground(x,z)
}
function bridge(x, z) {
  if (onSpan(x, z) >= 0) return true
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
// Sweep the whole step against the finite rail strips, not just its endpoint.
// In particular a diagonal can enter and leave a strip around a rail tip.
const minX = Math.min(ax,bx)-railOuter, maxX = Math.max(ax,bx)+railOuter,
  minZ = Math.min(az,bz)-railOuter, maxZ = Math.max(az,bz)+railOuter
function hitsSpanRail(x,z,X=x,Z=z) {
  if ((x<minX && X<minX)||(x>maxX && X>maxX)||(z<minZ && Z<minZ)||(z>maxZ && Z>maxZ)) return false
  const s=(x-ax)*dx+(z-az)*dz, side=-(x-ax)*dz+(z-az)*dx,
    ds=(X-x)*dx+(Z-z)*dz, dw=-(X-x)*dz+(Z-z)*dx
  // Limit the swept interval to the physical length; beyond each end one
  // may fan out over the bank. Tolerance absorbs metre-to-world roundoff.
  let lo=0, hi=1
  if (Math.abs(ds)<1e-10) {
    if (s < -1e-9 || s > lengthOfSpan+1e-9) return false
  } else {
    const ta=-s/ds, tb=(lengthOfSpan-s)/ds
    lo=Math.max(lo,Math.min(ta,tb)); hi=Math.min(hi,Math.max(ta,tb)); if (lo>hi) return false
  }
  const a=side+lo*dw,b=side+hi*dw, left=Math.min(a,b),right=Math.max(a,b)
  return (right>railInner+1e-9 && left<railOuter-1e-9) ||
         (right>-railOuter+1e-9 && left<-railInner-1e-9)
}
export const pass = (x, z) => Math.abs(x) < edge && Math.abs(z) < edge && !hitsSpanRail(x,z) && !houseAt(x, z) && !wet(x, z)
export function landing(x, z) {
  x = clamp(x, -edge + 1, edge - 1)
  z = clamp(z, -edge + 1, edge - 1)
  if (pass(x, z) && !blockedSurface(x, z)) return [x, z]
  for (let r = 1; r < 250; r += 1.5)
    for (let i = 0; i < 32; i++) {
      let a = x + r * Math.cos((i * Math.PI) / 16),
        b = z + r * Math.sin((i * Math.PI) / 16)
      if (pass(a, b) && !blockedSurface(a, b)) return [a, b]
    }
  return [-111, 367]
}
for (let p of points) [p.x, p.z] = project(p.lat, p.lon)
export const rand = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const { passages, underpassFloor, underpassPaths, walkStep: stepOnFloor, blockedSurface } = createUnderpasses(
  surface,
  pass,
)

export function walkStep(x,z,floorY,X,Z) {
  return hitsSpanRail(x,z,X,Z) ? null : stepOnFloor(x,z,floorY,X,Z)
}

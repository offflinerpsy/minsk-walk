import {museumRise,cheek,treeStem,museumNearby,portalBlocked,portalCrossing,museumBenchBlocked,museumBenchCrossing,createMuseumEndCollision,createMuseumFrontCollision,riser,cx as museumX,cz as museumZ} from './kupalaThreshold.js'
import {museumForecourtBlocked,museumForecourtCrossing} from './kupalaForecourt.js'
import { parkBarrier, parkTreeCrossing, parkBenchCrossing, treadAt } from './kupalaParkLayout.js'
import { lift as crossingLift, crossingBlocked, crossingRoad, crossingLanding } from './additions/kupala-crossing-logic.js'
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
const museumFrontCollision=createMuseumFrontCollision()
const museumEndCollision=createMuseumEndCollision(ground)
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
// Use the terrain triangle (rather than the bilinear DEM) for the small
// walk patch; camera supports and painted kerbs then share the same datum.
export function crossingBase(x,z){
  const h=2*R/(samples-1),a=Math.floor(x/h)*h,b=Math.floor(z/h)*h,u=(x-a)/h,v=(z-b)/h;
  return u+v<=1?ground(a,b)*(1-u-v)+ground(a+h,b)*u+ground(a,b+h)*v:
    ground(a+h,b+h)*(u+v-1)+ground(a+h,b)*(1-v)+ground(a,b+h)*(1-u)
}
export function surface(x, z) {
  if (Math.abs(x-museumX)<7 && Math.abs(z-museumZ)<7) {
    const rise = museumRise(x,z)
    if (rise!==null) return ground(museumX,museumZ)+rise
  }
  const t = onSpan(x, z)
  if(t>=0)return deckAt(t)
  if(x>613&&x<650&&z>253&&z<312)return crossingBase(x,z)+crossingLift(x,z)
  return treadAt(x,z,ground) ?? ground(x,z)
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
export const pass = (x, z) => Math.abs(x) < edge && Math.abs(z) < edge && !houseAt(x, z) && !wet(x, z) && !parkBarrier(x,z) && !treeStem(x,z) && !museumBenchBlocked(x,z) && !museumForecourtBlocked(x,z) && !museumEndCollision.blocked(x,z) && !museumFrontCollision.blocked(x,z) && !(museumNearby(x,z) && (cheek(x,z) || portalBlocked(x,z))) && !crossingBlocked(x,z)
export function landing(x, z) {
  x = clamp(x, -edge + 1, edge - 1)
  z = clamp(z, -edge + 1, edge - 1)
  ;[x, z] = crossingLanding(x, z)
  if (!crossingRoad(x, z) && pass(x, z) && !blockedSurface(x, z)) return [x, z]
  for (let r = 1; r < 250; r += 1.5)
    for (let i = 0; i < 32; i++) {
      let a = x + r * Math.cos((i * Math.PI) / 16),
        b = z + r * Math.sin((i * Math.PI) / 16)
      if (!crossingRoad(a, b) && pass(a, b) && !blockedSurface(a, b)) return [a, b]
    }
  return [-111, 367]
}
for (let p of points) [p.x, p.z] = project(p.lat, p.lon)
export const rand = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const { passages, underpassFloor, underpassPaths, walkStep: stepCity, blockedSurface } = createUnderpasses(
  surface,
  pass,
)

// Preserve the same physical tread and reject paths through the museum portal
// before evaluating the endpoint; everything outside the museum keeps the city rule.
export function walkStep(x,z,floorY,X,Z) {
  if(parkTreeCrossing(x,z,X,Z)||parkBenchCrossing(x,z,X,Z)||portalCrossing(x,z,X,Z)||museumBenchCrossing(x,z,X,Z)||museumForecourtCrossing(x,z,X,Z)||museumEndCollision.crossing(x,z,X,Z)||museumFrontCollision.crossing(x,z,X,Z)) return null
  const next=stepCity(x,z,floorY,X,Z)
  if(next!==null&&museumNearby(X,Z)&&(museumRise(x,z)!==null||museumRise(X,Z)!==null)&&Math.abs(next-floorY)>riser+.06) return null
  return next
}

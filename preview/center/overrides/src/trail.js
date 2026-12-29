import circus from '../data/circus-walk.json' with {type:'json'}
import square from '../data/alexander-walk.json' with {type:'json'}
import park from '../data/gorky-walk.json' with {type:'json'}
// World metres, in walking order. Interpolate the position along the verified
// pavement, never along a camera spline that could cut across a river bend.
import kupala from '../data/kupala-theatre-walk.json' with {type:'json'}
import route from '../data/old-town-walk.json' with { type: 'json' }
import { points, clamp, surface } from './geo.js'
import { views } from './views.js'
import walks from '../data/avenue-walk.json' with { type: 'json' }
import { underpassFloor, underpassPaths } from './geo.js'
function makeTrail(route) {
  const { key, name, ends, tunnel, summary, cover, exactReturn } = route
  const passage = tunnel ? [...underpassPaths[tunnel]] : []
  if (route.reverse) passage.reverse()
  const path = route.path ?? [...route.before, ...passage, ...route.after]
  const from = route.before?.length,
    to = from + passage.length - 1
  const frame = (s) => 'trail/' + (key === 'plaza' ? 'plaza-' : '') + (s.frame ?? s.id)
  const below = (d) => !!tunnel && d >= marks[from] && d <= marks[to]
  const floorAt = (d, x, z) => (below(d) ? underpassFloor(x, z) : surface(x, z))

  const marks = [0]
  for (let i = 1; i < path.length; i++) {
    marks[i] = marks[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
  }
  const length = marks.at(-1)
  const stops = route.stops.map((s) => {
    const index = s.index ?? path.findIndex(([x, z]) => x === s.at[0] && z === s.at[1])
    if (index < 0) throw new Error('Invalid route stop ' + s.id)
    return {
      index,
      ...s,
      point: points.find((p) => p.id === s.id),
      at: marks[index],
    }
  })
  const nearest = (d) => stops.reduce((a, b) => (Math.abs(a.at - d) <= Math.abs(b.at - d) ? a : b))
  function ahead(d, dir) {
    const i = stops.findIndex((s) => s.at >= d)
    if (dir < 0) return stops[Math.max(0, i - 1)]
    return stops[i + (stops[i]?.at === d ? 1 : 0)] ?? stops.at(-1)
  }
  function sample(d) {
    d = clamp(d, 0, length)
    let lo = 0,
      hi = marks.length - 1
    while (lo + 1 < hi) {
      const i = (lo + hi) >> 1
      if (marks[i] <= d) lo = i
      else hi = i
    }
    const k = (d - marks[lo]) / (marks[hi] - marks[lo])
    return [path[lo][0] + k * (path[hi][0] - path[lo][0]), path[lo][1] + k * (path[hi][1] - path[lo][1])]
  }
  function advance(d, dir, seconds, speed) {
    const next = ahead(d, dir)
    const step = clamp(seconds, 0, 0.25) * 1.5 * speed
    if (Math.abs(next.at - d) <= step) return { d: next.at, arrived: next }
    return { d: d + dir * step, arrived: null }
  }
  function focus(s) {
    const [x, z] = s.cameraRetreat_m ? sample(s.at - s.cameraRetreat_m) : path[s.cameraIndex ?? s.index]
    if (s.target) return [x, z, 1.77, ...s.target]
    const [, , , a, b, , , , t] = views[s.id]
    return [x, z, 1.77, a, b, s.id === 'town-hall' ? 13.8 : s.id === 'holy-spirit' ? 13 : t]
  }
  function forward(d, dir) {
    const [x, z] = sample(d)
    const [a, b] = sample(d + dir * 5)
    const [u, v] = sample(d - dir * 1.4)
    const heading = Math.atan2(u - a, v - b)
    const floor = floorAt(d, x, z)
    const slope = clamp((floorAt(d + dir * 5, a, b) - floor) / 5, -0.58, 0.58)
    if (below(d)) return { x, z, heading, pitch: Math.atan(slope) * 0.87 - 0.042 }
    return { x, z, heading, pitch: 0.047 + slope * 0.6 }
  }
  // Smooth through the +/-pi boundary without a full spin at a street corner.
  function rotate(from, to, dt) {
    const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from))
    return from + clamp(difference * (1 - Math.exp(-dt * 6)), -dt * 1.85, dt * 1.85)
  }
  function trailView(d, dir, look, dt, stop) {
    // The model has a physical route distance. At the closed theatre door a
    // separate eye-level viewpoint glides *along* the verified approach, so an
    // outer step behind the traveller can actually be seen in a normal lens.
    const targetD = stop?.cameraIndex!=null ? marks[stop.cameraIndex] : stop?.cameraRetreat_m ? stop.at - stop.cameraRetreat_m : d
    const displacedStop = stop?.cameraIndex != null || stop?.cameraRetreat_m != null
    const canGlide = look && (displacedStop || look.overviewMotion)
    const cameraMetres = canGlide
      ? look.cameraMetres + clamp(targetD - look.cameraMetres, -4.2 * dt, 4.2 * dt)
      : targetD
    const overviewMotion = displacedStop || Math.abs(cameraMetres - d) > 1e-5
    const view = forward(cameraMetres, dir)
    let { x, z, heading, pitch } = view
    if (stop) {
      const [, , , a, b, t] = focus(stop)
      heading = Math.atan2(x - a, z - b)
      pitch = Math.atan2(surface(a, b) + t - surface(x, z) - 1.77, Math.hypot(a - x, b - z))
    }
    if (look) {
      heading = rotate(look.heading, heading, dt)
      pitch = rotate(look.pitch, pitch, dt)
    }
    return { x, z, heading, pitch, floor: floorAt(cameraMetres, x, z), horizontalFov:stop?.horizontalFov??0, cameraMetres, overviewMotion }
  }

  // Bearing change across 4 m on each side avoids sub-metre OSM wiggles.
  // A positive cross product turns right in a map with +Z pointing south.
  const bends = []
  for (let i = 1; i < path.length - 1; i++) {
    const [x, z] = path[i],
      [a, b] = sample(marks[i] - 4),
      [u, v] = sample(marks[i] + 4)
    const cross = (x - a) * (v - z) - (z - b) * (u - x)
    const dot = (x - a) * (u - x) + (z - b) * (v - z)
    const angle = Math.atan2(cross, dot)
    if (Math.abs(angle) < 0.74) continue
    const last = bends.at(-1)
    if (last && marks[i] - last.at < 5 && angle * last.angle > 0) {
      if (Math.abs(angle) < Math.abs(last.angle)) continue
      bends.pop()
    }
    bends.push({ at: marks[i], angle })
  }
  function upcoming(d, dir) {
    const limit = ahead(d, dir).at
    const turn =
      dir === 1
        ? bends.find((t) => t.at > d + 1 && t.at <= limit)
        : bends.findLast((t) => t.at < d - 1 && t.at >= limit)
    if (!turn || Math.abs(turn.at - d) > 28) return null
    return { right: turn.angle * dir > 0, metres: Math.abs(turn.at - d) }
  }

  return {
    key,
    name,
    ends,
    tunnel,
    summary,
    cover,
    exactReturn,
    frame,
    from,
    to,
    below,
    floorAt,
    path,
    marks,
    length,
    stops,
    nearest,
    ahead,
    sample,
    advance,
    focus,
    forward,
    rotate,
    trailView,
    bends,
    upcoming,
  }
}
export const oldTown = makeTrail({
  ...route,
  key: 'old-town',
  name: 'Ратуша — Остров слёз',
  ends: ['К Ратуше', 'К Острову слёз'],
})
export const [avenue, plaza] = walks.map(makeTrail)
export const kupalaTrail = makeTrail(kupala)
// One continuous sample domain in both directions: discard only coincident points.
function stitch(a,b,j,key,name) {
  const p=a.path.at(-1), q=b.path[j]
  if (Math.hypot(p[0]-q[0],p[1]-q[1])>.002) throw Error('Route seam mismatch: '+key)
  const off=a.path.length-1-j
  return makeTrail({key,name,summary:name,cover:a.key,exactReturn:true,ends:[a.ends[0],b.ends.at(-1)],
    path:[...a.path,...b.path.slice(j+1)],stops:[...a.stops,...b.stops.filter(s=>s.index>j).map(s=>({...s,index:off+s.index}))]})
}
export const pairs=[stitch(square,kupala,0,'square-theatre','Сквер → Купаловский театр'),
  stitch(circus,park,4,'circus-gates','Цирк → мостик → ворота парка')]
export const tracks=[avenue,plaza,oldTown,...pairs,...[circus,square,kupala,park].map(r=>makeTrail({...r,cover:r.key,summary:r.summary??r.name,exactReturn:true}))]
export const {
  path,
  marks,
  length,
  stops,
  nearest,
  ahead,
  sample,
  advance,
  focus,
  forward,
  rotate,
  trailView,
  bends,
  upcoming,
} = oldTown

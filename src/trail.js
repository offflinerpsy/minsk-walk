// World metres, in walking order. Interpolate the position along the verified
// pavement, never along a camera spline that could cut across a river bend.
import { loop } from './additions/vianok-layout.js'
import route from '../data/old-town-walk.json' with { type: 'json' }
import { points, clamp, surface } from './geo.js'
import { views } from './views.js'
import walks from '../data/avenue-walk.json' with { type: 'json' }
import { underpassFloor, underpassPaths } from './geo.js'
function makeTrail(route) {
  const { key, name, ends, tunnel } = route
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
    const [x, z] = path[s.index]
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
    const view = forward(d, dir)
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
    return { x, z, heading, pitch, floor: floorAt(d, x, z) }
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
    exactReturn:route.exactReturn,
    staticDusk:route.staticDusk === true,
    name,
    ends,
    tunnel,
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
// Shared SW point is an actual common vertex, not a bridge through the bowl.
export const vianokTrack=makeTrail({key:'vianok-fountain',name:'Вянок · круг у воды',ends:['К аллее у памятника','На основную аллею'],exactReturn:true,staticDusk:true,path:loop,
  stops:[
    [0,'Общая точка с парком',[638.5,39.7,1.34],0],
    [6,'Ближняя фигура',[635.2,36.2,1.62],2],
    [11,'За группой',[635.2,36.2,1.62],3],
    [19,'Противоположная дуга',[636,38,1.75],5],
    [25,'Возврат к исходной дорожке',[612,70,1.55],6]
  ].map(([index,label,target,angle],i)=>({id:'vianok-fountain',frame:'vianok-loop-'+(i+1),index,label,target,angle,hint:['От узла с аллеей по западной дуге.','Ближе к двум разным силуэтам.','Посмотрите в промежуток между фигурами.','Дорожка огибает чашу, не заходя за борт.','Тот же узел; можно вернуться по кругу в обратную сторону.'][i]}))})
export const tracks = [avenue, plaza, oldTown,vianokTrack]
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

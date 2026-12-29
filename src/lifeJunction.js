import { createJunctionReplay, phaseAt } from './junctionControl.js'

// Local traffic model at Nezavisimosti × Lenina. The four OSM signal nodes
// are on the carriageways. Signal poles belong at the right kerb instead.
// [incoming edge start, signal, axis, modelled pole beside stair opening] in metres, x east and z south.
const approaches = [
  [84.6, 765.9, 118.65, 736.83, 0, 120.8, 744.7], // 13479109232
  [162.4, 682.9, 141.04, 700.63, 0, 134.1, 690.6], // 13479109231
  [93.1, 668.1, 114.84, 694.78, 1, 105.1, 702.7], // 13479109230
  [202.5, 805.2, 150.97, 738.35, 1, 156.8, 733.9], // 13479109229
]
const cycle = 36,
  hold = 14,
  ramp = 3.6
const wrap = (value, period) => value - Math.floor(value / period) * period

export function gumSignal(seconds, axis) {
  return phaseAt(seconds, axis)
}

// Integrate one acceleration ramp, cruise, braking and dwell. A lap is
// phase-locked to a whole number of cycles. No time integration per frame,
// so pausing, skipping frames and jumping to a new stop yield the same pose.
export function gumDistance(seconds, actor) {
  const { release, lap, speed, stop, length } = actor
  const t = wrap(seconds - release, lap)
  const left = lap - hold - t
  actor.braking = left < ramp
  if (left <= 0) return stop
  if (left < ramp) return stop - (speed * left * left) / (2 * ramp)
  return wrap(stop + speed * (t < ramp ? (t * t) / (2 * ramp) : t - ramp / 2), length)
}

function reverse(edges) {
  return edges
    .slice()
    .reverse()
    .map((e) => ({ ...e, x: e.x + e.u * e.len, z: e.z + e.v * e.len, u: -e.u, v: -e.v }))
}

function join(a, b, edges, actors) {
  let len = 0
  const line = {
    car: true,
    actors,
    minX: Math.min(a.minX, b.minX),
    minZ: Math.min(a.minZ, b.minZ),
    maxX: Math.max(a.maxX, b.maxX),
    maxZ: Math.max(a.maxZ, b.maxZ),
  }
  line.edges = edges.map((e) => ({ ...e, end: (len += e.len) }))
  line.len = len
  return line
}

function contains(route, x, z) {
  return route.car && route.edges.some((e) => e.x === x && e.z === z)
}

// Join the two one-way halves of Lenina to the two-way approach before
// assigning any slots. Cars no longer disappear and re-spawn in the middle.
export function gumStreams(paths) {
  const [east, west, south, shared] = approaches.map(([x, z]) => paths.find((r) => contains(r, x, z)))
  const north = paths.find((r) => contains(r, 134.9, 705.7) && contains(r, 99.8, 662.8))
  if (!east || !west || !north || !south || !shared) return []
  const down = join(
    south,
    shared,
    [...south.edges, ...reverse(shared.edges)],
    [...south.actors, ...shared.actors.filter((a) => a.dir < 0)],
  )
  const up = join(
    shared,
    north,
    [...shared.edges, ...north.edges],
    [...shared.actors.filter((a) => a.dir > 0), ...north.actors],
  )
  for (const r of [north, south, shared]) paths.splice(paths.indexOf(r), 1)
  paths.push(down, up)
  return [east, west, down, up].map((line, index) => {
    const [x, z, sx, sz, axis, px, pz] = approaches[index]
    const edge = line.edges.find((e) => e.x === x && e.z === z)
    const { u, v } = edge
    const lineAt = edge.end - edge.len + (sx - x) * u + (sz - z) * v
    const waves = Math.round((line.len / 9.7 + hold + ramp) / cycle)
    const lap = waves * cycle
    const pool = line.actors.filter((a) => !a.bus)
    const buses = line.actors.filter((a) => a.bus)
    line.actors = []
    line.controlled = true
    const columns = axis ? 1 : 2
    for (let wave = 0; wave < waves; wave++) {
      const count = axis ? 5 : 8
      // Leave room for the longest body in a row even when two lanes
      // converge. Lenina narrows to one through lane per direction.
      let tail = 0
      for (let row = 0; row < count / columns; row++) {
        const start = (wave * count + row * columns) % pool.length
        const slots = Array.from({ length: columns }, (_, i) => pool[(start + i) % pool.length])
        // Limit repeated liveries in the same queue. Keep a bus on the
        // outside lane, stagger arrivals between the two directions.
        if (buses.length && row === 2 && (wave + index) % 3 === 1)
          slots[columns - 1] = buses[wave % buses.length]
        const half = slots.some((a) => a.bus) ? 6 : 2.4
        slots.forEach((actor, i) => {
          line.actors.push({
            ...actor,
            dir: 1,
            lap,
            axis, stream: index, channel: i, line: lineAt, half,
            length: line.len,
            speed: line.len / (lap - hold - ramp),
            release: (axis * cycle) / 2 + wave * cycle + row * 0.92 + actor.phase * 0.43,
            stop: lineAt - tail - half - 1.25,
            // The rendered stair wells intrude on the outermost mapped
            // lanes. Reserve those for the underpass within this stream.
            lane: axis ? 0.5 + 0.24 * actor.lane : i === 1 ? 0.635 : 0.1 + actor.lane * 0.31,
          })
        })
        tail += half * 2 + 2.05
      }
    }
    return { axis, x: px, z: pz, yaw: Math.atan2(-u, -v) }
  })
}


// Reuse the published geometry, lane offsets and deterministic initial pose;
// subsequent acceleration, braking and entry use each vehicle's actual state.
export function gumTraffic(paths, speedFactor=1) {
  const cars=paths.filter(p=>p.controlled).flatMap(p=>p.actors)
  const seed=cars.map((a,slot)=>{
    a.junctionSlot=slot
    return {...a,slot,d:gumDistance(0,a),speed:Math.max(0,(gumDistance(0.01,a)-gumDistance(0,a))*100),limit:a.speed*speedFactor}
  })
  let clock=createJunctionReplay(seed),last=-1
  return seconds=>{
    if(seconds<last)clock=createJunctionReplay(seed)
    last=seconds
    return clock.sample(seconds)
  }
}

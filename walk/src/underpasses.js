// OSM centrelines fitted to two perpendicular frames. See docs/underpass.md.
// d follows the passage, r points right when facing increasing d in the x/z map.
export const halfWidth = 2.16
const margin = 0.29
// Step counts and paired stroller rails where the mapped ways specify them.
// Arrays follow increasing d, regardless of the OSM way direction.
const mapped = {
  square: [
    [253492984, 38, true],
    [160913411, 40, true],
  ],
  north: [[81758590]],
  gum: [
    [53039877, 31, true],
    [28473428, 30, true],
  ],
  lenina: [
    [109372948, null, true],
    [25444973, null, true],
  ],
  avenue: [[281771022, 28], [1454668464]],
}
function frame([x, z], [X, Z]) {
  const l = Math.hypot(X - x, Z - z),
    a = (X - x) / l,
    b = (Z - z) / l
  return (d, r = 0) => [x + a * d - b * r, z + b * d + a * r]
}
export function createUnderpasses(surface, pass) {
  const passages = []
  function corridor(name, start, end, down, up, floor, gaps = [], caps = []) {
    const xy = frame(start, end),
      [x, z] = start
    const length = Math.hypot(end[0] - x, end[1] - z),
      dx = (end[0] - x) / length,
      dz = (end[1] - z) / length
    function local(X, Z) {
      return [(X - x) * dx + (Z - z) * dz, (Z - z) * dx - (X - x) * dz]
    }
    const stairs = []
    for (const [run, sign, edge] of [
      [down, 1, 0],
      [up, -1, length],
    ]) {
      if (!run) continue
      const rise = surface(...xy(edge)) - floor
      const pause = run < 10 ? 0 : 1.38
      const [way, steps, ramp] = mapped[name][sign === 1 ? 0 : 1]
      const count = steps ?? 2 * Math.ceil(rise / 0.33)
      const tread = (run - pause) / count,
        split = Math.floor(count / 2),
        landing = split * tread
      const depth = (i) => tread * i + (i > split ? pause : 0)
      const height = (t) =>
        floor + rise * (1 - (Math.min(t, landing) + Math.max(0, t - landing - pause)) / (run - pause))
      stairs.push({ run, sign, edge, count, tread, rise, depth, height, way, ramp, split })
    }
    function y(d) {
      for (const s of stairs) {
        const t = (d - s.edge) * s.sign
        if (t < s.run) return s.height(Math.max(0, t))
      }
      return floor
    }
    function inside(d, r) {
      if (d < -1e-6 || d > length + 1e-6 || Math.abs(r) > halfWidth + 1e-6) return false
      for (const cap of caps) if ((cap < 0 ? d : length - d) < margin) return false
      return (
        Math.abs(r) <= halfWidth - margin ||
        gaps.some(([p, side]) => Math.abs(d - p) < halfWidth - margin && side * r > 0)
      )
    }
    const c = { name, xy, local, dx, dz, down, up, length, stairs, y, floor, gaps, caps, inside }
    passages.push(c)
    return c
  }
  const h = halfWidth,
    both = (p) => [
      [p, -1],
      [p, 1],
    ]
  const D = [-552.031, 1329.868],
    U = frame(D, [-530.797, 1317.625])
  const cross = 46.31,
    plazaFloor = 12
  const square = corridor('square', U(-25.74), U(24.5), 14.19, 13.42, plazaFloor, [[25.74, -1]])
  const north = corridor('north', U(-23.54, -cross), U(-h, -cross), 16.25, 0, plazaFloor)
  corridor('link', U(0, -cross - h), U(0, -h), 0, 0, plazaFloor, [[h, 1]], [-1])
  const A = [114.916, 709.905],
    B = [134.981, 734.814],
    V = frame(A, B)
  const gap = Math.hypot(B[0] - A[0], B[1] - A[1]),
    gumFloor = 11.12
  const gum = corridor('gum', V(0, 18.18), V(0, -37.4), 12.1, 11.92, gumFloor, both(18.18))
  const lenina = corridor('lenina', V(gap, 16.72), V(gap, -37.5), 8.78, 10.5, gumFloor, both(16.72))
  const avenue = corridor('avenue', V(-19.59), V(gap + 20.26), 12.1, 13.2, gumFloor, [
    ...both(19.59),
    ...both(19.59 + gap),
  ])
  function path(c, ...junctions) {
    return [-4, 0, c.down, ...junctions, c.length - c.up, c.length, c.length + 4].map((d) => c.xy(d))
  }
  const underpassPaths = {
    square: path(square, 25.74),
    plaza: [
      north.xy(-4),
      north.xy(0),
      north.xy(north.down),
      U(0, -cross),
      ...path(square, 25.74).slice(3),
    ],
    gum: path(gum, 18.18),
    lenina: path(lenina, 16.72),
    avenue: path(avenue, 19.59, 19.59 + gap),
  }
  function nearby(x, z) {
    return (
      (Math.abs(x + 560) < 50 && Math.abs(z - 1310) < 50) ||
      (Math.abs(x - 135) < 50 && Math.abs(z - 718) < 50)
    )
  }
  function lower(x, z) {
    if (nearby(x, z))
      for (const c of passages) {
        const [d, r] = c.local(x, z)
        if (c.inside(d, r)) return c.y(d)
      }
    return null
  }
  const underpassFloor = (x, z) => lower(x, z) ?? surface(x, z)
  function blockedSurface(x, z) {
    if (nearby(x, z))
      for (const c of passages) {
        const [d, r] = c.local(x, z)
        if (Math.abs(r) > halfWidth + 0.48) continue
        for (const s of c.stairs) {
          const t = (d - s.edge) * s.sign
          if (t >= 0 && t <= s.run + 0.54) return true
        }
      }
    return false
  }
  // A short step retains its level. The only shared points of street and
  // tunnel are the two-metre-wide half-spans at the top of each staircase.
  function walkStep(x, z, floorY, X, Z) {
    const nextSurface = () => (pass(X, Z) ? surface(X, Z) : null)
    if (!nearby(X, Z)) return nextSurface()
    const at = lower(x, z),
      to = lower(X, Z)
    if (at !== null && Math.abs(floorY - at) < 0.38) {
      if (to !== null && Math.abs(floorY - to) < 0.38) return to
      if (Math.abs(floorY - surface(X, Z)) > 0.38 || blockedSurface(X, Z)) return null
      return nextSurface()
    }
    if (!blockedSurface(X, Z)) return nextSurface()
    if (to === null || Math.abs(floorY - to) > 0.38) return null
    for (const c of passages) {
      const [d, r] = c.local(X, Z)
      if (Math.abs(r) > h - margin) continue
      for (const s of c.stairs) {
        const t = (d - s.edge) * s.sign
        if (t >= 0 && t < 0.38 && (c.local(x, z)[0] - s.edge) * s.sign < 0) return to
      }
    }
    return null
  }
  return { passages, underpassFloor, underpassPaths, walkStep, blockedSurface }
}

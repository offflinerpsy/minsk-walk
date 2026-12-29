import { passages, surface, underpassFloor } from './geo.js'

const selected = new Set(['gum', 'lenina', 'avenue'])
export const gumCorridors = passages.filter(({ name }) => selected.has(name))

export const exits = gumCorridors.flatMap((c) =>
  c.stairs.map((s) => ({
    c,
    s,
    id: String(s.way),
    joint: c.name === 'avenue' ? [...new Set(c.gaps.map(([d]) => d))].at(s.sign === 1 ? 0 : -1) : c.gaps[0][0],
  })),
)

// A physical entrance lies on the street, not at the bottom of a stair. The
// joints are the same handed frames used by the tunnel model and collision test.
export function pathBetween(a, b, lane = 0) {
  return [
    a.c.xy(a.s.edge - 3 * a.s.sign, lane),
    a.c.xy(a.joint, lane),
    b.c.xy(b.joint, lane),
    b.c.xy(b.s.edge - 3 * b.s.sign, lane),
  ].filter(([x, z], i, path) => !i || Math.hypot(x - path[i - 1][0], z - path[i - 1][1]) > 1e-6)
}

export const sidewalkAnchor = ({ c, s }) => c.xy(s.edge - 3 * s.sign)
const actualAt = (p, h, under) => [p[0], p[1], h + (under ? underpassFloor(...p) - surface(...p) : 0)]

export const inspectionViews = exits.flatMap(({ c, s, id }) => {
  const at = (t) => c.xy(s.edge + s.sign * t)
  const view = (label, t, u, under, underTarget) => ({
    id: 'gum-' + id + '-' + label,
    pose: [...actualAt(at(t), 1.77, under), ...actualAt(at(u), 1.6, underTarget)],
    air: false,
  })
  return [
    view('mouth', -3.5, s.run * 0.27, false, true),
    view('landing', s.run * 0.52, s.run + 3.5, true, true),
    view('ascent', s.run + 2.6, s.run * 0.76, true, true),
  ]
})

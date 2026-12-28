// Facades of the former monastery, not the neighbouring trading rows.
// Only street-facing elevations supported by the paired photographs are replaced.
import * as T from 'three'
const cube = new T.BoxGeometry(),
  mats = new Map()
export function josephNeighbour(id, a, b) {
  if (id !== 25327547) return null
  const width = a.distanceTo(b),
    u = (b.x - a.x) / width,
    v = (b.y - a.y) / width
  const end = width > 15 && width < 16 && u < -0.94 && a.y > 237
  const street = width > 34 && width < 37 && v < -0.93
  if (!end && !street) return null
  const g = new T.Group(),
    stucco = 0xebc580,
    trim = 0xf7e5b2,
    wood = 0x664430
  function add(geo, c, x, y, z) {
    if (!mats.has(c)) mats.set(c, new T.MeshLambertMaterial({ color: c }))
    const m = new T.Mesh(geo, mats.get(c))
    m.position.set(x, y, z)
    g.add(m)
    return m
  }
  function box(c, x, y, z, w, h, d) {
    const m = add(cube, c, x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  function face(p, c, z = 0.07) {
    return add(
      new T.ExtrudeGeometry(p, { depth: 0.15, bevelEnabled: false, curveSegments: 16 }),
      c,
      0,
      0,
      z,
    )
  }
  function sash(x, y) {
    box(wood, x, y, 0.03, 0.91, 1.65, 0.19)
    box(0x34424a, x, y, 0.137, 0.74, 1.45, 0.075)
    box(wood, x, y, 0.207, 0.05, 1.5, 0.06)
    for (const a of [-0.29, 0.29]) box(wood, x, y + a, 0.201, 0.76, 0.042, 0.055)
  }
  const w = width / 2
  box(stucco, 0, 4.0, -0.22, width, 10, 0.32)
  box(trim, 0, 8.72, 0.01, width, 0.56, 0.57)
  box(0xa24b3a, 0, 9.04, 0.01, width + 0.09, 0.13, 0.62)
  if (end) {
    const s = new T.Shape()
    s.moveTo(-w, 9.02)
    s.lineTo(0, 12.55)
    s.lineTo(w, 9.02)
    s.closePath()
    face(s, stucco, -0.1)
    for (const k of [-1, 1]) {
      box(trim, (k * w) / 2, 10.75, 0.05, Math.hypot(w, 3.54), 0.22, 0.42).rotation.z =
        -k * Math.atan2(3.54, w)
      box(0x834636, (k * w) / 2, 10.91, 0.05, Math.hypot(w, 3.54) + 0.1, 0.1, 0.48).rotation.z =
        -k * Math.atan2(3.54, w)
      box(trim, k * 1.03, 10.17, 0.08, 0.32, 1.49, 0.31)
    }
    sash(0, 10.12)
    for (const x of [-w * 0.55, w * 0.55]) sash(x, 6.17)
    const door = -w * 0.56
    box(wood, door, 1.84, 0.11, 1.44, 2.5, 0.35)
    box(0x845630, door, 1.84, 0.32, 1.07, 2.32, 0.09)
    for (let j = 0; j < 3; j++) box(0xa89d89, door, 0.13 * j + 0.26, 0.96 - 0.23 * j, 2.35, 0.21, 0.88)
    let canopy = new T.Shape()
    canopy.moveTo(door - 1.15, 3.14)
    canopy.quadraticCurveTo(door, 4.06, door + 1.15, 3.14)
    canopy.lineTo(door + 1.15, 3.25)
    canopy.quadraticCurveTo(door, 4.22, door - 1.15, 3.25)
    canopy.closePath()
    add(new T.ExtrudeGeometry(canopy, { depth: 1.2, bevelEnabled: false }), 0x544b3e, 0, 0, 0.12)
  } else {
    for (let i = 0; i < 8; i++) {
      const x = -w + ((i + 0.5) * width) / 8
      sash(x, 5.92)
      sash(x, 2.27)
    }
    for (const x of [-w + 0.39, -width * 0.21, width * 0.19, w - 0.39])
      box(trim, x, 4.34, 0.069, 0.61, 8.6, 0.39)
  }
  return g
}

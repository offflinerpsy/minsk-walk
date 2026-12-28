// The photograph determines the elevation. The OSM edge determines the bearing
// and the width. +X is right in a head-on view, +Z comes towards the viewer.
import * as T from 'three'
import { museumSign, museumScrolls, museumRail, museumLanternOffset } from './bogdanovichDetails.js'
const cube = new T.BoxGeometry()
const circle = new T.CylinderGeometry(1, 1, 1, 24)
const metal = 0x252b30,
  oak = 0x63361e,
  putty = 0xe8dbbf,
  white = 0xfff7e6,
  glass = 0x34424a
export const museumID = 25387223,
  riverHouseID = 25387268
export const studies = new Map([
  [336559337, [{ facing: -0.426, length: 86.1, kind: 'zybitskaya' }]],
  [museumID, [{ facing: 1.131, length: 18.79, kind: 'museum' }]],
  [
    riverHouseID,
    [
      { facing: -1.915, length: 18.69, kind: 'river' },
      { facing: -0.339, length: 9.01, kind: 'gable' },
    ],
  ],
])
// Fail closed if a new survey splits a wall. Keep the generic bays there.
export function elevation(id, width, u, v) {
  return studies
    .get(id)
    ?.find(
      (s) => Math.abs(width - s.length) < 0.6 && v * Math.sin(s.facing) - u * Math.cos(s.facing) > 0.996,
    )?.kind
}
export function makeElevation(kind, width) {
  const g = new T.Group(),
    materials = new Map()
  const museum = kind === 'museum'
  const wall = museum ? 0xe4d6c3 : 0xf1cea2,
    shade = 0xa99b86
  const darkRoof = 0x5c3931
  const size = kind === 'zybitskaya' ? 86.1 : museum ? 18.79 : kind === 'river' ? 18.69 : 9.01
  g.scale.x = width / size
  function box(c, x, y, z, w, h, d, shape = cube) {
    if (!materials.has(c)) materials.set(c, new T.MeshLambertMaterial({ color: c }))
    const m = new T.Mesh(shape, materials.get(c))
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    g.add(m)
    return m
  }
  function line(c, x, y, X, Y, z, h = 0.05, d = 0.05) {
    const b = box(c, (x + X) / 2, (y + Y) / 2, z, Math.hypot(X - x, Y - y), h, d)
    b.rotation.z = Math.atan2(Y - y, X - x)
  }
  function rail(x, y, X, Y, z, height) {
    const n = Math.ceil(Math.hypot(X - x, Y - y) / 0.21)
    for (let i = 0; i <= n; i++) {
      const a = i / n,
        t = i === 0 || i === n ? 0.055 : 0.023
      box(metal, x + (X - x) * a, y + (Y - y) * a + height * 0.5, z, t, height, t)
    }
    for (const b of [0.08, 0.81, 1])
      line(metal, x, y + b * height, X, Y + b * height, z, b === 1 ? 0.054 : 0.025, 0.05)
  }
  function light(x, y, z) {
    const first = g.children.length
    box(metal, x, y - 0.17, z - 0.12, 0.054, 0.6, 0.06)
    box(metal, x, y - 0.12, z, 0.075, 0.05, 0.31)
    box(0xf9c772, x, y + 0.05, z + 0.1, 0.19, 0.29, 0.19)
    for (const d of [-1, 1]) box(metal, x, y + 0.05 + d * 0.17, z + 0.1, 0.25, 0.057, 0.25)
    for (const d of [-1, 1]) box(metal, x + d * 0.09, y + 0.04, z + 0.19, 0.019, 0.32, 0.024)
    if (museum) for (const piece of g.children.slice(first)) piece.userData.museumLantern = Math.sign(x)
  }
  function sash(x, y, w, h, flag = '') {
    const edge = museum ? white : putty
    box(edge, x, y, 0.075, w + 0.25, h + 0.24, 0.12)
    box(shade, x, y, 0.135, w + 0.095, h + 0.09, 0.032)
    box(metal, x, y, 0.156, w, h, 0.027)
    const bottom = y - h / 2
    box(glass, x, y, 0.173, w - 0.097, h - 0.13, 0.026)
    box(metal, x, y, 0.207, 0.063, h, 0.052)
    for (const a of [0.34, 0.68]) box(metal, x, bottom + a * h, 0.212, w, 0.032, 0.047)
    box(edge, x, bottom - 0.085, 0.163, w + 0.29, 0.105, 0.32)
    box(0x625245, x, bottom - 0.011, 0.177, w + 0.29, 0.035, 0.37)
    if (flag === 'grille') {
      for (let i = -2; i <= 2; i++) box(metal, x + i * w * 0.16, y, 0.253, 0.022, h, 0.025)
      for (const d of [-1, 1])
        for (const b of [0, 1])
          line(
            metal,
            x + d * w * 0.41,
            bottom + h * b,
            x,
            bottom + h * (b === 0 ? 0.23 : 0.77),
            0.26,
            0.027,
            0.022,
          )
    }
    if (flag === 'shutters') {
      for (const d of [-1, 1]) {
        const sx = x + d * (w * 0.5 + 0.155)
        box(oak, sx, y, 0.163, 0.254, h, 0.097)
        for (const f of [-1, 1]) box(0x482c20, sx, y + f * h * 0.22, 0.22, 0.184, h * 0.39, 0.024)
      }
    }
  }
  function door(x, bottom, w, h) {
    const y = bottom + h / 2
    box(white, x, y, 0.12, w + 0.38, h + 0.25, 0.24)
    box(0x362418, x, y, 0.244, w + 0.08, h + 0.11, 0.043)
    box(oak, x, y, 0.28, w, h, 0.05)
    for (const d of [-1, 1]) {
      const a = x + d * w * 0.24
      for (const f of [0.155, 0.473]) {
        box(0x462716, a, bottom + h * f, 0.319, w * 0.455, h * (f < 0.2 ? 0.25 : 0.35), 0.046)
        box(0x7a4726, a, bottom + h * f, 0.35, w * 0.365, h * (f < 0.2 ? 0.186 : 0.28), 0.036)
      }
      box(0xd49950, x + d * 0.085, bottom + 1, 0.413, 0.047, 0.32, 0.083)
    }
    for (const d of [-1, 0, 1])
      box(glass, x + w * 0.29 * d, bottom + 0.854 * h, 0.331, w * 0.219, h * 0.14, 0.056)
    for (const d of [-1, 1]) light(x + d * (museum ? museumLanternOffset : w / 2 + 0.77), bottom + h - 0.08, 0.37)
  }
  function pediment(y, w, height) {
    const shape = new T.Shape([
      new T.Vector2(-w / 2, 0),
      new T.Vector2(w / 2, 0),
      new T.Vector2(0, height),
    ])
    const geo = new T.ExtrudeGeometry(shape, { depth: 0.33, bevelEnabled: false })
    box(wall, 0, y, -0.14, 1, 1, 1, geo)
    for (const d of [-1, 1]) {
      line(white, (d * w) / 2, y, 0, y + height, 0.22, 0.19, 0.33)
      line(putty, d * (w / 2 - 0.33), y, 0, y + height - 0.24, 0.21, 0.077, 0.16)
      // Connect the dormer front to the hipped roof.
      box(
        darkRoof,
        (d * w) / 4,
        y + height / 2 + 0.11,
        -height * 0.83,
        Math.hypot(w / 2, height) + 0.23,
        0.102,
        height * 1.66 + 0.86,
      ).rotation.z = -d * Math.atan2(height, w / 2)
    }
    box(white, 0, y, 0.19, w + 0.22, 0.18, 0.48)
    box(shade, 0, y - 0.14, 0.145, w + 0.11, 0.09, 0.34)
  }
  if (kind === 'zybitskaya') {
    // Mercure frontage (2019). Three varying street volumes on the 86m
    // single survey edge. Keep the fabric and entrances, omit tenant signs.
    const peach = 0xd68e65,
      chalk = 0xffead1,
      eave = 12.79
    const slot = 86.1 / 27
    const centre = 0
    box(0xf1c9a1, 0, 5.92, -0.05, size, 13.75, 0.177)
    for (let i = -13; i <= 13; i++) {
      const x = i * slot
      const main = Math.abs(i) <= 1
      const strip = Math.abs(i) >= 9
      const rear = main ? 0.81 : strip ? 0.22 : 0
      const c = strip ? 0xe9b078 : Math.abs(i) < 7 ? 0xf4dbc2 : 0xe8bd8f
      if (!main) box(c, x, 6.54, rear + 0.024, slot, 12.46, 0.088)
      box(0xab8d7c, x, 0.548, rear + 0.085, slot, 1.41, 0.123)
      if (!main) {
        box(0xdfad83, x, 2.88, rear + 0.09, slot, 3.11, 0.14)
        box(putty, x, 2.614, rear + 0.192, 2.517, 2.91, 0.127)
        box(metal, x, 2.57, rear + 0.28, 2.23, 2.8, 0.094)
        box(glass, x, 2.57, rear + 0.331, 2.08, 2.51, 0.036)
        box(metal, x, 2.53, rear + 0.365, 0.083, 2.57, 0.067)
        box(metal, x, 3.397, rear + 0.365, 2.15, 0.085, 0.067)
        box(0x574a4b, x, 4.02, rear + 0.54, 2.68, 0.142, 0.94).rotation.x = 0.12
        for (let floor = 0; floor < 3; floor++) {
          const y = 5.92 + floor * 2.705
          const w = strip ? 1.24 : 1.11
          box(chalk, x, y, rear + 0.119, w + 0.34, 2.14, 0.15)
          box(0x50332a, x, y, rear + 0.217, w + 0.027, 1.86, 0.064)
          box(glass, x, y, rear + 0.269, w - 0.087, 1.72, 0.048)
          box(oak, x, y, rear + 0.298, 0.053, 1.83, 0.064)
          box(oak, x, y + 0.366, rear + 0.304, w, 0.052, 0.061)
          box(chalk, x, y - 0.953, rear + 0.201, w + 0.51, 0.095, 0.361)
          if (floor === 2) box(chalk, x, y + 1.016, rear + 0.2, w + 0.463, 0.14, 0.391)
        }
        if (i % 3 === 0 || i === -2 || i === 2) light(x - 1.469, 3.72, rear + 0.5)
      }
    }
    for (const d of [-1, 1]) {
      for (const h of [4.45, 7.184, 12.62]) {
        box(chalk, d * 23.92, h, 0.313, 38.27, 0.17, 0.675)
        box(0xb08363, d * 23.92, h - 0.142, 0.27, 38.27, 0.083, 0.521)
      }
      for (const i of [1.5, 6.5, 8.5, 13.36]) {
        const x = d * i * slot
        box(peach, x, 6.951, 0.476, 0.68, 11.79, 0.415)
        box(white, x, 12.55, 0.535, 0.884, 0.311, 0.637)
        box(0xf1ccaa, x, 4.42, 0.55, 0.941, 0.284, 0.71)
      }
      // Folded metal pitch and regularly spaced roof windows.
      box(0x803d39, d * 23.96, 13.812, -1.095, 38.293, 0.125, 3.494).rotation.x = 0.704
      box(darkRoof, d * 23.96, 14.91, -4.833, 38.3, 0.142, 5.01)
      box(0x764034, d * 23.96, 13.829, -7.25, 38.3, 2.2, 0.12)
      box(peach, d * 42.967, 13.823, -3.407, 0.129, 2.2, 6.841)
      for (let i = 2; i <= 12; i += 2) {
        const x = d * i * slot
        box(peach, x, 13.657, -0.826, 1.514, 1.741, 1.655)
        box(0xf2ddc6, x, 13.764, 0.052, 1.303, 1.646, 0.115)
        box(glass, x, 13.705, 0.136, 0.931, 1.36, 0.128)
        box(0x783836, x, 14.617, -1.1, 1.77, 0.153, 2.86)
      }
    }
    box(peach, centre, 7.037, 0.49, 9.36, 13.23, 1)
    box(chalk, centre, 8.46, 1, 7.85, 10.42, 0.267)
    for (const y of [2.574, 5.967, 8.696, 11.451, 13.607]) {
      for (let i = -2; i <= 2; i++) {
        const x = i * 1.386
        box(metal, x, y, 1.18, 1.416, 1.871, 0.13)
        box(glass, x, y, 1.268, 1.316, 1.751, 0.12)
        box(metal, x, y + 0.38, 1.348, 1.343, 0.043, 0.033)
      }
      if (y < 13) box(0xd89662, 0, y + 1.304, 1.199, 7.755, 0.516, 0.211)
    }
    for (const d of [-1, 1]) {
      box(chalk, d * 3.897, 8.116, 1.167, 0.538, 13.294, 0.459)
      light(d * 3.984, 3.3, 1.575)
    }
    for (let j = 0; j < 16; j++) {
      const a = (Math.PI * j) / 16,
        b = (Math.PI * (j + 1)) / 16
      const x = 3.89 * Math.cos(a),
        X = 3.89 * Math.cos(b)
      const y = 14.25 + 2.65 * Math.sin(a),
        Y = 14.25 + 2.65 * Math.sin(b)
      line(chalk, x, y, X, Y, 1.22, 0.486, 0.48)
      line(peach, x, y + 0.31, X, Y + 0.31, 1.08, 0.23, 0.408)
      const H = Math.max(y, Y) - 13.5
      box(0xdda379, (x + X) / 2, 13.5 + 0.5 * H, -0.485, Math.abs(X - x) + 0.02, H, 2.77)
    }
    box(0x4e3c38, 0, 4.076, 1.85, 8.083, 0.191, 2.209)
    return g
  }
  if (museum) {
    box(wall, 0, 4.12, -0.045, size, 10.16, 0.162)
    box(0xc6b69c, 0, 0.52, 0.05, size, 3.14, 0.098)
    for (const y of [2.11, 5.47, 8.97]) {
      box(putty, 0, y, 0.115, size, 0.146, 0.21)
      box(y === 8.97 ? white : darkRoof, 0, y + 0.097, 0.134, size + 0.12, 0.065, 0.31)
    }
    for (const d of [-1, 1]) {
      for (const x of [2.77, 4.85, 7.02]) {
        const outer = x > 6
        sash(d * x, 3.9, 1.04, 1.73, 'grille')
        sash(d * x, outer ? 6.985 : 7.14, outer ? 1.21 : 1.03, outer ? 2.13 : 1.56)
        if (!outer) {
          box(putty, d * x, 6, 0.095, 1.23, 0.44, 0.1)
          box(wall, d * x, 6, 0.159, 1.03, 0.325, 0.06)
        }
      }
      const x = 7.02 * d
      box(white, x, 5.55, 0.58, 2.09, 0.17, 1.13)
      rail(x - 0.96, 5.64, x + 0.96, 5.64, 1.1, 1.02)
      for (const t of [-1, 1]) {
        box(metal, x + t * 0.95, 6.12, 0.6, 0.03, 0.045, 1.03)
        box(metal, x + t * 0.95, 6.66, 0.6, 0.04, 0.051, 1.03)
        for (let i = 0; i < 5; i++) box(metal, x + t * 0.95, 6.14, 0.14 + 0.19 * i, 0.023, 1.01, 0.023)
      }
      box(white, d * 1.39, 7.22, 0.102, 0.41, 3.23, 0.18)
      box(putty, d * 1.39, 7.22, 0.181, 0.21, 2.41, 0.065)
      sash(d * 6.86, 0.9, 1.02, 1.14)
    }
    sash(0, 7.14, 1.03, 1.56)
    door(0, 2.12, 1.41, 2.72)
    museumSign(g)
    pediment(9.19, 8.27, 2.82)
    box(putty, 0, 10.305, 0.23, 0.72, 0.15, 0.72, circle).rotation.x = Math.PI / 2
    box(metal, 0, 10.305, 0.31, 0.612, 0.056, 0.612, circle).rotation.x = Math.PI / 2
    // Short central risalit below the pediment. Move its window frames and sign
    // together, not just the trim, so oblique views retain reveals and parallax.
    for (const m of g.children) {
      if ((Math.abs(m.position.x)<3.5 && m.position.y>=1.7 && m.scale.x<9) || (m.position.y>=9.15 && Math.abs(m.position.x)<3.5)) m.position.z+=.25
    }
    box(wall,0,5.60,.116,8.18,7.05,.27)
    for (const x of [-4.03,4.03]) box(putty,x,5.59,.255,.12,7.03,.14)
    const step = 0xaca18e
    box(0xb7a68c, 0, 0.55, 0.93, 2.52, 3, 1.71)
    box(step, 0, 2.04, 1.17, 2.54, 0.15, 2.35)
    rail(museumRail.left, museumRail.y, museumRail.right, museumRail.y, museumRail.z, museumRail.height)
    museumScrolls(g)
    for (const d of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const top = 2.12 - (j + 1) * 0.157
        box(0xbeb099, d * (1.388 + 0.285 * j), top * 0.5 - 0.07, 1.61, 0.286, top + 0.14, 1.46)
        box(step, d * (1.388 + 0.285 * j), top, 1.61, 0.321, 0.07, 1.49)
      }
      box(step, d * 3.86, 0.41, 2.48, 1.37, 1.22, 3.28)
      rail(d * 1.24, 2.12, d * 3.21, 1.02, 2.318, 1.02)
      rail(d * 3.21, 1.02, d * 4.51, 1.02, 2.318, 1.02)
      for (let j = 0; j < 4; j++) {
        const top = 1.02 - 0.105 * (j + 1)
        box(step, d * (3.04 - 0.32 * j), top * 0.5 - 0.17, 3.49, 0.322, top + 0.34, 1.24)
      }
      rail(d * 3.19, 1.02, d * 1.94, 0.6, 4.11, 0.98)
      rail(d * 3.19, 1.02, d * 4.53, 1.02, 4.11, 0.98)
      for (let i = 0; i < 10; i++) box(metal, d * 4.51, 1.53, 2.42 + 0.18 * i, 0.026, 1.01, 0.026)
      box(metal, d * 4.51, 2.025, 3.22, 0.05, 0.05, 1.85)
    }
    // The existing court is -0.12..+0.02 m along this stair footprint.
    // Submerge the solid footing; taper the run up to a real intermediate landing.
    const foundation=-.158
    const treadAt=(top,z,depth,name)=>{
      const slab=box(0x998977,0,(top+foundation)/2,z,3.69,top-foundation,depth)
      slab.name=name
      box(0xb8ab95,0,top-.023,z,3.69,.046,depth).name=name+'-cap'
    }
    treadAt(.60,2.78,.305,'museum-lower-landing')
    for(let i=0;i<5;i++) treadAt(.60-i*.125,3.06+.274*i,.285,'museum-lower-tread-'+(i+1))

  } else {
    const broad = kind === 'river'
    box(wall, 0, 2.66, -0.056, size, 7.47, 0.18)
    box(0xb1967e, 0, -0.375, 0.047, size, 1.73, 0.102)
    for (const y of [3.12, 6.22]) {
      box(putty, 0, y, 0.122, size, 0.145, 0.25)
      box(white, 0, y + 0.119, 0.18, size + 0.08, 0.094, 0.38)
      box(darkRoof, 0, y + 0.18, 0.18, size + 0.14, 0.052, 0.41)
    }
    if (broad) {
      for (let j = 0; j < 11; j++) {
        const x = -8.2 + j * 1.645
        sash(x, 4.72, 0.818, 1.61)
        if (j !== 8 && j !== 9) sash(x, 1.67, 0.79, 1.35, j < 3 ? 'shutters' : '')
        box(metal, x, 3.47, 0.255, 0.28, 0.058, 0.41)
        box(shade, x, 3.53, 0.452, 0.46, 0.12, 0.24).rotation.x = 0.35
      }
      door(5.47, -0.26, 1.85, 2.81)
      for (let j = 0; j < 10; j++) {
        const a = (Math.PI * j) / 10,
          b = (Math.PI * (j + 1)) / 10
        line(
          white,
          5.47 + 1.21 * Math.cos(a),
          2.46 + 0.52 * Math.sin(a),
          5.47 + 1.21 * Math.cos(b),
          2.46 + 0.52 * Math.sin(b),
          0.26,
          0.153,
          0.288,
        )
      }
      for (let j = 0; j < 3; j++) {
        const x = -1.6 + j * 2.41
        box(darkRoof, x, 7.47, -2.41, 1.18, 1.14, 1.54)
        box(metal, x, 7.49, -1.59, 0.84, 0.82, 0.15)
        box(0x97392f, x, 8.08, -2.37, 1.48, 0.13, 2.61).rotation.x = 0.105
      }
    } else {
      pediment(6.4, 9, 3.23)
      box(white, 0, 7.79, 0.23, 0.879, 1.13, 0.21)
      box(oak, 0, 7.79, 0.35, 0.51, 0.78, 0.15)
      for (const x of [-2.53, 0, 2.53]) sash(x, 4.72, 1.02, 1.63)
      sash(0, 1.49, 1.13, 1.67)
      for (const x of [-2.53, 2.53]) box(putty, x, 1.54, 0.103, 1.24, 1.72, 0.134)
    }
  }
  return g
}

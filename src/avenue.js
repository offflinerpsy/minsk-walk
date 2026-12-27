import * as T from 'three'
import { ground } from './geo.js'

// Each root has a level datum. Detached objects follow the terrain independently.
const pi = Math.PI,
  sides = [-1, 1],
  brass = 0xb68e49,
  iron = 0x363539,
  copper = 0x51473d
const brick = 0xad4932,
  trim = 0xc36548,
  clay = 0x913c27,
  tile = 0x843a2e
const ivory = 0xeae4d7,
  marble = 0xf6ede0,
  grey = 0xb8afa3,
  plinth = 0x7e746e
const zinc = 0x535b60,
  glass = 0x405360,
  shadow = 0x262f38,
  frame = 0x8a9596,
  oak = 0x663526
const cube = new T.BoxGeometry(),
  ball = new T.SphereGeometry(1, 10, 7)
const pipe = new T.CylinderGeometry(1, 1, 1, 7),
  palette = new Map()
function group(x, z, yaw = 0) {
  const g = new T.Group()
  g.position.set(x, 0, z)
  g.rotation.y = yaw
  return g
}
function at(g, x, z, yaw = 0, y = 0) {
  const a = group(x, z, yaw)
  a.position.y = y
  g.add(a)
  return a
}
function site(g, x, z, yaw = 0) {
  const { x: u, z: v } = g.position,
    t = g.rotation.y
  return at(
    g,
    (x - u) * Math.cos(t) - (z - v) * Math.sin(t),
    (x - u) * Math.sin(t) + (z - v) * Math.cos(t),
    yaw - t,
    ground(x, z) - ground(u, v),
  )
}
function mesh(g, c, geo, x, y, z, w = 1, h = 1, d = 1) {
  if (!palette.has(c)) palette.set(c, new T.MeshLambertMaterial({ color: c }))
  const m = new T.Mesh(geo, palette.get(c))
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  g.add(m)
  return m
}
function box(g, c, x, y, z, w, h, d) {
  return mesh(g, c, cube, x, y, z, w, h, d)
}
function oval(g, c, x, y, z, w, h, d) {
  return mesh(g, c, ball, x, y, z, w, h, d)
}
function drum(g, c, x, y, z, base, top, h, n = 16) {
  return mesh(g, c, new T.CylinderGeometry(top, base, h, n), x, y, z)
}
function rod(g, c, r, x, y, z, u, v, w) {
  const vec = new T.Vector3(u - x, v - y, w - z)
  const m = mesh(g, c, pipe, (u + x) / 2, (v + y) / 2, (w + z) / 2, r, vec.length(), r)
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vec.normalize())
  return m
}
function face(g, c, xy, z, d) {
  const geo = new T.ExtrudeGeometry(new T.Shape(xy.map((p) => new T.Vector2(...p))), {
    depth: d,
    bevelEnabled: false,
  })
  geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
  return mesh(g, c, geo, 0, 0, z - d / 2)
}
function beam(g, c, x, y, u, v, z, h, d) {
  const m = box(g, c, (x + u) / 2, (y + v) / 2, z, Math.hypot(u - x, v - y), h, d)
  m.rotation.z = Math.atan2(v - y, u - x)
  return m
}
function arch(g, c, x, y, z, w, h, d = 0.12) {
  const p = [
    [x - w / 2, y],
    [x + w / 2, y],
  ]
  for (let i = 0; i <= 10; i++)
    p.push([x + (w / 2) * Math.cos((pi * i) / 10), y + h - w / 2 + (w / 2) * Math.sin((pi * i) / 10)])
  return face(g, c, p, z, d)
}
function row(n, span, fn) {
  for (let i = 0; i < n; i++) fn(span * ((i + 0.5) / n - 0.5), i)
}
function roundel(g, c, x, y, z, r, n = 20, d = 0.1) {
  return drum(g, c, x, y, z, r, r, d, n).rotateX(pi / 2)
}
function roof(g, c, x, y, z, w, d, h) {
  const len = Math.hypot(w / 2, h)
  for (const s of sides)
    box(g, c, x + (s * w) / 4, y + h / 2, z, len + 0.23, 0.21, d + 0.42).rotation.z =
      -s * Math.atan2(h, w / 2)
  box(g, c, x, y + h + 0.06, z, 0.22, 0.2, d + 0.68)
}
function cross(g, x, y, z, w) {
  box(g, brass, x, y + w * 0.57, z, 0.078, w * 1.26, 0.078)
  box(g, brass, x, y + w * 0.81, z, w * 0.8, 0.071, 0.075)
  oval(g, brass, x, y + 0.08, z, 0.16, 0.16, 0.16)
}
// Sparse changes in fired-clay colour. The elevations remain texture-free.
function brickwork(g, x0, y0, z, w, h) {
  let seed = 137
  const pick = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const indices = [[], [], []]
  for (let j = 0; j < h / 0.124 - 1; j++)
    for (let i = 0; i < w / 0.35 - 2; i++) {
      if (pick() > 0.155) continue
      const x = x0 + (i + (j % 2) * 0.5) * 0.35,
        y = y0 + j * 0.124
      const p = indices[Math.floor(pick() * 3)]
      p.push(
        x,
        y,
        z,
        x + 0.333,
        y,
        z,
        x + 0.333,
        y + 0.105,
        z,
        x,
        y,
        z,
        x + 0.333,
        y + 0.105,
        z,
        x,
        y + 0.105,
        z,
      )
    }
  indices.forEach((p, i) => {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setAttribute(
      'uv',
      new T.Float32BufferAttribute(
        p.filter((_, j) => j % 3 !== 2),
        2,
      ),
    )
    geo.setIndex(Array.from({ length: p.length / 3 }, (_, j) => j))
    geo.computeVertexNormals()
    mesh(g, [0xa6432e, 0xb95137, 0x9f432d][i], geo, 0, 0, 0)
  })
}
function stained(g, x, y, z, w, h) {
  arch(g, clay, x, y - 0.07, z + 0.043, w + 0.28, h + 0.25)
  arch(g, shadow, x, y, z + 0.125, w, h, 0.08)
  box(g, trim, x, y - 0.09, z + 0.139, w + 0.39, 0.16, 0.32)
  if (w < 0.6) return
  box(g, frame, x, y + h * 0.43, z + 0.178, 0.05, h * 0.86, 0.05)
  for (const f of [0.29, 0.63]) box(g, frame, x, y + h * f, z + 0.182, w, 0.055, 0.049)
}
function rose(g, x, y, z, r) {
  roundel(g, clay, x, y, z + 0.05, r * 1.17, 40, 0.18)
  roundel(g, trim, x, y, z + 0.166, r * 1.082, 40)
  roundel(g, shadow, x, y, z + 0.23, r, 36)
  for (let i = 0; i < 9; i++) {
    const a = (i * pi) / 4,
      xx = x + (i === 8 ? 0 : Math.sin(a) * 0.676 * r),
      yy = y + (i === 8 ? 0 : Math.cos(a) * 0.676 * r)
    const radius = r * (i === 8 ? 0.391 : 0.252)
    roundel(g, ivory, xx, yy, z + 0.282, radius, 14)
    roundel(g, i % 2 ? 0x598097 : 0x87949c, xx, yy, z + 0.341, radius * 0.82, 14, 0.057)
    for (const s of sides)
      beam(
        g,
        brass,
        xx - radius * 0.45,
        yy + s * radius * 0.45,
        xx + radius * 0.45,
        yy - s * radius * 0.45,
        z + 0.391,
        0.046,
        0.047,
      )
    roundel(g, brass, xx, yy, z + 0.424, radius * 0.13, 8, 0.05)
    for (const s of sides) {
      roundel(g, 0x82554c, xx + s * radius * 0.51, yy, z + 0.399, radius * 0.18, 8, 0.03)
      roundel(g, 0x507286, xx, yy + s * radius * 0.51, z + 0.399, radius * 0.18, 8, 0.03)
    }
  }
}
function gable(g, w, y, rise, z, ornaments = true) {
  face(
    g,
    brick,
    [
      [-w / 2, y - 0.1],
      [w / 2, y - 0.1],
      [0, y + rise],
    ],
    z,
    0.29,
  )
  for (const s of sides) {
    for (const [dy, c, wid] of [
      [0, trim, 0.23],
      [0.21, clay, 0.15],
    ])
      beam(g, c, 0, y + rise + dy, (s * w) / 2, y + dy, z + 0.17, wid, 0.27)
    if (ornaments)
      for (let i = 1; i <= 6; i++) {
        const x = (w * i) / 14
        const a = y + rise * (1 - (2 * x) / w) - 0.83
        box(g, trim, s * x, a, z + 0.2, 0.23, 0.83, 0.19)
        box(g, ivory, s * x, a - 0.38, z + 0.23, 0.14, 0.13, 0.18)
      }
  }
  if (ornaments) {
    for (let i = -1; i <= 1; i++) stained(g, i * 0.93, y + 0.56, z + 0.14, 0.57, i === 0 ? 2.85 : 2.05)
    cross(g, 0, y + rise + 0.18, z, 1.32)
  }
}
function portal(g, x, z) {
  const v = at(g, x, z)
  box(v, brick, 0, 2.82, 0, 11.85, 6.24, 3.91)
  box(v, trim, 0, 5.7, 0, 12.04, 0.4, 4.02)
  box(v, tile, 0, 6.63, 0, 12.27, 0.25, 4.52).rotation.x = 0.37
  for (let i = -1; i <= 1; i++) {
    const u = 3.14 * i
    arch(v, clay, u, 0.17, 2.02, 3.11, 5.04)
    arch(v, shadow, u, 0.18, 2.115, 2.73, 4.8)
    arch(v, oak, u, 0.21, 2.18, 2.4, 4.39, 0.052)
    for (const s of sides) {
      box(v, 0x4f2b22, u + s * 0.567, 1.94, 2.24, 1.068, 3.35, 0.065)
      for (const h of [1.07, 2.56]) box(v, oak, u + s * 0.57, h, 2.29, 0.791, 1.16, 0.057)
      box(v, brass, u + s * 0.14, 1.81, 2.33, 0.061, 0.59, 0.08)
    }
  }
  for (const x of [-4.73, -1.57, 1.57, 4.73]) {
    drum(v, ivory, x, 1.97, 2.1, 0.244, 0.21, 3.5, 12)
    for (const y of [0.39, 3.54]) box(v, grey, x, y, 2.11, 0.59, 0.28, 0.58)
  }
  for (let i = 0; i < 4; i++) box(v, plinth, 0, 0.23 - 0.15 * i, 2.12 + 0.386 * i, 11.92, 0.15, 0.46)
}
function belfry(g, small) {
  const w = small ? 3.18 : 6.96,
    d = small ? 3.2 : 6.64,
    top = small ? 28 : 41.1
  box(g, brick, 0, (top - 2) / 2, 0, w, top + 2, d)
  const courses = small ? [19, 23, 26.8, 27.71] : [13.6, 21.7, 29.5, 34.55, 35.21, 40.24]
  for (const h of courses) {
    box(g, clay, 0, h, 0, w + 0.38, 0.16, d + 0.38)
    box(g, trim, 0, h + 0.19, 0, w + 0.27, 0.21, d + 0.27)
  }
  for (let k = 0; k < 4; k++) {
    const f = at(g, 0, 0, (k * pi) / 2),
      r = k % 2 ? w / 2 : d / 2
    for (const s of sides) box(f, trim, s * (r - 0.17), top * 0.64, r + 0.04, 0.31, top * 0.704, 0.21)
    for (const y of small ? [19.51, 23.89] : [14.23, 22.46]) {
      row(small ? 2 : 3, small ? 1.75 : 4.33, (u) =>
        stained(f, u, y, r, small ? 0.55 : 1.015, small ? 2.18 : 3.46),
      )
    }
    if (!small) {
      brickwork(f, -w / 2 + 0.41, 13.88, r + 0.024, w - 0.86, 20.28)
      row(5, 5.4, (u) => stained(f, u, 36.55, r, 0.55, 2.26))
      row(11, 6.12, (u) => box(f, trim, u, 34.26, r + 0.08, 0.23, 0.48, 0.18))
      if (k % 2 === 0) {
        gable(f, 6.96, top, 7.08, r, false)
        for (let j = -1; j <= 1; j++) stained(f, j * 1.12, 42.07, r + 0.139, 0.53, j ? 1.63 : 3.05)
      }
    } else {
      gable(f, w, 27.61, 2.01, r, false)
      roundel(f, ivory, 0, 28.31, r + 0.21, 0.183, 10)
    }
  }
  if (small) {
    drum(g, tile, 0, 31.42, 0, 2.29, 0.06, 7.25, 4).rotation.y = pi / 4
    cross(g, 0, 35, 0, 1.01)
  } else {
    roof(g, tile, 0, top, 0, w + 0.35, d, 7.18)
    for (const s of sides) cross(g, 0, 48.36, s * 3.22, 1.33)
  }
}
function redChurch() {
  const g = group(-619.6, 1168.4, 0.5)
  // Basilica, projecting transepts and semicircular rear apse.
  box(g, brick, 0.56, 9.06, 0.72, 12.26, 21.74, 35.49)
  roof(g, tile, 0.56, 19.83, 0.72, 12.71, 35.98, 5.06)
  box(g, brick, 0.44, 9.01, -3.97, 21.1, 21.74, 11.77)
  roof(at(g, 0.44, -3.97, pi / 2), tile, 0, 19.82, 0, 12.16, 21.47, 5.04)
  box(g, brick, 0.45, 4.75, -0.26, 18.82, 12.95, 37.49)
  box(g, clay, 0.45, 0.11, -0.26, 19.14, 1.55, 37.83)
  for (const s of sides) {
    box(g, tile, 0.45 + s * 7.91, 12.06, -0.26, 4.26, 0.22, 37.73).rotation.z = -s * 0.49
    const side = at(g, 0.45 + s * 9.41, -0.27, (s * pi) / 2)
    for (const j of [-16.62, -14.37, -11.86, -9.26, -6.67, -4.06, 8.46, 11.22, 13.98, 16.78]) {
      const x = -s * j
      stained(side, x, 3.53, 0, 1.18, 4.51)
      if (j > -4.1 || j < -10) stained(side, x, 13.63, -3.28, 1.26, 3.31)
    }
    belfry(at(g, 0.44 + 4.79 * s, -17.4), true)
    const transept = at(g, 0.44 + s * 10.55, -3.97, (s * pi) / 2)
    gable(transept, 11.82, 19.77, 5.06, 0)
    brickwork(transept, -5.47, 7.2, 0.019, 10.95, 12.47)
    rose(transept, 0, 13.47, 0, 2.83)
    portal(transept, 0, 1.36)
    for (const j of sides) box(transept, trim, j * 5.69, 9.84, 0.098, 0.46, 19.75, 0.35)
  }
  const apse = at(g, 0.44, -18.85, pi)
  for (const [r, t, rb, h, c] of [
    [9.41, 5.58, 9.41, 14, brick],
    [9.58, 12.51, 9.58, 0.41, trim],
    [9.76, 14.22, 4.16, 3.1, tile],
  ]) {
    mesh(apse, c, new T.CylinderGeometry(rb, r, h, 32, 1, false, -pi / 2, pi), 0, t, 0, 1, 1, 0.91)
  }
  for (let i = -4; i <= 4; i++) {
    const a = (i * pi) / 9,
      f = at(apse, Math.sin(a) * 9.42, Math.cos(a) * 8.56, a)
    for (const y of [1.24, 4.88, 8.45])
      for (const s of sides) {
        arch(f, ivory, s * 0.55, y, 0.021, 0.86, 2.24, 0.15)
        arch(f, glass, s * 0.55, y + 0.12, 0.122, 0.638, 2, 0.068)
      }
  }
  const front = at(g, 0.56, 18.46)
  gable(front, 12.3, 19.83, 5.08, 0.05)
  brickwork(front, -5.6, 7.32, 0.023, 11.41, 12.4)
  brickwork(g, -26.58, 0.14, 20.445, 20.92, 5.14)
  brickwork(g, 6.96, 0.25, 20.595, 6.42, 10.24)
  rose(front, 0, 13.43, 0.05, 3.03)
  portal(front, 0, 2.25)
  for (const s of sides) box(front, trim, s * 5.88, 9.81, 0.14, 0.53, 19.6, 0.49)
  belfry(at(g, 10.18, 10.48), false)
  box(g, brick, 10.19, 4.85, 17.02, 6.96, 12.33, 7.1)
  box(g, tile, 10.19, 11.41, 17.02, 7.41, 0.28, 7.55).rotation.x = 0.14
  for (let i = 0; i < 3; i++) stained(g, 8.23 + 1.93 * i, 2.98, 20.57, 1.05, 3.91)
  // Low gallery linking the main portal with the rectory.
  box(g, brick, -16.19, 2.06, 18.78, 21.13, 6.87, 3.29)
  roof(at(g, -16.19, 18.78, pi / 2), tile, 0, 5.51, 0, 3.44, 21.14, 1.55)
  for (let i = 0; i < 6; i++) stained(g, -24.78 + 2.8 * i, 0.87, 20.43, 1.89, 3.26)
  // Arcaded terracotta friezes, mullions and the small forecourt monuments.
  for (const s of sides) {
    const transept = at(g, 0.44 + s * 10.55, -3.97, (s * pi) / 2)
    for (const f of s < 0 ? [front, transept] : [transept]) {
      for (const y of [7.73, 18.74, 19.24]) box(f, clay, 0, y, 0.086, 11.91, 0.114, 0.26)
      for (const u of sides) {
        for (let j = 0; j < 11; j++) box(f, trim, u * 5.64, 1 + j * 1.68, 0.084, 0.38, 0.22, 0.41)
        box(f, clay, u * 5.53, 13.51, 0.081, 0.204, 11.92, 0.18)
      }
    }
    const side = at(g, 0.45 + s * 9.41, -0.27, (s * pi) / 2)
    for (const [a, b] of [
      [-18, -10],
      [3, 18],
    ]) {
      for (const y of [8.61, 9.06, 10.89])
        box(side, clay, (-s * (a + b)) / 2, y, 0.13, b - a, 0.166, 0.24)
      row(13, b - a, (u) => arch(side, ivory, -s * (u + (a + b) / 2), 9.45, 0.092, 0.33, 0.32))
    }
  }
  for (const y of [4.8, 5.15]) box(g, clay, -16.19, y, 20.49, 20.63, 0.139, 0.27)
  row(28, 20.27, (u) => arch(g, ivory, -16.21 + u, 4.89, 20.55, 0.38, 0.32))
  nagasaki(site(g, -640.21, 1218.28, 0.5))
  wingedFigure(site(g, -620.52, 1205.1, 0.5))
  return g
}

function nagasaki(g) {
  const stone = 0x625455
  for (const s of sides) {
    for (let j = -1; j <= 1; j++) {
      const h = 6.23 - 0.38 * Math.abs(j)
      box(g, stone, 1.36 * s, h / 2 - 0.16, j * 0.75, 0.52, h + 0.32, 0.73)
      box(g, 0x504343, 1.66 * s, h / 2 - 0.13, j * 0.75, 0.1, h + 0.26, 0.69)
    }
    box(g, iron, 1.725 * s, 4.34, 0, 0.08, 0.157, 1.39)
    box(g, iron, 1.727 * s, 3.22, 0, 0.08, 3.78, 0.128)
    box(g, stone, 0, 3.15, s * 0.74, 3.64, 0.39, 0.36)
  }
  box(g, iron, 0, 5.91, 0, 2.53, 0.18, 0.16)
  rod(g, iron, 0.056, 0, 5.94, 0, 0, 5.51, 0)
  drum(g, copper, 0, 5.31, 0, 0.306, 0.15, 0.53)
  drum(g, copper, 0, 4.99, 0, 0.369, 0.295, 0.11)
  oval(g, iron, 0, 4.89, 0, 0.089, 0.098, 0.089)
}

function wingedFigure(g) {
  const c = 0x625547
  drum(g, plinth, 0, 0.15, 0, 1.42, 1.26, 0.61, 18)
  drum(g, copper, 0, 0.51, 0, 1.16, 1.16, 0.13)
  drum(g, c, 0, 1.34, 0, 0.83, 0.28, 1.49, 10).scale.z = 0.67
  oval(g, c, 0, 2.27, 0, 0.341, 0.527, 0.23)
  oval(g, c, -0.071, 2.93, 0, 0.23, 0.291, 0.21)
  for (const s of sides) {
    rod(g, c, 0.112, s * 0.16, 2.48, 0, s * 0.49, 2.91, 0.043)
    rod(g, c, 0.091, s * 0.49, 2.91, 0.043, s * 0.465, 3.37, 0.35)
    face(
      g,
      c,
      [
        [0, 2.31],
        [s * 1.07, 2.59],
        [s * 2.09, 3.96],
        [s * 1.13, 3.35],
        [s * 0.19, 2.94],
      ],
      -0.215,
      0.114,
    )
    for (let i = 0; i < 5; i++)
      rod(g, c, 0.071, s * 0.57, 2.55 + i * 0.1, -0.18, s * (1.63 + 0.108 * i), 3.04 + i * 0.23, -0.18)
  }
  rod(g, brass, 0.04, -1.1, 0.57, 0.58, 0.89, 4.18, 0.26)
  for (let i = 0; i < 9; i++)
    oval(g, copper, 0.95 * Math.cos(i * 0.43), 0.73, 0.82 * Math.sin(i * 0.43), 0.244, 0.195, 0.225)
}

const plane = new T.PlaneGeometry()
function panel(g, c, x, y, z, w, h) {
  return mesh(g, c, plane, x, y, z, w, h, 1)
}
function stoneBlock(g, x, z, w, d, h, c = ivory) {
  box(g, c, x, (h - 4.46) / 2, z, w, h + 3.94, d)
  box(g, plinth, x, -1.76, z, w + 0.074, 4.89, d + 0.074)
  box(g, marble, x, h - 0.19, z, w + 0.3, 0.26, d + 0.3)
  box(g, zinc, x, h - 0.049, z, w + 0.34, 0.089, d + 0.34)
}
function officeGrid(g, x, z, angle, len, cols, floors, detail = false) {
  const v = at(g, x, z, angle)
  row(cols, len, (u, i) => {
    for (let j = 0; j < floors; j++) {
      const y = 2.48 + j * 3.79
      const w = Math.min(1.47, (len / cols) * 0.59),
        h = j === 0 ? 1.93 : 2.38
      panel(v, grey, u, y, 0.058, w + 0.15, h + 0.16)
      panel(v, (j * 7 + i * 5) % 6 < 2 ? glass : shadow, u, y, 0.087, w, h)
      panel(v, frame, u, y + 0.42, 0.127, w, 0.079)
      if (detail) {
        panel(v, frame, u, y, 0.132, 0.062, h)
        box(v, marble, u, y - h / 2 - 0.064, 0.103, w + 0.2, 0.129, 0.29)
      }
    }
  })
}
function government(g) {
  // Raised central pair, glass stair shafts and the lower six-storey wings.
  stoneBlock(g, 0.46, -9.94, 35.01, 16.52, 32.74)
  officeGrid(g, 0.47, -1.68, 0, 19.41, 7, 7, true)
  stoneBlock(g, 0.55, -30.32, 43.6, 43.2, 16.3)
  stoneBlock(g, 0.58, -60.43, 38.11, 13.48, 24.7)
  officeGrid(g, 0.58, -67.18, pi, 37.4, 12, 6)
  drum(g, zinc, 0.76, 16.34, -45.18, 15.48, 12.42, 1.56, 24)
  oval(g, 0x848988, 0.76, 16.96, -45.18, 12.5, 3.71, 12.5)
  for (const s of sides) {
    const x = 0.5 + s * 23.06
    stoneBlock(g, x, -2.73, 20.93, 11.68, 35.14)
    officeGrid(g, 0.51 + s * 25.72, 3.12, 0, 13.46, 5, 9, true)
    officeGrid(g, x + 10.47 * s, -2.67, (s * pi) / 2, 10.3, 3, 9)
    const u = 0.55 + s * 15.72
    stoneBlock(g, u, -1.85, 6.66, 13.63, 37.61)
    panel(g, shadow, u, 17.05, 5.11, 4.48, 32.9)
    for (let i = 0; i < 11; i++) panel(g, frame, u, 1.25 + i * 3.19, 5.18, 4.49, 0.105)
    for (const j of [-1.49, 0, 1.49]) panel(g, frame, u + j, 17.06, 5.21, 0.066, 32.89)
    for (const j of [-1, 0, 1]) panel(g, shadow, u + j * 1.09, 35.65, 5.17, 0.78, 0.91)
    // Recesses face the forecourt. The transverse end blocks sit on the square.
    const wing = s
    stoneBlock(g, s * 50.8, -9.11, 34.5, 16.85, 24.71)
    officeGrid(g, s * 47.34, -0.68, 0, 26.69, 9, 6, true)
    officeGrid(g, s * 50.82, -17.55, pi, 32.8, 11, 6)
    stoneBlock(g, s * 82.54, -4.43, 34.84, 9.06, 24.65)
    officeGrid(g, s * 82.55, -8.98, pi, 33.61, 10, 6)
    stoneBlock(g, s * 90.1, 3.56, 19.6, 8.21, 24.61)
    officeGrid(g, s * 90.13, 7.68, 0, 18.91, 6, 6)
    officeGrid(g, s * 99.98, -0.35, (s * pi) / 2, 15.5, 5, 6)
    const core = s < 0 ? -67.34 : 69.12
    stoneBlock(g, core, 24.41, 10.04, 49.23, 24.37)
    officeGrid(g, core + s * 5.04, 24.36, (s * pi) / 2, 46.75, 14, 6)
    officeGrid(g, core - s * 5.04, 23.29, (-s * pi) / 2, 44.37, 14, 6, true)
    stoneBlock(g, core - s * 3.1, 18, 10.81, 16.32, 25.43)
    const bars = at(g, core - s * 8.53, 18, (-s * pi) / 2)
    for (let i = 0; i < 5; i++) {
      panel(bars, glass, 0, 3.11 + i * 4.39, 0.025, 14.4, 2.07)
      row(7, 14.2, (x) => panel(bars, frame, x, 3.11 + i * 4.39, 0.076, 0.081, 2.07))
    }
    stoneBlock(g, core - s * 8.4, 16.9, 13.56, 32.8, 8.52)
    officeGrid(g, core - s * 15.21, 16.99, (-s * pi) / 2, 31.37, 10, 2)
    stoneBlock(g, core - s * 3.3, 40.53, 14.33, 10.85, 22.94)
    officeGrid(g, core - s * 10.48, 40.58, (-s * pi) / 2, 9.4, 3, 6, true)
    stoneBlock(g, s * 81.48, 55.65, 25.57, 13.51, 23.76)
    officeGrid(g, s * 81.48, 62.42, 0, 24.11, 8, 6, true)
    officeGrid(g, s * 94.29, 55.65, (s * pi) / 2, 12.18, 4, 6)
    stoneBlock(g, core - 6.6 * wing, 51.53, 10.22, 11.3, 15.93)
    officeGrid(g, core - 6.6 * wing, 57.2, 0, 9.18, 3, 4)
    stoneBlock(g, core - 16.32 * wing, 48.36, 10.32, 17.65, 8.61)
    officeGrid(g, core - 16.32 * wing, 57.21, 0, 9.34, 3, 2, true)
    officeGrid(g, core - 21.5 * wing, 48.33, (-s * pi) / 2, 16.08, 5, 2)
    officeGrid(g, 0.56 + s * 21.82, -29.91, (s * pi) / 2, 38.9, 12, 4)
    officeGrid(g, 0.58 + s * 19.09, -60.45, (s * pi) / 2, 11.72, 4, 6)
  }
  // Entrance canopy and the round gilded emblem.
  box(g, ivory, 0.5, 4.86, 1.7, 24.51, 1.87, 7.32)
  box(g, marble, 0.5, 5.87, 1.7, 24.76, 0.28, 7.41)
  row(9, 22.5, (x) => {
    panel(g, shadow, x + 0.5, 2, -1.5, 2.18, 3.66)
    panel(g, brass, x + 0.5, 2, -1.43, 0.072, 3.66)
    box(g, marble, x + 0.5, 1.94, 4.52, 0.39, 3.96, 0.49)
  })
  for (const [r, z, c] of [
    [2.12, -1.46, brass],
    [1.92, -1.32, 0x82704e],
    [1.51, -1.16, 0x769188],
    [0.89, -1.03, brass],
  ])
    roundel(g, c, 0.45, 30.61, z, r, 28, 0.21)
  for (let i = 0; i < 22; i++) {
    const a = (i * pi) / 11
    oval(
      g,
      brass,
      0.45 + 1.77 * Math.cos(a),
      30.61 + 1.77 * Math.sin(a),
      -1.12,
      0.127,
      0.253,
      0.11,
    ).rotation.z = a
  }
  rod(g, zinc, 0.083, 0.45, 32.59, -3, 0.45, 40.38, -3)
  box(g, 0xa82f32, 1.95, 39.34, -3, 3, 1.32, 0.074)
  box(g, 0x3e6948, 1.95, 38.38, -3, 3, 0.63, 0.072)
}
function monument(g) {
  const granite = 0x4b4141,
    metal = 0x3f4544
  for (let i = 0; i < 4; i++)
    box(g, granite, 0, 0.17 + i * 0.23, 0, 15.42 - 0.66 * i, 0.28, 7.23 - 0.53 * i)
  box(g, granite, 0, 2.32, 0, 11.91, 2.93, 4.77)
  box(g, 0x615450, 0, 3.81, 0, 12.01, 0.22, 4.86)
  box(g, granite, 0, 5.58, 0, 3.53, 3.49, 3.39)
  box(g, zinc, 0, 7.37, 0, 3.69, 0.22, 3.45)
  for (const s of sides) {
    box(g, 0x393334, s * 3.73, 2.47, 2.42, 3.46, 1.8, 0.08)
    row(5, 3.03, (x) => oval(g, metal, s * 3.73 + x, 2.42, 2.52, 0.27, 0.61, 0.13))
    oval(g, metal, s * 0.48, 7.65, 0.39, 0.46, 0.18, 0.76)
    rod(g, metal, 0.381, s * 0.48, 7.65, 0, s * 0.39, 10.22, 0)
  }
  drum(g, metal, 0, 10.87, -0.08, 1.05, 0.86, 3.56, 11).scale.z = 0.68
  oval(g, metal, 0, 12.18, -0.04, 1.09, 1.31, 0.68)
  oval(g, metal, 0.07, 13.94, 0.22, 0.49, 0.694, 0.53).rotation.x = 0.13
  oval(g, metal, 0.09, 13.62, 0.49, 0.327, 0.37, 0.34)
  oval(g, metal, 0.11, 13.86, 0.706, 0.097, 0.17, 0.129)
  oval(g, 0x38403f, 0.12, 13.47, 0.58, 0.27, 0.21, 0.239)
  for (const s of sides) {
    oval(g, metal, 0.07 + s * 0.477, 13.89, 0.146, 0.095, 0.153, 0.09)
    box(g, metal, s * 0.44, 10.35, 0.641, 0.46, 0.072, 0.059)
    rod(g, 0x485049, 0.067, s * 0.71, 9.26, 0.41, s * 0.463, 12.19, 0.5)
  }
  for (let i = 0; i < 5; i++) oval(g, 0x555950, 0.093, 9.96 + i * 0.432, 0.622, 0.069, 0.065, 0.056)
  rod(g, metal, 0.294, -0.76, 12.8, 0, -1.24, 11.47, 0.15)
  rod(g, metal, 0.256, -1.24, 11.47, 0.15, -0.98, 10.33, 0.73)
  rod(g, metal, 0.303, 0.79, 12.69, 0, 1.15, 11.54, 0.26)
  rod(g, metal, 0.256, 1.15, 11.54, 0.26, 0.46, 11.95, 0.7)
  for (const s of sides) rod(g, 0x555854, 0.12, s * 0.56, 12.97, 0.56, s * 0.12, 11.7, 0.62)
}
function skylight(g, r, h, n) {
  const glassBlue = 0x799dad,
    rim = 0xc2cdca
  drum(g, plinth, 0, -0.16, 0, r + 0.34, r + 0.34, 1.32, n)
  drum(g, ivory, 0, 0.51, 0, r + 0.42, r + 0.42, 0.18, n)
  const curve = [0, 0.51, 0.85, 1]
  for (let k = 0; k < 3; k++) {
    const a = curve[k],
      b = curve[k + 1],
      y = 0.62 + h * (1 - (a * a + b * b) / 2)
    drum(g, k === 2 ? 0x638a9d : glassBlue, 0, y, 0, r * b, r * a, h * (b * b - a * a), n)
    if (a) drum(g, rim, 0, 0.62 + h * (1 - a * a), 0, r * a + 0.055, r * a + 0.055, 0.068, n)
    for (let i = 0; i < n; i++) {
      const x = Math.cos((2 * pi * i) / n) * r,
        z = Math.sin((2 * pi * i) / n) * r
      rod(
        g,
        rim,
        r > 0.6 ? 0.041 : 0.026,
        x * a,
        0.655 + h * (1 - a * a),
        z * a,
        x * b,
        0.655 + h * (1 - b * b),
        z * b,
      )
    }
  }
}
function fountain(g) {
  drum(g, plinth, 0, -0.16, 0, 16.35, 16.35, 1.44, 48)
  drum(g, grey, 0, 0.62, 0, 16.54, 16.54, 0.18, 48)
  drum(g, 0x609eac, 0, 0.728, 0, 15.78, 15.78, 0.067, 48)
  skylight(at(g, 0, 0, 0, 0.27), 12.14, 2.54, 32)
  drum(g, copper, 0, 4.07, 0, 1.86, 2.19, 1.31, 24)
  drum(g, brass, 0, 4.76, 0, 2.32, 2.34, 0.17, 24)
  for (let i = 0; i < 24; i++) {
    const a = (i * pi) / 12
    rod(
      g,
      copper,
      0.14,
      Math.sin(a) * 1.86,
      3.51,
      Math.cos(a) * 1.86,
      Math.sin(a) * 2.29,
      4.74,
      Math.cos(a) * 2.29,
    )
  }
  // Three long-necked birds, each facing outwards above the glass dome.
  for (let i = 0; i < 3; i++) {
    const f = at(g, 0, 0, (2 * pi * i) / 3)
    oval(f, copper, 0, 5.9, 1.14, 0.37, 0.43, 1.09).rotation.x = -0.38
    rod(f, copper, 0.121, 0, 6.16, 1.82, 0, 7.37, 2.42)
    oval(f, copper, 0, 7.39, 2.48, 0.161, 0.16, 0.249)
    rod(f, copper, 0.057, 0, 7.43, 2.68, 0, 7.61, 3.33)
    for (const s of sides) {
      rod(f, copper, 0.068, s * 0.19, 5.87, 0.91, s * 0.266, 4.76, 0.42)
      face(
        f,
        copper,
        [
          [0, 5.96],
          [s * 0.78, 6.91],
          [s * 2.14, 7.36],
          [s * 1.35, 6.12],
          [s * 0.24, 5.8],
        ],
        1.149,
        0.21,
      )
      for (let j = 0; j < 5; j++)
        rod(
          f,
          copper,
          0.057,
          s * 1.25,
          6.36 + j * 0.112,
          1.13,
          s * (1.84 + 0.115 * j),
          6.69 + 0.21 * j,
          1.13,
        )
    }
  }
}
function paving(g) {
  // A triangulated surface avoids floating paving on the square's shallow slope.
  const slope = (x, z) => {
    const t = g.rotation.y,
      u = g.position.x,
      v = g.position.z
    return (
      ground(u + x * Math.cos(t) + z * Math.sin(t), v - x * Math.sin(t) + z * Math.cos(t)) - ground(u, v)
    )
  }
  const batches = new Map()
  function square(x, z, w, d, c, h) {
    if (!batches.has(c)) batches.set(c, [])
    const p = batches.get(c)
    for (const [u, v] of [
      [x, z],
      [x, z + d],
      [x + w, z + d],
      [x, z],
      [x + w, z + d],
      [x + w, z],
    ])
      p.push(u, slope(u, v) + h, v)
  }
  for (let i = -4; i < 4; i++)
    for (let j = 1; j < 10; j++) {
      const x = 1.3 + 10 * i,
        z = j * 10
      square(x, z, 10, 10, 0xdbcab6, 0.074)
      square(x + 0.37, z + 0.37, 9.26, 9.26, (i + j) % 2 ? 0xb48172 : 0xb07d70, 0.118)
    }
  for (const [color, points] of batches) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.setAttribute(
      'uv',
      new T.Float32BufferAttribute(
        points.filter((_, i) => i % 3 !== 1),
        2,
      ),
    )
    geo.setIndex(Array.from({ length: points.length / 3 }, (_, i) => i))
    geo.computeVertexNormals()
    mesh(g, color, geo, 0, 0, 0)
  }
}
function independence() {
  const g = group(-786, 1219, 0.516)
  government(g)
  paving(g)
  monument(site(g, -754.53, 1271.17, 0.516))
  fountain(site(g, -587.83, 1264.32))
  skylight(site(g, -707.95, 1353.81), 7.53, 1.79, 20)
  for (const [x, z] of [
    [-489.4, 1192.6],
    [-524.9, 1235.2],
    [-542.9, 1199.9],
    [-665, 1272.5],
    [-761.6, 1309],
    [-720.1, 1285.7],
  ]) {
    skylight(site(g, x, z), 5.44, 1.16, 16)
  }
  for (const [x, z] of [
    [-530.2, 1215.6],
    [-622.9, 1293],
    [-509.9, 1204.2],
    [-516.7, 1207.7],
    [-543.6, 1222.6],
    [-536.9, 1219],
    [-629.55, 1296.6],
    [-648.9, 1307.3],
    [-642, 1303.2],
    [-655.7, 1311.3],
  ]) {
    skylight(site(g, x, z), 2.74, 0.56, 12)
  }
  return g
}

// GUM: deep storefronts below the three string courses, paired pilasters,
// central triple arch and a taller crown on the cross-street elevation.
const limestone = 0xd9cebd,
  cornice = 0xeee6d9,
  inset = 0xad9f8e
function lintels(g, w) {
  for (const y of [1.2, 7.73, 13, 18.03, 21.84, 24.46]) {
    box(g, inset, 0, y - 0.15, 0.21, w + 0.29, 0.29, 0.58)
    box(g, cornice, 0, y + 0.04, 0.37, w + 0.54, 0.23, 0.85)
    box(g, limestone, 0, y + 0.22, 0.22, w + 0.39, 0.15, 0.62)
  }
  box(g, zinc, 0, 24.69, 0.25, w + 0.61, 0.09, 0.67)
  row(Math.round(w / 0.57), w, (x) => box(g, cornice, x, 17.59, 0.26, 0.21, 0.26, 0.26))
}
function shopGlass(g, x, y, w, h, light = false) {
  box(g, inset, x, y, 0.076, w + 0.23, h + 0.27, 0.17)
  panel(g, light ? 0x78909c : 0x344451, x, y, 0.18, w, h)
  panel(g, light ? 0x93a6ac : 0x526875, x, y + h * 0.29, 0.19, w, h * 0.37)
  for (const s of sides) box(g, cornice, x + s * (w / 2 + 0.11), y, 0.21, 0.15, h + 0.16, 0.28)
  const count = w > 3 ? 4 : 2
  for (let i = 1; i < count; i++)
    box(g, light ? ivory : iron, x + w * (i / count - 0.5), y, 0.23, 0.066, h, 0.07)
  box(g, light ? ivory : iron, x, y + 0.1 * h, 0.24, w, 0.101, 0.072)
  box(g, cornice, x, y - h / 2 - 0.09, 0.22, w + 0.4, 0.17, 0.38)
  if (!light) {
    const colors = [0xbd916b, 0x889d95, 0xad6f61, 0xa6aba1]
    const display = Math.round(x * 1.26) % 5,
      c = colors[Math.floor(Math.abs(x * 0.56)) % 4]
    // Recessed display with a plinth, two garments and a backlit sign.
    box(g, 0x786e60, x, y - 1.96, 0.278, w - 0.31, 0.29, 0.11)
    for (const s of sides) {
      const u = x + s * w * 0.138
      if (display === s || !display || display === -2) {
        for (let j = 0; j < 2; j++) {
          const yy = y - 1.72 + 0.67 * j
          box(g, brass, u, yy, 0.28, 0.94, 0.067, 0.062)
          box(g, j ? c : oak, u, yy + 0.216, 0.29, 0.564, 0.36, 0.087)
          for (const sign of sides)
            beam(g, brass, u + sign * 0.132, yy + 0.4, u, yy + 0.517, 0.343, 0.034, 0.045)
        }
        continue
      }
      oval(g, 0xb29b81, u, y - 0.27, 0.292, 0.13, 0.173, 0.067)
      face(
        g,
        s < 0 ? c : 0xe2ccb1,
        [
          [u - 0.24, y - 0.48],
          [u - 0.14, y - 0.43],
          [u + 0.18, y - 0.43],
          [u + 0.26, y - 0.57],
          [u + 0.22, y - 0.92],
          [u + 0.314, y - 1.56],
          [u - 0.29, y - 1.56],
          [u - 0.19, y - 0.91],
        ],
        0.287,
        0.064,
      )
      for (const j of sides) box(g, inset, u + j * 0.11, y - 1.69, 0.284, 0.092, 0.27, 0.065)
    }
    for (let i = 0; i < 3; i++)
      box(g, 0xb9a67d, x, y + 0.62 + i * 0.088, 0.28, 0.99 - i * 0.124, 0.034, 0.046)
  }
}
function pediment(g, x, y, w, h) {
  face(
    g,
    inset,
    [
      [x - w / 2, y],
      [x + w / 2, y],
      [x, y + h],
    ],
    0.41,
    0.22,
  )
  for (const s of sides) beam(g, cornice, x + (s * w) / 2, y, x, y + h, 0.56, 0.17, 0.43)
  box(g, cornice, x, y, 0.47, w + 0.17, 0.21, 0.42)
}
function gumDoors(g) {
  for (const i of [-1, 0, 1]) {
    const x = i * 3.63
    arch(g, iron, x, 0.68, 0.31, 3.43, 5.69, 0.28)
    arch(g, glass, x, 0.73, 0.47, 3.13, 5.41, 0.15)
    for (const s of sides) {
      box(g, oak, x + s * 0.718, 2.64, 0.57, 1.39, 3.77, 0.14)
      box(g, 0x31363b, x + s * 0.718, 2.83, 0.661, 1.09, 2.99, 0.052)
      box(g, brass, x + s * 0.181, 2.31, 0.74, 0.068, 0.75, 0.091)
      box(g, iron, x + s * 1.55, 2.69, 0.49, 0.15, 3.94, 0.3)
      beam(g, iron, x, 4.5, x + s * 1.07, 5.58, 0.581, 0.066, 0.067)
    }
    box(g, iron, x, 4.53, 0.56, 3.02, 0.19, 0.22)
    drum(g, iron, x + 1.771, 2.64, 0.48, 0.122, 0.12, 4.19, 9)
  }
  // The three gold letters on the central frieze are individual raised strokes.
  box(g, 0x705545, 0, 6.99, 0.36, 5.73, 0.98, 0.25)
  const bar = (x, y, u, v) => beam(g, 0xf4d18f, x, y, u, v, 0.53, 0.116, 0.093)
  bar(-2.05, 6.63, -2.05, 7.34)
  bar(-2.05, 7.34, -1.16, 7.34)
  bar(-0.67, 7.34, 0.02, 6.91)
  bar(0.64, 7.34, -0.5, 6.63)
  bar(1, 6.63, 1, 7.34)
  bar(1, 7.34, 1.57, 6.94)
  bar(1.57, 6.94, 2.16, 7.34)
  bar(2.16, 7.34, 2.16, 6.63)
  for (const s of sides) {
    box(g, ivory, s * 6.52, 3.72, 0.19, 0.72, 5.64, 0.57)
    box(g, cornice, s * 6.52, 6.65, 0.25, 0.95, 0.4, 0.73)
    box(g, iron, s * 7.59, 3.69, 0.215, 0.94, 1.49, 0.23)
    box(g, brass, s * 7.59, 3.69, 0.324, 0.75, 1.32, 0.07)
    for (let i = 0; i < 4; i++) box(g, iron, s * 7.59, 3.42 + i * 0.19, 0.37, 0.57, 0.046, 0.05)
  }
  for (let i = 0; i < 5; i++)
    box(g, plinth, 0, 0.85 - i * 0.18, 1.03 + i * 0.39, 12.14 + 0.29 * i, 0.18, 0.44)
}
function shoppingFacade(g, w, n, main) {
  const span = (w - 2.9) / n
  lintels(g, w)
  row(n, span * n, (x, i) => {
    const center = Math.abs(i - (n - 1) / 2) < 1.15
    if (!(main && center)) shopGlass(g, x, 4.13, span - 1.58, 5.01)
    shopGlass(g, x, 10.58, span - 1.58, 4.05, true)
    shopGlass(g, x, 15.61, span - 2.23, 3.68, true)
    if ((center && !main) || i === 1 || i === n - 2 || (main && i === Math.floor(n / 2)))
      pediment(g, x, 17.49, span - 0.87, 0.94)
    shopGlass(g, x, 20.07, Math.max(1.41, span - 3.1), 2.79, true)
    for (const s of sides) {
      roundel(g, inset, x + s * (span / 2 - 0.97), 20.06, 0.176, 0.398, 12, 0.12)
      roundel(g, ivory, x + s * (span / 2 - 0.97), 20.06, 0.25, 0.254, 12, 0.071)
    }
    if (i % 2 === 0) {
      pediment(g, x, 22.59, 2.26, 0.79)
      roundel(g, brass, x, 22.89, 0.67, 0.179, 8)
    }
  })
  row(n + 1, span * (n + 1), (x) => {
    const aboveDoor = main && Math.abs(x) < 4
    box(g, limestone, x, aboveDoor ? 14.82 : 11.55, 0.163, 1.06, aboveDoor ? 13.81 : 20.41, 0.58)
    if (!aboveDoor)
      for (let j = 0; j < 9; j++)
        box(g, j % 3 ? limestone : ivory, x, 1.78 + j * 0.66, 0.37, 1.19, 0.59, 0.42)
    for (const y of [1.55, 7.25, 8.38, 12.52, 13.66, 17.21, 18.77, 21.42, 22.59, 24.04])
      if (!aboveDoor || y > 8) box(g, marble, x, y, 0.398, 1.37, 0.273, 0.56)
    for (const s of sides) {
      box(g, cornice, x + s * 0.44, 10.39, 0.49, 0.21, 4.13, 0.28)
      drum(g, cornice, x + s * 0.55, 15.41, 0.49, 0.219, 0.172, 3.56, 9)
    }
    box(g, ivory, x, 23.43, 0.19, 0.82, 2.46, 0.6)
    box(g, cornice, x, 24.72, 0.24, 1.17, 0.26, 0.76)
  })
  if (main) gumDoors(g)
  else {
    box(g, limestone, 0, 25.28, 0.12, 17.2, 1.52, 0.51)
    box(g, cornice, 0, 26.08, 0.23, 17.81, 0.27, 0.77)
    for (const x of [-7.9, 7.9]) box(g, marble, x, 25.37, 0.36, 0.9, 1.39, 0.51)
    pediment(g, 0, 25.13, 4.65, 0.9)
  }
}
function gum() {
  const g = group(43, 716, 0.693)
  stoneBlock(g, 12.44, 23, 82.36, 20.4, 24.55, limestone)
  stoneBlock(g, 39.06, 5.55, 29.13, 14.8, 24.54, limestone)
  stoneBlock(g, 6.34, 10.05, 26.2, 5.94, 21.46, limestone)
  stoneBlock(g, -21.02, 0.61, 15.51, 25.05, 22.38, limestone)
  stoneBlock(g, -14.37, -23.98, 58.75, 27.56, 21.69, limestone)
  stoneBlock(g, -47.22, -24.64, 7.6, 17.01, 20.42, limestone)
  stoneBlock(g, -38.27, -9.26, 11.07, 2.56, 18.56, limestone)
  officeGrid(g, -14.32, -37.8, pi, 55.9, 17, 5)
  officeGrid(g, 15.06, -23.71, pi / 2, 26.5, 8, 5)
  officeGrid(g, -51.03, -24.71, -pi / 2, 15.52, 5, 5)
  officeGrid(g, 39.09, -1.87, pi, 27.97, 8, 5)
  officeGrid(g, 6.34, 7.05, pi, 24.71, 8, 5)
  officeGrid(g, -28.82, 9.13, -pi / 2, 38, 10, 5)
  officeGrid(g, -13.25, 1.19, pi / 2, 21.53, 6, 5)
  shoppingFacade(at(g, 12.44, 33.22), 82.36, 13, true)
  shoppingFacade(at(g, 53.66, 15.73, pi / 2), 35.06, 5, false)
  // Roof lights, ventilation heads and parapets are visible from the avenue.
  for (const s of sides) {
    box(g, limestone, 12.42, 24.69, 23 + s * 10.01, 82.45, 0.44, 0.39)
    box(g, limestone, 12.42 + s * 41, 23.05, 23, 0.39, 3.32, 20.41)
    for (let j = 0; j < 4; j++) box(g, grey, -32 + j * 12, 22.23, -24 + s * 9.5, 2.24, 1.26, 1.67)
  }
  for (let j = 0; j < 5; j++) {
    const x = -18 + j * 15.4
    box(g, grey, x, 24.83, 22, 7.42, 0.72, 4.47)
    roof(g, 0x82959a, x, 25.19, 22, 7.44, 4.28, 1.12)
  }
  return g
}
export const avenueModels = [
  {
    id: 'red-church',
    skip: [100418249],
    make: redChurch,
    view: [-649, 1233, 44, -618, 1172, 17, -593, 1237, 16],
  },
  {
    id: 'independence',
    skip: [100041810, 1149711522, 1149711523, 41829514, 41829516],
    make: independence,
    view: [-593, 1418, 109, -749, 1257, 11, -690, 1358, 14],
  },
  { id: 'gum', skip: [27422412], make: gum, view: [84, 794, 36, 67, 727, 11, 73, 781, 11] },
]

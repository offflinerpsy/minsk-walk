import { naveInterior, portalDetails } from './redDetails.js'
import { lettering, surface } from './avenueDetail.js'
import * as T from 'three'
import { ground, roadHeight, R, samples } from './geo.js'
import { gumLeninSide, gumCapWidthExtra, gumDoors as doorCentres, sillTop, sillVertices, apron } from './gumSite.js'
import { inlay } from './independenceLight.js'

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
// White glazed lozenges set into the stepped brickwork of the gables and belfry.
function lozenges(g, y, z, width, count, size) {
  row(count, width, (x) => {
    panel(g, marble, x, y, z, size, size).rotation.z = pi / 4
  })
}
function colonette(g, x, y, z, h, r) {
  drum(g, marble, x, y + h * 0.5, z, r, 0.87 * r, h, 8)
  for (const s of sides) {
    const v = y + (s > 0 ? h : 0)
    drum(g, ivory, x, v - 0.45 * r * s, z, r * (1.28 - 0.35 * s), r * (1.28 + 0.35 * s), 1.08 * r, 8)
    box(g, marble, x, v + 0.16 * r * s, z, 3.46 * r, 0.67 * r, 3.46 * r)
  }
}
function triplet(g, x, y, z, pitch, height, centreRise = 0) {
  for (let j = -1; j <= 1; j++) {
    const h = height + (j ? 0 : centreRise)
    arch(g, clay, x + j * pitch, y, z + 0.07, pitch + 0.04, h + 0.12)
    arch(g, inlay.lead, x + j * pitch, y + 0.07, z + 0.147, pitch * 0.85, h - 0.06, 0.052)
  }
  box(g, copper, x, y, z + 0.18, pitch * 3.09, 0.098, 0.42)
  for (const s of sides)
    colonette(g, x + s * pitch * 0.5, y + 0.08, z + 0.2, height - pitch * 0.47, pitch * 0.147)
}
function gableBand(g, w, y, rise, z) {
  const angle = Math.atan2(2 * rise, w)
  const len = Math.hypot(w / 2, rise) - 0.85
  for (const s of sides) {
    const band = at(g, (w / 4) * s, z, 0, y + rise * 0.5 - 0.25)
    band.rotation.z = -s * angle
    lozenges(band, 0, 0, len, Math.round(len / 0.36), 0.23)
    box(band, clay, 0, -0.24, -0.025, len, 0.077, 0.1)
  }
}
function stained(g, x, y, z, w, h) {
  arch(g, clay, x, y - 0.07, z + 0.043, w + 0.28, h + 0.25)
  arch(g, w < 0.61 ? shadow : inlay.lead, x, y, z + 0.125, w, h, 0.08)
  box(g, trim, x, y - 0.09, z + 0.139, w + 0.39, 0.16, 0.32)
  if (w < 0.6) return
  box(g, frame, x, y + h * 0.43, z + 0.178, 0.05, h * 0.86, 0.05)
  for (const f of [0.29, 0.63]) box(g, frame, x, y + h * f, z + 0.182, w, 0.055, 0.049)
}
function roseInset(g, c, x, y, z, r, n, d = 0.1) {
  // Small insets lie flush on their mounting. Keep the front face only.
  return r < 0.44
    ? mesh(g, c, new T.CircleGeometry(r, n), x, y, z + d / 2)
    : roundel(g, c, x, y, z, r, n, d)
}
function rose(g, x, y, z, r) {
  roseInset(g, clay, x, y, z + 0.05, r * 1.17, 40, 0.18)
  roseInset(g, trim, x, y, z + 0.166, r * 1.082, 40)
  roseInset(g, shadow, x, y, z + 0.23, r, 36)
  for (let i = 0; i < 9; i++) {
    const a = (i * pi) / 4,
      xx = x + (i === 8 ? 0 : Math.sin(a) * 0.676 * r),
      yy = y + (i === 8 ? 0 : Math.cos(a) * 0.676 * r)
    const radius = r * (i === 8 ? 0.391 : 0.252)
    roseInset(g, ivory, xx, yy, z + 0.282, radius, 14)
    roseInset(g, i % 2 ? inlay.rose : inlay.pearl, xx, yy, z + 0.341, radius * 0.82, 14, 0.057)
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
    roseInset(g, brass, xx, yy, z + 0.424, radius * 0.13, 8, 0.05)
    for (const s of sides) {
      roseInset(g, 0x82554c, xx + s * radius * 0.51, yy, z + 0.399, radius * 0.18, 8, 0.03)
      roseInset(g, 0x507286, xx, yy + s * radius * 0.51, z + 0.399, radius * 0.18, 8, 0.03)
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
    gableBand(g, w, y, rise, z + 0.27)
    for (let i = -1; i <= 1; i++) stained(g, i * 0.93, y + 0.56, z + 0.14, 0.57, i === 0 ? 2.85 : 2.05)
    cross(g, 0, y + rise + 0.18, z, 1.32)
  }
}
// Entry seen in the Commons "Main entrance" study. A single dark bronze
// arch is flanked by two stepped triplets of stained glass.
function portal(g, x, z, main = false) {
  const v = at(g, x, z)
  if (main) portalDetails(v)
  box(v, brick, 0, 2.82, 0, 11.85, 6.24, 3.91)
  box(v, trim, 0, 5.7, 0, 12.04, 0.24, 4.02)
  box(v, tile, 0, 6.63, 0, 12.27, 0.25, 4.52).rotation.x = 0.37
  box(v, copper, 0, 5.86, 2.21, 12.22, 0.14, 0.17)
  for (const s of sides) {
    triplet(v, 3.65 * s, 1.35, 1.99, 0.79, 2.24, 0.93)
    lozenges(at(v, 3.95 * s, 2.063), 5.32, 0, 3.64, 8, 0.286)
    for (const h of [5.05, 5.59]) box(v, clay, 3.95 * s, h, 2, 3.86, 0.075, 0.16)
    box(v, copper, 5.65 * s, 3.04, 2.12, 0.114, 5.68, 0.115)
  }
  // The roof is interrupted by a small relief under a projecting pediment.
  box(v, brick, 0, 5.39, 1.29, 3.84, 1.67, 1.64)
  gable(v, 3.86, 6.07, 1.87, 2.079, false)
  roof(v, tile, 0, 6.16, 0.91, 3.99, 2.44, 1.87)
  roundel(v, copper, 0, 6.08, 2.269, 0.849, 18)
  roundel(v, 0x82735e, 0, 6.08, 2.312, 0.733, 18)
  box(v, copper, 0, 6.04, 2.398, 0.118, 1.22, 0.102)
  box(v, copper, 0, 6.32, 2.4, 0.86, 0.108, 0.11)
  for (const [i, c] of [clay, trim, brick, clay, copper, iron].entries())
    arch(v, c, 0, 0.31, 2.17 + i * 0.075, 3.76 - i * 0.21, 5.07 - i * 0.104, 0.095)
  arch(v, inlay.lead, 0, 0.66, 2.614, 2.27, 3.93, 0.052)
  for (const s of sides) {
    const x = 0.591 * s
    box(v, copper, x, 1.53, 2.67, 1.15, 1.89, 0.075)
    panel(v, iron, x, 1.56, 2.72, 1.012, 1.55)
    for (let i = 0; i < 4; i++)
      panel(v, 0x82735e, x, 0.99 + i * 0.366, 2.733, 0.248, 0.248).rotation.z = pi / 4
    box(v, brass, 0.134 * s, 1.81, 2.79, 0.053, 0.59, 0.068)
    for (let i = 0; i < 4; i++) {
      box(v, iron, s * 2.12, 1.21 - i * 0.153, 2.72 + i * 0.52, 0.058, 0.993, 0.058)
    }
    rod(v, iron, 0.052, s * 2.12, 1.71, 2.72, s * 2.12, 1.25, 4.28)
    for (let j = 0; j < 7; j++)
      rod(
        v,
        iron,
        0.023,
        s * 2.12,
        1.51 - j * 0.079,
        2.72 + j * 0.22,
        s * 2.12,
        0.64 - j * 0.079,
        2.94 + j * 0.22,
      )
  }
  box(v, copper, 0, 2.54, 2.682, 0.074, 4.12, 0.073)
  for (let i = 0; i < 7; i++) {
    const y = 0.632 - 0.151 * i
    box(v, plinth, 0, y, 2.56 + i * 0.327, 4.97 + i * 0.19, 0.166, 0.549)
    box(v, grey, 0, y + 0.052, 2.813 + i * 0.327, 5 + i * 0.19, 0.056, 0.085)
  }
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
    if (small) {
      for (const y of [19.51, 23.89]) row(2, 1.75, (u) => stained(f, u, y, r, 0.55, 2.18))
    } else {
      for (const y of [14.23, 23.91]) {
        triplet(f, 0, y, r, 1.22, 3.16)
        row(13, 5.63, (x) => arch(f, ivory, x, y - 1.29, r + 0.126, 0.282, 0.297))
      }
      for (const y of [32.32, 33.47]) box(f, clay, 0, y, r + 0.11, 6.21, 0.132, 0.22)
      for (const y of [32.68, 33.11]) lozenges(f, y, r + 0.136, 5.98, 13, 0.264)
      row(9, 5.91, (x) => {
        arch(f, clay, x, 34.38, r + 0.103, 0.65, 0.98)
        arch(f, brick, x, 34.41, r + 0.16, 0.417, 0.77)
      })
    }
    if (!small) {
      row(5, 5.4, (u) => stained(f, u, 36.55, r, 0.55, 2.26))
      row(11, 6.12, (u) => box(f, trim, u, 34.26, r + 0.08, 0.23, 0.48, 0.18))
      if (k % 2 === 0) {
        gable(f, 6.96, top, 7.08, r, false)
        gableBand(f, 6.96, top, 7.08, r + 0.21)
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
  // Keep the exterior transept dimensions, leave the centre nave open.
  for (const sign of sides) box(g, brick, 0.44 + sign * 8.23, 9.01, -3.97, 4.64, 21.74, 11.77)
  naveInterior(at(g, 0.56, 0))
  roof(at(g, 0.44, -3.97, pi / 2), tile, 0, 19.82, 0, 12.16, 21.47, 5.04)
  for (const sign of sides) box(g, brick, 0.45 + sign * 7.635, 4.75, -0.26, 3.55, 12.95, 37.49)
  for (const sign of sides) box(g, clay, 0.45 + sign * 7.69, 0.11, -0.26, 3.76, 1.55, 37.83)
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
  rose(front, 0, 13.43, 0.05, 3.03)
  portal(front, 0, 2.25, true)
  for (const s of sides) box(front, trim, s * 5.88, 9.81, 0.14, 0.53, 19.6, 0.49)
  belfry(at(g, 10.18, 10.48), false)
  // The narthex turns around the tower. Its curved chapels, copper flashings
  // and masonry plinths read clearly when approaching from the fountain.
  box(g, brick, 10.19, 2.03, 17.02, 6.96, 7.06, 7.1)
  roof(g, tile, 10.19, 5.53, 17.02, 7.28, 7.54, 2.26)
  gable(at(g, 10.19, 20.55), 7, 5.55, 2.29, 0, false)
  triplet(g, 10.19, 1.1, 20.61, 0.98, 2.94, 0.65)
  const sideRose = at(g, 13.66, 10.48, pi / 2)
  rose(sideRose, 0, 10.47, 0.034, 1.23)
  for (const [px, pz, yaw, h, r] of [
    [10.19, 13.8, 0, 9.62, 1.95],
    [13.65, 17.23, pi / 2, 3.85, 1.47],
  ]) {
    const bay = at(g, px, pz, yaw)
    drum(bay, brick, 0, (h - 1) / 2, 0, r, r, h + 1, 18)
    drum(bay, clay, 0, h, 0, r + 0.13, r + 0.09, 0.23, 18)
    drum(bay, tile, 0, h + r * 0.47, 0, r + 0.17, 0.08, r * 0.93, 18)
    for (const a of [-0.79, 0, 0.79])
      stained(at(bay, r * Math.sin(a), r * Math.cos(a), a), 0, h - 2.58, 0, 0.53, 1.93)
  }
  // Low gallery linking the main portal with the rectory.
  box(g, brick, -16.19, 2.06, 18.78, 21.13, 6.87, 3.29)
  box(g, 0x85766a, -16.19, 0.19, 18.78, 21.48, 1.18, 3.69)
  roof(at(g, -16.19, 18.78, pi / 2), tile, 0, 5.51, 0, 3.44, 21.14, 1.55)
  const end = at(g, -26.78, 18.78, -pi / 2)
  gable(end, 3.48, 5.51, 1.58, 0, false)
  stained(end, 0, 0.85, 0, 1.69, 3.46)
  for (const s of sides) {
    triplet(g, -16.19 + s * 6.48, 0.91, 20.43, 1.42, 3.16)
    box(g, trim, -16.19 + s * 10.36, 3.19, 20.5, 0.45, 4.83, 0.47)
  }
  const centre = at(g, -16.19, 20.79)
  box(centre, brick, 0, 3.17, -1.79, 5.51, 6.01, 3.58)
  gable(centre, 5.53, 6.17, 2.43, 0, false)
  roof(centre, tile, 0, 6.24, -1.78, 5.71, 3.71, 2.4)
  stained(centre, 0, 0.86, 0, 2.59, 4.45)
  for (const s of sides) box(centre, trim, 2.51 * s, 3.46, 0.068, 0.42, 5.31, 0.29)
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
  for (const s of sides) {
    const x = -16.19 + 6.54 * s
    for (const y of [4.67, 5.23]) box(g, clay, x, y, 20.49, 7.64, 0.139, 0.27)
    row(13, 7.38, (u) => arch(g, ivory, x + u, 4.82, 20.55, 0.38, 0.32))
  }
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
      const w = Math.min(1.56, (len / cols) * 0.545),
        h = j === 0 ? 2.01 : 2.61
      panel(v, plinth, u, y, 0.058, w + 0.161, h + 0.195)
      panel(v, (j * 7 + i * 5) % 6 < 2 ? glass : shadow, u, y, 0.087, w, h)
      panel(v, frame, u, y + 0.42, 0.127, w, 0.079)
      if (detail) {
        for (const s of sides) panel(v, frame, u + s * w * 0.174, y, 0.132, 0.045, h)
        panel(v, frame, u, y - 0.43, 0.134, w, 0.049)
        box(v, grey, u, y + h * 0.5 + 0.04, 0.108, w + 0.26, 0.103, 0.271)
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
    for (const edge of sides) box(g, grey, u + edge * 2.34, 17.05, 5.066, 0.195, 33.2, 0.516)
    for (let i = 0; i < 10; i++) panel(g, 0x4b5356, u, 2.98 + i * 3.19, 5.162, 4.48, 0.58)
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
  box(g, marble, 0.659, 39.025, -3, 0.319, 1.919, 0.089)
  for (let i = 0; i < 8; i++)
    for (const side of sides)
      panel(g, 0xa82f32, 0.659, 38.224 + i * 0.231, -3 + side * 0.051, 0.153, 0.153).rotation.z = pi / 4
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
// Faceted granite drums, bronze relief and silver ribs sit above the shopping
// galleries. The two openwork masts stand on the forecourt pair of lanterns.
function mast(g, y) {
  drum(g, plinth, 0, y, 0, 1.74, 1.4, 0.52, 12)
  drum(g, brass, 0, y + 0.38, 0, 0.54, 0.4, 0.59)
  drum(g, grey, 0, y + 7.42, 0, 0.186, 0.126, 14.35, 10)
  for (let i = 0; i < 8; i++) {
    const f = at(g, 0, 0, (i * pi) / 4, y)
    rod(f, zinc, 0.068, 0, 13.65, 0.04, 0, 14.27, 2.61)
    rod(f, zinc, 0.065, 0, 14.27, 2.61, 0, 13.71, 2.61)
    drum(f, zinc, 0, 13.61, 2.61, 0.46, 0.19, 0.29, 9)
    drum(f, 0xf9c772, 0, 13.38, 2.61, 0.19, 0.42, 0.23, 9)
    for (const [h, c] of [
      [7.12, brass],
      [9.11, 0x438482],
      [11.14, frame],
    ]) {
      const wing = at(f, 0, 0.67, 0, h)
      wing.rotation.x = 0.68
      panel(wing, c, 0, 0, 0, 0.39, 1.63)
    }
    rod(f, frame, 0.047, 0, 12.17, 0, 0, 14.27, 2.61)
  }
  for (const h of [6.5, 8.52, 10.54, 12.53, 14.61]) drum(g, brass, 0, y + h, 0, 0.32, 0.31, 0.206, 10)
  drum(g, zinc, 0, y + 15.1, 0, 0.32, 0.014, 1.27, 8)
}
// Low circular flower beds follow the base of the reliefs. Shared four-sided
// buds make the colour visible on approach without alpha cards or extra passes.
const bloom = new T.OctahedronGeometry(1)
function flowerRing(g, r, n) {
  drum(g, 0x8a7e73, 0, -0.103, 0, r + 0.76, r + 0.74, 0.64, n)
  drum(g, 0x494c2d, 0, 0.216, 0, r + 0.63, r + 0.61, 0.035, n)
  for (let i = 0; i < n * 3; i++) {
    const angle = (2 * pi * (i + 0.5)) / (n * 3)
    const radius = r + 0.476 + 0.063 * Math.sin(i * 24.14)
    const plant = at(g, radius * Math.sin(angle), radius * Math.cos(angle), angle, 0.245)
    for (const s of sides)
      panel(plant, i % 2 ? 0x547132 : 0x455726, s * 0.105, 0.075, 0.04, 0.32, 0.132).rotation.z =
        s * 0.46
    mesh(
      plant,
      [0x9e3152, 0xdb5579, 0xe7d2ce, 0x8a2b41][i % 4],
      bloom,
      0,
      0.162 + 0.044 * Math.cos(i * 7.19),
      0,
      0.145,
      0.098,
      0.129,
    )
  }
}
function skylight(g, r, h, n, lamp = false) {
  const rim = 0xc2cdca
  const small = r < 3,
    basin = r > 10
  const sill = small ? 1.03 : 0.62
  drum(g, plinth, 0, -0.28, 0, r + 0.52, r + 0.21, 1.16, n)
  drum(g, 0x645957, 0, sill * 0.57, 0, r + 0.22, r + 0.23, sill * 0.68, n)
  drum(g, 0x918680, 0, sill - 0.103, 0, r + 0.36, r + 0.33, 0.179, n)
  drum(g, copper, 0, sill - 0.016, 0, r + 0.14, r + 0.095, 0.048, n)
  if (small || lamp) flowerRing(g, r, n)
  if (small) {
    drum(g, 0x897e75, 0, 0.33, 0, r + 0.3, r + 0.31, 0.116, n)
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) * pi * 2) / n
      const f = at(
        g,
        Math.sin(a) * (r + 0.24) * Math.cos(pi / n),
        Math.cos(a) * (r + 0.24) * Math.cos(pi / n),
        a,
      )
      for (const s of sides) {
        beam(f, 0x9e8e7f, s * 0.58, 0.47, 0, 0.776, 0.032, 0.073, 0.075)
        panel(f, 0xb8a595, s * 0.31, 0.702, 0.058, 0.23, 0.091).rotation.z = s * 0.61
      }
      panel(f, brass, 0, 0.54, 0.058, 0.179, 0.179).rotation.z = pi / 4
    }
  }
  const curve = basin ? [0, 0.28, 0.53, 0.73, 0.89, 1] : [0, 0.48, 0.81, 1]
  const level = (t) => sill + h * (1 - t * t)
  for (let k = 1; k < curve.length; k++) {
    const a = curve[k - 1],
      b = curve[k]
    const shell = new T.CylinderGeometry(r * a, r * b, level(a) - level(b), n, 1, true)
    mesh(g, k === curve.length - 1 ? inlay.skirt : inlay.lens, shell, 0, (level(a) + level(b)) / 2, 0)
    if (a) {
      const ring = new T.CylinderGeometry(r * a - 0.04, r * a + 0.04, 0.058, n, 1, true)
      mesh(g, rim, ring, 0, level(a) + 0.021, 0)
    }
    const rise = level(b) - level(a),
      run = r * (b - a)
    for (let i = 0; i < n; i++) {
      const theta = (2 * pi * i) / n
      const panel = box(
        g,
        rim,
        r * (a + b) * 0.5 * Math.sin(theta),
        (level(a) + level(b)) * 0.5 + 0.025,
        r * (a + b) * 0.5 * Math.cos(theta),
        0.064,
        0.061,
        Math.hypot(run, rise) + 0.032,
      )
      panel.rotation.set(-Math.atan2(rise, run), theta, 0, 'YXZ')
    }
  }
  drum(g, zinc, 0, level(0) + 0.035, 0, 0.26, 0.14, 0.103, 12)
  if (lamp) mast(g, level(0))
}
function fountain(g) {
  drum(g, plinth, 0, -0.16, 0, 16.35, 16.35, 1.44, 48)
  drum(g, grey, 0, 0.62, 0, 16.54, 16.54, 0.18, 48)
  drum(g, inlay.pool, 0, 0.728, 0, 15.78, 15.78, 0.067, 48)
  skylight(at(g, 0, 0, 0, 0.27), 12.14, 2.54, 32)
  // Bronze lip and the circular line of small nozzles on the apron.
  drum(g, copper, 0, 0.722, 0, 16.09, 16.06, 0.052, 48)
  for (let i = 0; i < 48; i++) {
    const a = (i * pi) / 24
    drum(g, brass, 15.42 * Math.sin(a), 0.81, 15.42 * Math.cos(a), 0.091, 0.058, 0.135, 6)
  }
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
  drum(g, 0x594532, 0, 5.043, 0, 1.72, 1.65, 0.51, 18)
  for (let i = 0; i < 18; i++) {
    const a = (i * pi) / 9,
      f = at(g, 1.67 * Math.sin(a), 1.67 * Math.cos(a), a)
    for (const s of sides)
      beam(f, 0x897354, -0.38, 5.02 + s * 0.159, 0.38, 5.02 - s * 0.159, 0.019, 0.136, 0.119)
  }
  // Three long-necked birds, each facing outwards above the glass dome.
  for (let i = 0; i < 3; i++) {
    const f = at(g, 0, 0, (2 * pi * i) / 3)
    for (const s of sides) {
      rod(f, brass, 0.056, s * 0.141, 5.25, 0.56, s * 0.19, 5.92, 1.14)
      rod(f, 0x6c5740, 0.079, s * 0.14, 5.48, 0.93, s * 0.58, 6.05, 1.28)
    }
    oval(f, copper, 0, 5.9, 1.14, 0.37, 0.43, 1.09).rotation.x = -0.38
    rod(f, copper, 0.121, 0, 6.16, 1.82, 0, 7.37, 2.42)
    oval(f, copper, 0, 7.39, 2.48, 0.161, 0.16, 0.249)
    rod(f, 0xa8814a, 0.057, 0, 7.43, 2.68, 0, 7.81, 3.39)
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
      for (let j = 0; j < 7; j++)
        rod(
          f,
          j % 2 ? 0x72604b : copper,
          0.086,
          s * 1.25,
          6.36 + j * 0.112,
          1.13,
          s * (2.17 + 0.068 * j),
          6.23 + 0.235 * j,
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
    for (let j = 1; j < 16; j++) {
      // Leave the two planted islands and the four triangular lawns exposed.
      if (j >= 11 && j < 15 && (i === -3 || i === 2)) continue
      if (j >= 15 && (i === -4 || i === 3)) continue
      if (j >= 2 && j < 5 && (i === -3 || i === -2 || i === 1 || i === 2)) continue
      const x = 1.3 + 10 * i,
        z = j * 10
      square(x, z, 10, 10, inlay.tile, 0.072)
      square(x + 0.086, z + 0.086, 9.828, 9.828, inlay.border, 0.099)
      square(x + 0.37, z + 0.37, 9.26, 9.26, (i + j) % 2 ? inlay.tile : inlay.second, 0.123)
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
    skylight(site(g, x, z), 5.44, 1.16, 16, x < -700)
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
    skylight(site(g, x, z), 2.74, 0.94, 12)
  }
  return g
}

// GUM: deep storefronts below the three string courses, paired pilasters,
// central triple arch and a taller crown on the cross-street elevation.
const limestone = 0xd3c9ba,
  cornice = 0xe7e1d6,
  inset = 0xa3998f
function lintels(g, w, main) {
  for (const y of [1.2, 7.73, 13, 18.03, 21.84, 24.46]) {
    if (main && y === 1.2) {
      const span = w / 2 - 5.78
      for (const sign of sides) {
        const x = sign * (5.78 + span / 2)
        box(g, inset, x, 1.05, 0.21, span, 0.29, 0.58)
        box(g, cornice, x, 1.24, 0.37, span, 0.23, 0.85)
        box(g, zinc, x, 1.43, 0.62, span, 0.067, 0.45)
      }
      continue
    }
    box(g, inset, 0, y - 0.15, 0.21, w + 0.29, 0.29, 0.58)
    box(g, cornice, 0, y + 0.04, 0.37, w + 0.54, 0.23, 0.85)
    box(g, limestone, 0, y + 0.22, 0.22, w + 0.39, 0.15, 0.62)
    box(g, zinc, 0, y + 0.31, 0.62, w + gumCapWidthExtra, 0.063, 0.45)
  }
  row(Math.round(w / 0.57), w, (x) => box(g, cornice, x, 17.59, 0.26, 0.21, 0.26, 0.26))
}
function shopGlass(g, x, y, w, h, upper = false) {
  box(g, 0x605c55, x, y, 0.076, w + 0.23, h + 0.27, 0.17)
  const curtain = upper && y < 12
  surface(
    panel(g, curtain ? 0xb4b9b8 : upper ? 0x52636f : 0x293945, x, y, 0.18, w, h),
    curtain ? 'curtains' : upper ? 'dark' : 'display',
  )
  for (const s of sides) {
    box(g, cornice, x + s * (w / 2 + 0.11), y, 0.26, 0.15, h + 0.16, 0.38)
    box(g, upper ? inset : iron, x + s * w * 0.266, y, 0.22, 0.093, h, 0.103)
  }
  const transom = y + h * (upper ? 0.15 : 0.242)
  box(g, upper ? ivory : iron, x, transom, 0.23, w, 0.119, 0.09)
  box(g, cornice, x, y - h / 2 - 0.09, 0.22, w + 0.4, 0.17, 0.38)
  if (!upper) {
    // Bronze transom, corner posts, interior shelving and display lighting.
    surface(panel(g, 0x956e3f, x, transom + 0.64, 0.19, w, 1.15), 'gilt')
    surface(roundel(g, 0xffdda4, x, transom + 0.64, 0.264, 0.36, 12, 0.04), 'sign')
    roundel(g, 0x956e3f, x, transom + 0.64, 0.295, 0.247, 12, 0.032)
    for (const s of sides) {
      box(g, iron, x + s * w * 0.48, y, 0.262, 0.081, h, 0.084)
      box(g, brass, x + s * w * 0.465, y - 0.54, 0.257, 0.053, h - 1.2, 0.084)
    }
    box(g, 0xf9c772, x, transom - 0.14, 0.24, w - 0.15, 0.057, 0.12)
    const colors = [0xbd916b, 0x889d95, 0xad6f61, 0xa6aba1]
    const display = Math.round(x * 1.26) % 5,
      c = colors[Math.floor(Math.abs(x * 0.56)) % 4]
    box(g, 0x786e60, x, y - 1.96, 0.278, w - 0.31, 0.29, 0.11)
    for (const s of sides) {
      const u = x + s * w * 0.138
      if (display === s || !display || display === -2) {
        for (let j = 0; j < 2; j++) {
          const yy = y - 1.72 + 0.67 * j
          box(g, brass, u, yy, 0.28, 0.94, 0.067, 0.062)
          surface(box(g, j ? c : oak, u, yy + 0.216, 0.29, 0.564, 0.36, 0.087), 'flowers')
          for (const sign of sides)
            beam(g, brass, u + sign * 0.132, yy + 0.4, u, yy + 0.517, 0.343, 0.034, 0.045)
        }
        continue
      }
      surface(oval(g, 0xc9ad91, u, y - 0.27, 0.292, 0.13, 0.173, 0.067), 'flowers')
      surface(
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
        ),
        'flowers',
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
function gumDoors(host) {
  for (const i of [-1, 0, 1]) {
    const x = doorCentres[i+1], datum = ground(43,716)
    // Lower each pair of leaves to its measured-in-model sill, rather than
    // adding a staircase in front of the entire elevation. The sidewalk slopes.
    const g = at(host,0,0,0,sillTop(i+1,roadHeight)-datum-.755)
    const us=sillVertices(i+1,2*R/(samples-1)), positions=[], idx=[]
    for(const u of us){
      for(const d of [.40,1.06,1.70]){
        positions.push(x+u,apron(i+1,u,d,roadHeight)-datum,d)
      }
    }
    for(let j=0;j<us.length-1;j++)for(let k=0;k<2;k++){
      const a=3*j+k;idx.push(a,a+1,a+3,a+3,a+1,a+4)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setIndex(idx);geo.computeVertexNormals()
    const patch=mesh(host,plinth,geo,0,0,0)
    patch.name='gum-sill-'+(i+2)
    arch(g, iron, x, 0.68, 0.31, 3.43, 5.69, 0.28)
    surface(arch(g, 0x374049, x, 0.73, 0.47, 3.13, 5.41, 0.15), 'dark')
    for (let j = 0; j < 14; j++) {
      const a = (j * pi) / 14,
        b = ((j + 1) * pi) / 14
      beam(
        g,
        0x50433e,
        x + 1.54 * Math.cos(a),
        4.64 + 1.54 * Math.sin(a),
        x + 1.54 * Math.cos(b),
        4.64 + 1.54 * Math.sin(b),
        0.61,
        0.095,
        0.13,
      )
    }
    for (const s of sides) {
      box(g, 0x985638, x + s * 0.718, 2.64, 0.57, 1.39, 3.77, 0.14)
      surface(box(g, 0x31363b, x + s * 0.718, 2.83, 0.661, 1.09, 2.99, 0.052), 'display')
      for (const j of [1.56, 1.78, 2]) box(g, brass, x + s * 0.718, j, 0.7, 1.11, 0.03, 0.034)
      for (const y of [2.12, 2.66]) box(g, brass, x + s * 0.181, y, 0.79, 0.062, 0.061, 0.28)
      box(g, brass, x + s * 0.181, 2.39, 0.908, 0.073, 0.75, 0.091)
      box(g, 0x985638, x + s * 0.718, 3.83, 0.715, 1.38, 0.224, 0.132)
      box(g, brass, x + s * 0.718, 3.73, 0.788, 1.37, 0.037, 0.019)
      box(g, 0x75412d, x + s * 0.718, 1.58, 0.7, 1.11, 0.414, 0.069)
      box(g, iron, x + s * 1.55, 2.69, 0.49, 0.15, 3.94, 0.3)
      beam(g, iron, x, 4.5, x + s * 1.07, 5.58, 0.581, 0.066, 0.067)
    }
    box(g, iron, x, 4.53, 0.56, 3.02, 0.19, 0.22)
    drum(g, iron, x + 1.771, 2.64, 0.48, 0.122, 0.12, 4.19, 9)
  }
  const g=host
  lettering(g, 'УНИВЕРМАГ', 0, 6.99, 0.49, 11.9, 0.72, 0xe3b373, 0.48)
  for (const s of sides) {
    box(g, ivory, s * 6.52, 3.72, 0.19, 0.72, 5.64, 0.57)
    box(g, cornice, s * 6.52, 6.65, 0.25, 0.95, 0.4, 0.73)
    box(g, iron, s * 7.59, 3.69, 0.215, 0.94, 1.49, 0.23)
    box(g, brass, s * 7.59, 3.69, 0.324, 0.75, 1.32, 0.07)
    for (let i = 0; i < 4; i++) box(g, iron, s * 7.59, 3.42 + i * 0.19, 0.37, 0.57, 0.046, 0.05)
  }

}
const blossom = new T.IcosahedronGeometry(1)
const sculptedJamb = new T.CylinderGeometry(1, 1, 1, 5, 1, true, -pi/2, pi),
  wallRing = new T.RingGeometry(.72, 1, 9)
function gumPier(g, x, aboveDoor) {
  // A blocky pier up to the first cornice, then twinned, slender orders.
  box(g, limestone, x, aboveDoor ? 14.82 : 11.55, 0.166, 1.46, aboveDoor ? 13.81 : 20.41, 0.58)
  if (!aboveDoor) {
    surface(box(g, limestone, x, 4.31, 0.48, 1.74, 5.8, 0.32), 'dressed')
    box(g, iron, x, 1.8, 0.83, 2.62, 0.38, 0.73)
    box(g, inset, x, 1.53, 0.58, 2.54, 0.17, 1.18)
    box(g, 0x46572e, x, 2.03, 0.87, 2.51, 0.22, 0.52)
    row(11, 2.43, (u, i) => {
      surface(
        mesh(
          g,
          [0x912743, 0xbc3a6a, 0xc85285, 0x823246][i % 4],
          blossom,
          x + u,
          2.14 + Math.sin(i * 2.43) * 0.086,
          1.11,
          0.215,
          0.206,
          0.23,
        ),
        'flowers',
      ).rotation.z = Math.sin(i * 1.42) * 0.33
    })
    // Svetlov's and Čachovič's street-level photos show two slender, banded
    // half-shafts in the shadows alongside the flat, lamp-bearing pier.
    for (const side of sides) {
      const u=x+side*.99
      mesh(g,0xa49179,sculptedJamb,u,4.24,.38,.145,4.57,.145)
      for (const y of [2.60,4.06,5.52])
        mesh(g,0x756d61,sculptedJamb,u,y,.38,.152,.115,.152)
      mesh(g,0xb59a5e,wallRing,u,1.42,.48,.13,.16,.13)
    }
    box(g, iron, x, 4.88, 0.756, 0.057, 2.29, 0.092)
    box(g, brass, x, 5.21, 0.85, 0.127, 0.124, 0.49)
    drum(g, 0xf9c772, x, 5.63, 1.06, 0.142, 0.157, 0.76, 8)
    drum(g, copper, x, 6.08, 1.06, 0.213, 0.04, 0.17, 8)
  }
  for (const y of [1.55, 7.25, 8.38, 12.52, 13.66, 17.21, 18.77, 21.42, 22.59, 24.04])
    if (!aboveDoor || y > 8) box(g, marble, x, y, 0.407, 1.97, 0.231, 0.56)
  for (const y of [9.41, 10.56, 11.71]) {
    box(g, inset, x, y, 0.48, 1.7, 0.135, 0.67)
    box(g, limestone, x, y + 0.09, 0.52, 1.84, 0.078, 0.68)
  }
  for (const s of sides) {
    box(g, cornice, x + s * 1.05, 10.39, 0.49, 0.3, 4.13, 0.28)
    drum(g, cornice, x + s * 1.21, 15.41, 0.49, 0.249, 0.174, 3.56, 9)
    box(g, ivory, x + s * 1.04, 20, 0.52, 0.33, 3.83, 0.54)
    box(g, marble, x + s * 1.04, 21.46, 0.56, 0.52, 0.24, 0.68)
  }
  box(g, ivory, x, 23.43, 0.19, 1.4, 2.46, 0.6)
  box(g, cornice, x, 24.72, 0.24, 1.83, 0.26, 0.76)
  pediment(g, x, 17.91, 6.37, 0.97)
  pediment(g, x, 24.71, 1.31, 0.61)
}
// Three large windows on each side of the triple doors. Oculi sit on the
// window axes, with a separate row of triangular pediments over the piers.
function shoppingFacade(g, w, n, main) {
  const span = (w - (main ? 6.1 : 2.9)) / n
  lintels(g, w, main)
  // At the skyline the stone coping steps up between short, flat piers.
  // The stronger shadow beneath the continuous cornice turns the corner.
  box(g,inset,0,24.24,.51,w+.55,.15,.83)
  box(g,cornice,0,24.41,.62,w+.72,.12,1.0)
  row(n+1,span*(n+1), x=>{
    box(g,limestone,x,24.89,.22,1.73,.69,.72)
    box(g,cornice,x,25.25,.22,1.91,.105,.84)
  })
  row(n, span * n, (x) => {
    if (!main || Math.abs(x) > span) shopGlass(g, x, 4.13, span - 3.05, 5.01)
    shopGlass(g, x, 10.58, span - 2.98, 4.05, true)
    shopGlass(g, x, 15.52, span - 3.36, 3.58, true)
    for (const s of sides) {
      const u = x + s * (span / 2 - 2.16)
      box(g, cornice, u, 15.48, 0.45, 0.23, 3.96, 0.43)
      if (main) {
        shopGlass(g, x + s * 2.43, 19.99, 1.19, 2.82, true)
        box(g, ivory, x + s * 1.53, 20, 0.42, 0.33, 3.49, 0.52)
      }
    }
    if (!main) shopGlass(g, x, 20.07, span - 3.1, 2.79, true)
    else {
      roundel(g, inset, x, 20.01, 0.29, 1.37, 20, 0.16)
      roundel(g, cornice, x, 20.01, 0.404, 1.24, 20, 0.13)
      surface(roundel(g, 0x637281, x, 20.01, 0.487, 0.99, 20, 0.06), 'cool')
      // Rounded ceramic silhouettes beside each oculus, not a row of keystones.
      // The minute implements, eyes and folds cannot be recovered from the general photo.
      for(const sign of sides){
        const u=x+sign*1.34, side=sign<0 ? -.09 : .09
        box(g,ivory,u,18.97,.55,.53,.13,.35)
        const figure=face(g,sign<0?0xc5ad97:0xb9aa99,[
          [u-.15,19.02],[u+.17,19.02],[u+.11+side,19.55],
          [u+.17+side,19.93],[u+.13,20.33],[u-.09,20.38],
          [u-.22,20.05],[u-.13+side,19.59]
        ],.535,.21)
        figure.name='gum-ceramic-silhouette'
        mesh(g,0xcbb8a1,blossom,u+.025,20.51,.54,.13,.17,.12)
      }

    }
    // Gilt palmettes on the tall plain attic.
    box(g, inset, x, 22.32, 0.45, 2.02, 0.28, 0.57)
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.435
      beam(g, brass, x, 22.42, x + Math.sin(a), 22.42 + 1.15 * Math.cos(a), 0.53, 0.145, 0.17)
    }
  })
  row(n + 1, span * (n + 1), (x) => gumPier(g, x, main && Math.abs(x) < 1))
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
  shoppingFacade(at(g, 12.44, 33.22), 82.36, 8, true)
  shoppingFacade(at(g, gumLeninSide.u, gumLeninSide.v, pi / 2), gumLeninSide.width, 5, false)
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

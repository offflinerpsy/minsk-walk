import * as T from 'three'
import { ground } from '../geo.js'
import {
  center,
  xy,
  polar,
  ring,
  centroid,
  porticoColumns,
  toRad,
  stageDatum,
} from '../circusGround.js'
const [cx, cz] = center,
  datum = ground(cx, cz)
const stone = 0xe3e0d9,
  cream = 0xf3f0e9,
  shadow = 0x9e968b,
  plinth = 0x837e79,
  pane = 0x334855,
  window = 0x444041,
  gild = 0xcaa963,
  roof = 0x686f77
const colours = new Map(),
  boxGeometry = new T.BoxGeometry()
function material(c) {
  if (!colours.has(c)) colours.set(c, new T.MeshLambertMaterial({ color: c }))
  return colours.get(c)
}
function mesh(p, c, geo, x = 0, y = 0, z = 0, scale = [1, 1, 1]) {
  const m = new T.Mesh(geo, material(c))
  m.position.set(x, y, z)
  m.scale.set(...scale)
  p.add(m)
  return m
}
function box(p, c, x, y, z, w, h, d) {
  return mesh(p, c, boxGeometry, x, y, z, [w, h, d])
}
function cyl(p, c, x, y, z, rt, rb, h, n = 24) {
  return mesh(p, c, new T.CylinderGeometry(rt, rb, h, n), x, y, z)
}
function group(p, x, z, yaw = 0) {
  const g = new T.Group()
  g.position.set(x, 0, z)
  g.rotation.y = yaw
  p.add(g)
  return g
}
function arm(p, c, a, b, r, n = 6) {
  const A = new T.Vector3(...a),
    B = new T.Vector3(...b),
    v = B.clone().sub(A)
  const m = cyl(p, c, ...A.clone().lerp(B, 0.5).toArray(), r, r, v.length(), n)
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  return m
}
function polygon(p, c, points, lo, hi) {
  const s = new T.Shape(points.map(([x, z]) => new T.Vector2(x - cx, cz - z)))
  const m = mesh(p, c, new T.ExtrudeGeometry(s, { depth: hi - lo, bevelEnabled: false }), 0, lo)
  m.rotation.x = -Math.PI / 2
  return m
}
function wedge(p, c, r1, r2, a, b, y0, y1, n = 40) {
  const poly = []
  for (let i = 0; i <= n; i++) poly.push(xy(r2, a + ((b - a) * i) / n))
  for (let i = n; i >= 0; i--) poly.push(xy(r1, a + ((b - a) * i) / n))
  return polygon(p, c, poly, y0, y1)
}
function local(r, d) {
  return [r * Math.sin(toRad(d)), r * Math.cos(toRad(d))]
}
function radial(p, r, d) {
  return group(p, ...local(r, d), toRad(d))
}
function opening(p, w, h, bottom, door) {
  box(p, shadow, 0, bottom + h / 2, 0.02, w + 0.37, h + 0.3, 0.22)
  box(p, door ? 0x4a3531 : pane, 0, bottom + h / 2, 0.15, w, h, 0.18)
  box(p, window, 0, bottom + h / 2, 0.255, 0.068, h, 0.05)
  box(p, window, 0, bottom + h * 0.74, 0.255, w, 0.082, 0.05)
  box(p, cream, 0, bottom + h + 0.13, 0.15, w + 0.45, 0.18, 0.35)
  box(p, plinth, 0, bottom - 0.055, 0.15, w + 0.2, 0.11, 0.36)
  if (door) {
    for (const k of [-1, 1]) {
      box(p, 0x735342, k * w * 0.25, bottom + h * 0.23, 0.27, w * 0.37, h * 0.31, 0.05)
      box(p, gild, k * 0.14, bottom + h * 0.42, 0.31, 0.05, 0.36, 0.08)
    }
  }
}
const glyphs = {
  Б: '111101100110111',
  Е: '111100110100111',
  Л: '011010010010110',
  А: '010101111101101',
  Р: '110101110100100',
  У: '101101011001110',
  С: '111100100100111',
  К: '101101110101101',
  І: '111010010010111',
  Д: '011101101111101',
  З: '110001010001110',
  Я: '011101011101101',
  Ж: '101101111101101',
  Ў: '101010101011110',
  Н: '101101111101101',
  Ы: '101101111111111',
  Ц: '101101101111001',
  И: '101101111111101',
  Т: '111010010010010',
  3: '111001011001111',
  2: '111001111100111',
}
function lettering(p, str, spacing, r, d, y, c = window) {
  const mid = (str.length - 1) / 2
  for (const [i, ch] of [...str].entries()) {
    const bits = glyphs[ch]
    if (!bits) continue
    const gp = radial(p, r, d + ((((i - mid) * spacing) / r) * 180) / Math.PI)
    for (let j = 0; j < 15; j++)
      if (bits[j] === '1')
        box(gp, c, ((j % 3) - 1) * 0.146, y + (2 - Math.floor(j / 3)) * 0.184, 0, 0.16, 0.2, 0.12)
  }
}
function tread(p) {
  const lo = -179.7,
    hi = -99.1,
    seg = 64
  for (let k = 1; k <= 6; k++) {
    const outside = 38.65 - (k - 1) * 0.64,
      inside = k === 6 ? 25.35 : 38.65 - k * 0.64
    const vs = []
    const tri = (a, b, c) => vs.push(...a, ...b, ...c)
    const at = (r, a, top) => {
      const [x, z] = local(r, a),
        base = ground(...xy(38.65, a)),
        abs = top ? base + ((stageDatum - base) * k) / 6 : ground(x + cx, z + cz) - 0.35
      return [x, abs - datum, z]
    }
    for (let i = 0; i < seg; i++) {
      let a = lo + ((hi - lo) * i) / seg,
        b = lo + ((hi - lo) * (i + 1)) / seg
      let A = at(outside, a, true),
        B = at(outside, b, true),
        C = at(inside, b, true),
        D = at(inside, a, true),
        E = at(outside, a, false),
        F = at(outside, b, false)
      tri(A, B, C)
      tri(A, C, D)
      tri(E, F, B)
      tri(E, B, A)
      for (const [edge, flip] of [
        [lo, i === 0],
        [hi, i === seg - 1],
      ])
        if (flip) {
          let U = at(outside, edge, false),
            V = at(inside, edge, false),
            W = at(inside, edge, true),
            Q = at(outside, edge, true)
          tri(U, W, V)
          tri(U, Q, W)
          tri(U, V, W)
          tri(U, W, Q)
        }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vs, 3))
    geo.computeVertexNormals()
    mesh(p, k % 2 ? 0x96928a : 0xafaaa0, geo)
  }
}
export function makeCircus() {
  const g = new T.Group()
  g.name = 'Беларускі дзяржаўны цырк · 1118730334'
  g.position.set(cx, 0, cz)
  const y = stageDatum - datum
  // Full solid barrel is set back inside the open arcade. Only its public front is indented.
  const outline = []
  for (let d = -180; d < 180; d += 2) {
    let rr = d >= -179.7 && d <= -99.1 ? 25.4 : 28.45
    outline.push(xy(rr, d))
  }
  polygon(g, stone, outline, -3, y + 9.6)
  // Rear service wings are measured OSM building parts, not interiors.
  for (const id of [
    1119112395, 1119112394, 374949651, 654161088, 654161089, 654161111, 1120247727, 1121045516,
  ]) {
    const H = {
      1119112395: 6,
      1119112394: 6,
      374949651: 10,
      654161088: 14,
      654161089: 10,
      654161111: 13.7,
      1120247727: 13.7,
      1121045516: 8,
    }[id]
    polygon(g, stone, ring(id), -3, H)
    polygon(g, roof, ring(id), H, H + 0.1)
  }
  for (let d = -97; d < 181; d += 9) {
    let p = radial(g, 28.48, d)
    for (let i = 0; i < 3; i++) opening(p, 1.25, 1.9, y + 0.4 + 3.24 * i, false)
    box(p, cream, -1.85, y + 4.8, -0.06, 0.45, 9.75, 0.32)
  }
  // Shallow regularly seamed metal cap on the mapped circular footprint, topped by open crown.
  const dome = new T.LatheGeometry(
    [
      [0, 19.95],
      [3.3, 19.92],
      [7.5, 19.6],
      [12, 18.95],
      [17, 17.65],
      [21, 15.88],
      [25, 13.65],
      [28.45, 10.35],
    ]
      .reverse()
      .map((q) => new T.Vector2(...q)),
    96,
  )
  mesh(g, 0x84919b, dome)
  cyl(g, shadow, 0, 10.18, 0, 28.6, 28.82, 0.3, 96)
  cyl(g, cream, 0, 9.99, 0, 28.75, 28.9, 0.16, 96)
  const profile = [
    [28.45, 10.38],
    [25, 13.68],
    [21, 15.91],
    [17, 17.68],
    [12, 18.98],
    [7.5, 19.63],
    [3.3, 19.95],
  ]
  for (let j = 0; j < 72; j++) {
    const a = j * 5
    for (let k = 1; k < profile.length; k++) {
      const [rr, yy] = profile[k - 1],
        [r, h] = profile[k],
        [x, z] = local(rr, a),
        [u, v] = local(r, a)
      arm(g, 0x6b7781, [x, yy, z], [u, h, v], 0.042, 4)
    }
  }
  for (const [r, h] of profile.slice(1, -1)) {
    const tor = mesh(g, 0x76838d, new T.TorusGeometry(r, 0.04, 4, 96), 0, h, 0)
    tor.rotation.x = Math.PI / 2
  }
  // Staggered ribs unify the shallow metal roof; its small rounded roof lights
  // are in Rakoon's May 2019 image (not openings into invented interiors).
  for (let k = 1; k < profile.length; k++) {
    const [r0, h0] = profile[k - 1],
      [r1, h1] = profile[k]
    for (let j = 1; j <= 3; j++) {
      const t = j / 4,
        rr = r0 + (r1 - r0) * t,
        hh = h0 + (h1 - h0) * t
      const m = mesh(g, 0x75818a, new T.TorusGeometry(rr, 0.044, 4, 96), 0, hh, 0)
      m.rotation.x = Math.PI / 2
    }
  }
  cyl(g, shadow, 0, 20.45, 0, 3.08, 3.18, 1, 36)
  cyl(g, 0x817866, 0, 20.99, 0, 3.27, 3.4, 0.16, 36)
  for (let j = 0; j < 24; j++) {
    const d = j * 15,
      [a, b] = local(2.47, d),
      [u, v] = local(3.15, d),
      [u2, v2] = local(3.14, d + 8),
      [q, w] = local(2.72, d + 7.5)
    arm(g, 0xa69b86, [a, 20.95, b], [u, 24.22, v], 0.097)
    arm(g, 0xb6ac94, [q, 21.15, w], [u, 23.55, v], 0.07)
    arm(g, 0xb6ac94, [a, 21.25, b], [u2, 23.5, v2], 0.068)
    arm(g, 0xa69b86, [u, 24.22, v], [u2, 24.36, v2], 0.072)
  }
  for (const h of [21.3, 22.05, 22.85]) {
    const m = mesh(g, 0xa99e85, new T.TorusGeometry(2.55 + (h - 21) * 0.23, 0.09, 5, 48), 0, h, 0)
    m.rotation.x = Math.PI / 2
  }
  for (const d of [-175, -155, -135, -115, -96]) {
    const p = radial(g, 27.05, d),
      m = mesh(
        p,
        0x78838b,
        new T.SphereGeometry(1, 14, 8, 0, 2 * Math.PI, 0, Math.PI / 2),
        0,
        11.45,
        0,
        [1.05, 1.13, 1.75],
      )
    m.name = 'Слуховое окно'
    box(p, pane, 0, 11.88, 0.83, 1.08, 0.65, 0.34)
    box(p, cream, 0, 11.85, 1.05, 0.07, 0.65, 0.09)
    cyl(p, 0xb3a995, 0, 12.84, 0, 0.08, 0.08, 0.54, 6)
  }

  tread(g)
  // Recesses of the entrance screen are behind, not painted over, the ten supports.
  for (let j = 0; j < 9; j++) {
    const d = -173 + j * 8.4
    const p = radial(g, 25.48, d)
    opening(p, j % 2 === 0 ? 1.75 : 1.29, 2.88, y + 0.06, j % 2 === 0)
    opening(p, 1.48, 2.24, y + 4.25, false)
    box(p, cream, -1.36, y + 4.25, 0.12, 0.25, 8.6, 0.28)
  }
  for (const [i, [X, Z]] of porticoColumns.entries()) {
    const p = group(g, X - cx, Z - cz)
    p.name = 'Колонна OSM ' + (1147371544 + i)
    cyl(p, plinth, 0, y + 0.13, 0, 0.99, 1.02, 0.26)
    cyl(p, stone, 0, y + 0.32, 0, 0.83, 0.91, 0.13)
    cyl(p, cream, 0, y + 4.36, 0, 0.6, 0.77, 7.96)
    cyl(p, shadow, 0, y + 8.38, 0, 0.67, 0.6, 0.15)
    for (let j = 0; j < 10; j++) {
      const [x, z] = local(0.65, j * 36)
      const b = box(p, stone, x, y + 8.67, z, 0.23, 0.55, 0.29)
      b.rotation.y = toRad(j * 36)
      b.rotation.x = 0.22
    }
    cyl(p, stone, 0, y + 8.93, 0, 0.86, 0.68, 0.27)
    box(p, cream, 0, y + 9.18, 0, 1.89, 0.24, 1.89)
  }
  for (const [r, rr, b, t, c] of [
    [25.2, 34.05, 9.25, 9.52, shadow],
    [25.1, 34.18, 9.52, 10.67, stone],
    [25.1, 34.46, 10.67, 10.91, cream],
    [25.1, 34.65, 10.91, 11.09, shadow],
  ])
    wedge(g, c, r, rr, -179.8, -99.0, y + b, y + t)
  lettering(g, 'БЕЛАРУСКІ ДЗЯРЖАЎНЫ ЦЫРК', 1.52, 34.29, -139.3, y + 10.1, 0xc8c1b4)
  for (const side of [-178, -99.8]) {
    const p = radial(g, 31, side)
    box(p, stone, 0, y + 4.9, 0, 2.2, 9.8, 5.95)
    opening(p, 1.05, 2.7, y + 0.08, true)
  }
  // Detached ticket office replaces only the local generic block for 32к1.
  const ts = ring(155145676),
    [tx, tz] = centroid(155145676)
  const dy = ground(tx, tz) - datum
  polygon(g, stone, ts, -2, dy + 3.9)
  polygon(g, cream, ts, dy + 3.9, dy + 4.22)
  for (let i = 0; i < ts.length; i++) {
    let [a, b] = ts[i],
      [u, v] = ts[(i + 1) % ts.length],
      len = Math.hypot(u - a, v - b)
    if (len < 3) continue
    const mx = (u + a) / 2,
      mz = (v + b) / 2
    const gp = group(
      g,
      mx - cx,
      mz - cz,
      Math.atan2(-(v - b), u - a) + (-(v - b) * (mx - tx) + (u - a) * (mz - tz) < 0 ? Math.PI : 0),
    )
    const n = Math.max(1, Math.round(len / 3.4))
    for (let k = 0; k < n; k++) {
      const X = ((k + 0.5 - n / 2) * len) / n
      box(gp, pane, X, dy + 1.75, 0.12, len / n - 0.42, 2.7, 0.18)
      box(gp, cream, X + (len / n) * 0.5, dy + 1.8, 0.15, 0.32, 3.5, 0.46)
      box(gp, window, X, dy + 2.28, 0.25, len / n - 0.3, 0.096, 0.05)
    }
  }
  // Faceted, low clipped roof, three separate raised vents and the metal fascia.
  const verts = [],
    ridge = ts.map(([x, z]) => [tx + (x - tx) * 0.51, tz + (z - tz) * 0.3])
  for (let i = 0; i < ts.length; i++) {
    const j = (i + 1) % ts.length,
      A = [ts[i][0] - cx, dy + 4.22, ts[i][1] - cz],
      B = [ts[j][0] - cx, dy + 4.22, ts[j][1] - cz],
      C = [ridge[j][0] - cx, dy + 5.65, ridge[j][1] - cz],
      D = [ridge[i][0] - cx, dy + 5.65, ridge[i][1] - cz]
    verts.push(...A, ...C, ...B, ...A, ...D, ...C, ...A, ...B, ...C, ...A, ...C, ...D)
    for (let k = 0; k < 8; k++) {
      const t = k / 8,
        M = A.map((v, l) => v + (B[l] - v) * t),
        N = D.map((v, l) => v + (C[l] - v) * t)
      arm(g, 0x858b84, M, N, 0.025, 4)
    }
  }
  const rg = new T.BufferGeometry()
  rg.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  rg.computeVertexNormals()
  mesh(g, 0xb7bdb5, rg)
  polygon(g, 0xb3bab1, ridge, dy + 5.6, dy + 5.66)
  const theta = Math.atan2(ts[1][0] - ts[0][0], ts[1][1] - ts[0][1]),
    tg = group(g, tx - cx, tz - cz, theta)
  for (const z of [-4, 0, 4]) {
    box(tg, 0x878e88, 0, dy + 5.87, z, 1.1, 0.47, 1.6)
    box(tg, cream, 0, dy + 6.12, z, 1.33, 0.14, 1.87)
  }
  // Only the photographed public corner carries this bilingual sign (Herbert wie, 2019).
  const signs = [
      ['КАСЫ ЦЫРКА', 'TICKETS', 0],
      ['БІЛЕТНЫЯ', 'CIRCUS', 3],
    ],
    latin = {
      T: '111010010010010',
      I: '111010010010111',
      C: '111100100100111',
      K: '101101110101101',
      E: '111100110100111',
      S: '111100111001111',
      R: '110101110101101',
      U: '101101101101111',
    }
  for (const [top, low, i] of signs) {
    const [ax, az] = ts[i],
      [bx, bz] = ts[(i + 1) % ts.length],
      dx = bx - ax,
      dz = bz - az,
      len = Math.hypot(dx, dz),
      mx = (ax + bx) / 2,
      mz = (az + bz) / 2
    let nx = -dz / len,
      nz = dx / len
    if (nx * (mx - tx) + nz * (mz - tz) < 0) {
      nx = -nx
      nz = -nz
    }
    const sg = group(g, mx - cx + nx * 0.12, mz - cz + nz * 0.12, Math.atan2(nx, nz))
    for (const [word, unit, bottom, ink] of [
      [top, Math.min(0.13, len / (top.length * 5)), 4.23, 0x8b7761],
      [low, 0.067, 3.57, 0x454741],
    ]) {
      for (const [k, ch] of [...word].entries()) {
        const bits = glyphs[ch] ?? latin[ch]
        if (!bits) continue
        for (let h = 0; h < bits.length; h++)
          if (bits[h] === '1') {
            box(
              sg,
              ink,
              ((k - (word.length - 1) / 2) * 4 + ((h % 3) - 1)) * unit,
              dy + bottom + (4.5 - Math.floor(h / 3)) * unit,
              0,
              unit * 0.9,
              unit * 0.9,
              unit * 0.55,
            )
          }
      }
    }
  }
  return g
}
export const circus = {
  id: 'circus',
  make: makeCircus,
  skip: [155145676],
  view: [628, 241, 52, 710.51, 326.26, 11, 659, 277, 9.8],
}

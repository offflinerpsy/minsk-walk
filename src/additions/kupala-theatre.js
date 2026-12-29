import * as T from 'three'
import {
  kupalaOrigin,
  kupalaBasis,
  kupalaParts,
  kupalaSteps,
} from '../kupalaGround.js'

const ivory = 0xf8eed8,
  alabaster = 0xfaf3df,
  stone = 0xcbbf9f,
  cream = 0xe4cd91,
  wing = 0xd4b987,
  plinth = 0x6c6864,
  ledge = 0x858176,
  slate = 0x565b5c,
  seam = 0x717775,
  black = 0x252425,
  dark = 0x52443b,
  wood = 0x664631,
  woodlight = 0x89654b,
  iron = 0x353332,
  bronze = 0xae814f,
  glass = 0x536777,
  warm = 0x8d724f
const cube = new T.BoxGeometry(),
  ring = new T.TorusGeometry(1, 0.11, 5, 21),
  sphere = new T.SphereGeometry(1, 8, 5),
  cylinder = new T.CylinderGeometry(1, 1, 1, 8),
  wheel = new T.CircleGeometry(1, 30),
  materials = new Map()
const palette = (c) => {
  if (!materials.has(c))
    materials.set(c, new T.MeshLambertMaterial({ color: c }))
  return materials.get(c)
}
function at(parent, name, x = 0, y = 0, z = 0, angle = 0) {
  const g = new T.Group()
  g.name = name
  g.position.set(x, y, z)
  g.rotation.y = angle
  parent.add(g)
  return g
}
function obj(g, c, geo, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new T.Mesh(geo, palette(c))
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  g.add(m)
  return m
}
const box = (g, c, x, y, z, w, h, d) => obj(g, c, cube, x, y, z, w, h, d)
function stroke(g, c, x, y, u, v, z, w, d) {
  const m = box(
    g,
    c,
    (x + u) / 2,
    (y + v) / 2,
    z,
    Math.hypot(u - x, v - y),
    w,
    d,
  )
  m.rotation.z = Math.atan2(v - y, u - x)
  return m
}
function poly(g, c, vertices, z = 0.001, depth = 0.015) {
  const geo = new T.ExtrudeGeometry(
    new T.Shape(vertices.map((p) => new T.Vector2(...p))),
    { depth, bevelEnabled: false, curveSegments: 8 },
  )
  return obj(g, c, geo, 0, 0, z)
}
function strip(g, c, p, y, depth) {
  const outline = new T.Shape(p.map(([x, z]) => new T.Vector2(x, -z)))
  const q = obj(
    g,
    c,
    new T.ExtrudeGeometry(outline, { depth, bevelEnabled: false }),
    0,
    y,
    0,
  )
  q.rotateX(-Math.PI / 2)
  return q
}
function roof(g, label, p, h, rise, c = slate) {
  const cx = p.reduce((a, v) => a + v[0], 0) / p.length,
    cz = p.reduce((a, v) => a + v[1], 0) / p.length
  const a = p.map(([x, z]) => [cx + (x - cx) * 1.012, cz + (z - cz) * 1.012])
  const b = p.map(([x, z]) => [cx + (x - cx) * 0.55, cz + (z - cz) * 0.72])
  const top = [],
    j = (x, z) => x * 0.019 - z * 0.004
  for (let i = 0; i < a.length; i++) {
    const k = (i + 1) % a.length,
      [x, z] = a[i],
      [v, w] = a[k],
      [X, Z] = b[i],
      [V, W] = b[k]
    top.push(
      x,
      h + j(x, z),
      z,
      X,
      h + rise + j(X, Z),
      Z,
      v,
      h + j(v, w),
      w,
      X,
      h + rise + j(X, Z),
      Z,
      V,
      h + rise + j(V, W),
      W,
      v,
      h + j(v, w),
      w,
    )
  }
  const geo = new T.BufferGeometry().setAttribute(
    'position',
    new T.Float32BufferAttribute(top, 3),
  )
  geo.computeVertexNormals()
  const sec = at(g, label)
  const mesh = obj(sec, c, geo, 0, 0, 0)
  // Ring orientation is map convention; duplicated opposite-wound faces ensure valid roof normals.
  const a0 = geo.attributes.position.array
  if (geo.attributes.normal.getY(0) < 0) {
    for (let i = 0; i < a0.length; i += 9)
      for (let k = 0; k < 3; k++) {
        const v = a0[i + 3 + k]
        a0[i + 3 + k] = a0[i + 6 + k]
        a0[i + 6 + k] = v
      }
    geo.computeVertexNormals()
  }
  strip(sec, c, b, h + rise - 0.06, 0.07)
  return mesh
}
const arch = (w, h, r, steps = 14) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = (Math.PI * i) / steps
    return [(-Math.cos(t) * w) / 2, h - r + Math.sin(t) * r]
  })
function profile(g, c, coords, z, w, d) {
  for (let i = 1; i < coords.length; i++)
    stroke(g, c, ...coords[i - 1], ...coords[i], z, w, d)
}
function trim(g, w, h, r, z, wide = 0.11, steps = 14) {
  const archline = arch(w, h, r, steps)
  profile(g, alabaster, [[-w / 2, 0], ...archline, [w / 2, 0]], z, wide, 0.13)
  const extra = wide * 0.62
  profile(
    g,
    stone,
    [
      [-w / 2 - extra, 0],
      ...arch(w + 2 * extra, h + extra, r + extra * 0.25, steps),
      [w / 2 + extra, 0],
    ],
    z - 0.012,
    0.047,
    0.145,
  )
}
function recess(
  g,
  {
    width = 1.3,
    height = 2.2,
    cap = 0.22,
    depth = 0.36,
    window = true,
    sill = true,
    blind = false,
    keystone = false,
    night = false,
    simple = false,
  },
) {
  if (blind) {
    poly(
      g,
      wing,
      [[-width / 2, 0], [width / 2, 0], ...arch(width, height, cap).reverse()],
      -0.005,
    )
    trim(g, width, height, cap, 0.022, 0.115, simple ? 5 : 14)
    return
  }
  const w = width,
    h = height,
    r = cap,
    d = depth,
    line = arch(w, h, r, simple ? 4 : 14),
    fill = [[-w / 2, 0], [w / 2, 0], ...line.slice().reverse()]
  poly(g, window ? (night ? warm : glass) : wood, fill, -d, 0.02)
  for (let i = 0; i < line.length - 1; i++) {
    const [x, y] = line[i],
      [u, v] = line[i + 1]
    stroke(g, stone, x, y, u, v, -d * 0.5, 0.11, d)
  }
  for (const x of [-w / 2, w / 2])
    box(g, stone, x, (h - r) * 0.5, -d * 0.5, 0.05, h - r, d)
  trim(g, w, h, r, 0.024, window ? 0.11 : 0.153, simple ? 4 : 14)
  if (sill) {
    box(g, stone, 0, 0.022, 0.05, w + 0.31, 0.13, 0.38)
    box(g, alabaster, 0, 0.089, 0.105, w + 0.43, 0.042, 0.38)
  }
  for (const x of [-w * 0.46, w * 0.46])
    box(g, wood, x, (h - r) / 2, -d + 0.031, 0.065, h - r, 0.08)
  if (!simple)
    profile(
      g,
      wood,
      arch(w * 0.92, h - 0.06, r * 0.96),
      -d + 0.043,
      0.045,
      0.039,
    )
  if (keystone) {
    poly(
      g,
      ivory,
      [
        [-0.16, h + 0.06],
        [0.16, h + 0.06],
        [0.238, h + 0.35],
        [-0.238, h + 0.35],
      ],
      0.072,
      0.15,
    )
    box(g, alabaster, 0, h + 0.38, 0.11, 0.49, 0.07, 0.22)
  }
  if (window) {
    box(g, wood, 0, (h - r) * 0.5, -d + 0.029, 0.068, h - r, 0.048)
    for (const y of [h * 0.47, h - r - 0.18])
      box(g, wood, 0, y, -d + 0.024, w, 0.065, 0.078)
  } else {
    const v = h * 0.75
    box(g, woodlight, 0, v, -d + 0.045, w, 0.118, 0.065)
    poly(
      g,
      glass,
      [
        [-w * 0.464, v],
        [w * 0.464, v],
        ...arch(w * 0.928, h - 0.085, r * 0.86).reverse(),
      ],
      -d + 0.031,
      0.023,
    )
    for (const x of [-0.275, 0, 0.275])
      box(g, wood, x * w, v + 0.23, -d + 0.065, 0.055, 0.44, 0.044)
    box(g, dark, 0, v * 0.5, -d + 0.062, 0.031, v, 0.035)
    for (const n of [-1, 1]) {
      const x = n * w * 0.226
      for (const y of [0.28, 0.96]) {
        const width = w * 0.34,
          hh = y > 0.9 ? 0.5 : 0.41
        box(g, dark, x, y, -d + 0.039, width, hh, 0.016)
        box(g, woodlight, x, y, -d + 0.06, width - 0.079, hh - 0.081, 0.038)
      }
      obj(g, woodlight, ring, x, 1.78, -d + 0.051, 0.254, 0.254, 0.16)
      stroke(g, bronze, n * 0.11, 1.0, n * 0.28, 1.12, -d + 0.111, 0.045, 0.061)
    }
  }
}
function wallrow(g, a, b, y, h, bays, color, depth = 0.58) {
  const insert = (x, v, width, height) => {
    if (width > 0.005 && height > 0.005)
      box(g, color, x, v, -depth * 0.5, width, height, depth)
  }
  let left = a
  for (const pane of [...bays].sort((p, q) => p.x - q.x)) {
    const w = pane.width,
      hole = pane.height,
      r = pane.cap ?? 0.17,
      f = pane.y ?? y + 0.63,
      lo = pane.x - w / 2,
      hi = pane.x + w / 2
    insert((left + lo) / 2, y + h / 2, lo - left, h)
    insert(pane.x, (y + f) / 2, w, f - y)
    insert(pane.x, (f + hole + y + h) / 2, w, y + h - f - hole)
    const arc = arch(w, hole, r, pane.simple ? 4 : 12)
    for (let i = 1; i < arc.length; i++) {
      const [x, v] = arc[i - 1],
        [u, q] = arc[i]
      poly(
        g,
        color,
        [
          [x + pane.x, v + f],
          [u + pane.x, q + f],
          [u + pane.x, f + hole],
          [x + pane.x, f + hole],
        ],
        -depth,
        depth - 0.002,
      )
    }
    recess(
      at(
        g,
        pane.window === false ? '01-main-door' : 'window-reveal',
        pane.x,
        f,
      ),
      { cap: r, ...pane },
    )
    left = hi
  }
  insert((left + b) / 2, y + h / 2, b - left, h)
}
function band(g, w, h, z = 0, teeth = false) {
  for (const [y, d, k, c] of [
    [-0.236, 0.27, 0.21, stone],
    [-0.079, 0.375, 0.13, ivory],
    [0.037, 0.43, 0.102, alabaster],
    [0.114, 0.48, 0.052, slate],
  ])
    box(g, c, 0, h + y, z + 0.01, w + d, k, d + 0.15)
  if (teeth)
    for (let x = -w / 2 + 0.16; x < w / 2; x += 0.385)
      box(g, ivory, x, h - 0.31, z + 0.14, 0.127, 0.14, 0.24)
}
function quoins(g, x, to, w = 0.61) {
  for (let h = 0.83, i = 0; h < to; h += 0.49, i++)
    box(g, ivory, x, h, 0.075, w * (i % 2 ? 0.94 : 1.16), 0.318, 0.253)
}
function baluster(g, x, y, z, w) {
  for (const [yy, d, k] of [
    [0, 0.26, 0.13],
    [0.72, 0.33, 0.119],
  ])
    box(g, ivory, x, y + yy, z, w + 0.07, k, d)
  for (let i = 0; i <= Math.ceil(w / 0.29); i++) {
    const v = x - w / 2 + (i * w) / Math.ceil(w / 0.29)
    obj(g, ivory, cylinder, v, y + 0.195, z, 0.08, 0.22, 0.08)
    obj(g, ivory, sphere, v, y + 0.34, z, 0.1, 0.15, 0.1)
    obj(g, alabaster, cylinder, v, y + 0.52, z, 0.063, 0.25, 0.063)
  }
}
function pillar(g, x, y, z, h, w = 0.44) {
  box(g, stone, x, y + 0.12, z, w + 0.24, 0.23, 0.32)
  box(g, ivory, x, y + 0.29, z, w + 0.133, 0.12, 0.31)
  box(g, ivory, x, y + h / 2 + 0.08, z, w, h - 0.51, 0.268)
  for (const dx of [-0.12, -0.06, 0, 0.06, 0.12])
    box(
      g,
      alabaster,
      x + dx,
      y + h / 2 + 0.08,
      z + 0.134,
      0.026,
      h - 0.64,
      0.028,
    )
  box(g, ivory, x, y + h - 0.19, z, w + 0.19, 0.26, 0.35)
  box(g, alabaster, x, y + h - 0.028, z, w + 0.28, 0.087, 0.41)
  for (const sign of [-1, 1])
    obj(
      g,
      alabaster,
      ring,
      x + sign * 0.158,
      y + h - 0.138,
      z + 0.175,
      0.068,
      0.068,
      0.11,
    )
  for (let k = -2; k <= 2; k++)
    obj(
      g,
      alabaster,
      sphere,
      x + k * 0.052,
      y + h - 0.25,
      z + 0.181,
      0.038,
      0.07,
      0.022,
    )
}
function rose(g, x, y, z, r, trueOpening = false) {
  obj(g, trueOpening ? dark : stone, wheel, x, y, z, r, r, 1)
  obj(g, ivory, ring, x, y, z + 0.035, r + 0.031, r + 0.031, 0.61)
  if (!trueOpening) {
    obj(g, alabaster, sphere, x, y + 0.06, z + 0.064, r * 0.35, r * 0.44, 0.12)
    box(g, ivory, x, y - r * 0.36, z + 0.081, r * 0.52, r * 0.18, 0.121)
  }
  if (trueOpening) {
    for (const s of [-1, 1]) {
      obj(
        g,
        ivory,
        ring,
        x + s * r * 1.36,
        y - r * 0.48,
        z + 0.056,
        0.118,
        0.119,
        0.16,
      )
      stroke(
        g,
        ivory,
        x + s * r * 1.55,
        y - r * 0.62,
        x + s * r * 0.62,
        y - r * 0.29,
        z + 0.03,
        0.085,
        0.126,
      )
    }
  }
}
function lamp(g, x, y) {
  stroke(g, iron, x, y, x, y + 0.48, 0.15, 0.057, 0.17)
  const stem = box(g, iron, x, y + 0.26, 0.375, 0.071, 0.084, 0.49)
  obj(g, iron, cylinder, x, y + 0.75, 0.54, 0.135, 0.346, 0.135)
  obj(g, warm, cylinder, x, y + 0.735, 0.556, 0.115, 0.27, 0.115)
  obj(g, iron, new T.ConeGeometry(0.18, 0.105, 8), x, y + 0.97, 0.54)
  return stem
}
const stub = [-7.09, 6.115]
function mainFacade(parent) {
  const g = at(parent, '01-parade-front', 0, 0, 0.022)
  const doors = [
    {
      x: 0,
      y: 0.285,
      width: 2.27,
      height: 3.26,
      cap: 0.44,
      depth: 0.398,
      window: false,
      sill: false,
      keystone: true,
    },
    ...[-3.66, 3.66].map((x) => ({
      x,
      y: 0.57,
      width: 1.36,
      height: 2.72,
      cap: 0.225,
      depth: 0.29,
      keystone: true,
    })),
  ]
  wallrow(g, ...stub, -0.51, 5.89, doors, cream)
  // The plinth has a real gap at the door, not a protruding strip across the opening.
  for (const s of [-1, 1]) {
    box(g, plinth, s * 3.89, 0.226, 0.055, 5.46, 0.565, 0.238)
    box(g, ledge, s * 3.89, 0.515, 0.08, 5.46, 0.066, 0.272)
    quoins(g, s * 5.88, 4.83, 0.7)
    quoins(g, s * 1.84, 4.83, 0.55)
    lamp(g, s * 1.56, 2.22)
    box(g, iron, s * 1.54, 1.84, 0.12, 0.47, 0.53, 0.073)
  }
  // The OSM entrance node is near the centre of the pair of real door leaves.
  const row = g.children.find((ch) => ch.name === '01-main-door')
  if (row) row.userData.kind = 'two closed wooden leaves'
  const canopy = at(g, 'wrought canopy', 0, 4.045, 0.692)
  box(canopy, iron, 0, 0.065, 0.095, 2.9, 0.105, 1.71)
  for (let k = -5; k <= 5; k++)
    box(canopy, black, k * 0.245, 0.006, 0.1, 0.028, 0.025, 1.69)
  for (let k = -2; k <= 3; k++)
    box(canopy, iron, 0, -0.011, k * 0.24, 2.9, 0.034, 0.028)
  for (const s of [-1, 1]) {
    const k = at(g, 'canopy scroll', s * 1.365, 4.03, 0.036, Math.PI / 2)
    stroke(k, iron, -0.02, -0.73, -1.44, 0, 0, 0.037, 0.09)
    for (let i = 0; i < 5; i++)
      obj(
        k,
        iron,
        ring,
        -0.16 - i * 0.23,
        -0.48 + i * 0.104,
        0,
        0.125,
        0.125,
        0.06,
      )
  }
  band(g, 13.44, 5.0)
  baluster(g, 0, 5.17, 0.262, 12.28)
  const upper = at(g, '02-three upper bays', 0, 0, -0.207)
  const b = [-3.66, 0, 3.66].map((x) => ({
    x,
    y: 5.42,
    width: 1.63,
    height: 2.29,
    cap: 0.1,
    depth: 0.31,
  }))
  wallrow(upper, -6.6, 6.6, 5.1, 5.78, b, cream)
  for (const x of [-5.58, -1.86, 1.86, 5.58])
    pillar(upper, x, 5.31, 0.203, 4.75, 0.49)
  for (const x of [-3.66, 0, 3.66]) {
    box(upper, ivory, x, 8.01, 0.105, 2.2, 0.194, 0.38)
    box(upper, stone, x, 8.156, 0.095, 2.31, 0.104, 0.43)
    rose(upper, x, 8.87, 0.07, 0.34, true)
  }
  band(upper, 13.44, 10.72, 0, true)
  baluster(upper, 0, 10.91, 0.045, 12.45)
  const crest = at(upper, 'lyre above upper balustrade', 0, 10.87, 0.17)
  const top = arch(2.28, 1.78, 0.42)
  poly(crest, cream, [[-1.14, 0], [1.14, 0], ...top.slice().reverse()], 0, 0.31)
  profile(crest, ivory, top, 0.36, 0.153, 0.14)
  for (const s of [-1, 1]) {
    stroke(
      crest,
      alabaster,
      s * 0.06,
      0.24,
      s * 0.49,
      0.83,
      0.343,
      0.087,
      0.067,
    )
    obj(crest, alabaster, ring, s * 0.31, 0.79, 0.368, 0.148, 0.152, 0.079)
  }
  for (let dx = -0.26; dx <= 0.261; dx += 0.103)
    box(crest, alabaster, dx, 0.58, 0.357, 0.021, 0.53, 0.038)
  box(crest, ivory, 0, 0.89, 0.372, 0.83, 0.051, 0.071)
  for (const x of [-5.93, 5.93]) {
    box(upper, ivory, x, 11.28, 0.05, 0.65, 0.71, 0.62)
    obj(upper, iron, sphere, x, 11.81, 0.062, 0.16, 0.177, 0.16)
  }
  return g
}
function exteriorSection(parent, id, h, rise) {
  const p = kupalaParts[id].ring
  let area = 0
  for (let i = 0; i < p.length; i++) {
    const [x, z] = p[i],
      [u, v] = p[(i + 1) % p.length]
    area += x * v - u * z
  }
  const g = at(parent, 'OSM ' + id)
  for (let i = 0; i < p.length; i++) {
    let a = p[i],
      b = p[(i + 1) % p.length]
    if (area > 0) [a, b] = [b, a]
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      L = Math.hypot(dx, dz),
      x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2
    if (id === '401636926' && z > -0.7) continue // The detailed wall above owns the only main entrance.
    if (id === '401636922' && z > -29 && Math.abs(dx) > 21) continue // This line is shared with the southern part.
    const side = at(g, 'perimeter-' + i, x, 0, z, -Math.atan2(dz, dx))
    const H = h,
      base = id === '401636925' ? 12.85 : -0.7
    if (id === '401636925') {
      wallrow(side, -L / 2, L / 2, base, H - base, [], wing)
      band(side, L, H)
      continue
    }
    const back = id === '401636922',
      metro = back ? 3.755 : 3.7
    const southern = id === '401636933',
      pointTowardFront = z > -6 && L > 6.8 && southern,
      floors = id === '401636926' ? 1 : back ? 4 : 3
    const columns = Math.max(
      0,
      Math.floor((L - 1.05) / (pointTowardFront ? 2.4 : 2.78)),
    )
    box(side, plinth, 0, 0.08, 0.075, L, 0.43, 0.242)
    for (let f = 0; f < floors; f++) {
      const y = f ? f * metro : -0.49,
        cap0 = f + 1 === floors ? H : (f + 1) * metro,
        bays = []
      if (L > 2.35 && !(pointTowardFront && f === 1)) {
        for (let j = 0; j < Math.max(1, columns); j++) {
          const xx =
            ((j - (Math.max(1, columns) - 1) / 2) * (L - 0.82)) /
            Math.max(1, columns)
          bays.push({
            x: xx,
            y: f ? (pointTowardFront && f === 2 ? 9.52 : y + 0.7) : 0.53,
            width:
              (pointTowardFront ? 1.15 : 1.14) - (f === floors - 1 ? 0.16 : 0),
            height: f === floors - 1 ? 1.55 : 2.08,
            cap: !f || pointTowardFront ? 0.23 : 0.07,
            depth: 0.25,
            simple: true,
            blind: pointTowardFront && f === floors - 1,
            night: (i + j + f) % 11 === 2,
          })
        }
      }
      wallrow(side, -L / 2, L / 2, y, cap0 - y, bays, back ? wing : cream)
      // Three pedimented openings only on the short east return visible beyond the
      // roundel in Bladyniec's September 2016 photograph. Not repeated on other rows.
      if (id === '401636933' && i === 3 && f === 1) {
        for (const [j, bay] of bays.entries()) {
          const hood = at(side, 'east-return-pediment-' + (j+1), bay.x,
            bay.y + bay.height + 0.19, 0.074)
          poly(hood, stone, [[-0.84,0],[0.84,0],[0,0.49]], -0.046,0.185)
          poly(hood, cream, [[-0.66,0.07],[0.66,0.07],[0,0.431]],0.14,0.038)
          for (const sign of [-1,1])
            stroke(hood, alabaster,sign*0.87,0.035,0,0.55,0.165,0.107,0.17)
          box(hood, ivory, 0,0.014,0.17,1.74,0.084,0.21)
        }
      }
      if (f !== floors - 1 && !(pointTowardFront && f === 1))
        for (const [dy, w, c] of [
          [-0.12, 0.17, stone],
          [0.02, 0.105, ivory],
        ])
          box(side, c, 0, cap0 + dy, 0.084, L, w, 0.225)
    }
    band(side, L, H, 0, !back)
    for (const ends of [-1, 1]) {
      box(
        side,
        ivory,
        ends * (L * 0.5 - 0.16),
        (H - 0.13) / 2,
        0.047,
        0.291,
        H - 0.09,
        0.125,
      )
      if (!back) quoins(side, ends * (L * 0.5 - 0.2), Math.min(4.7, H), 0.31)
    }
    if (pointTowardFront) {
      const [y0, W] = [6.93, 0.58]
      rose(side, 0, y0, 0.068, W)
      band(side, L, 9.28)
      baluster(side, 0, 4.41, 0.141, L - 0.39)
    }
  }
  if (id === '401636925') {
    flyRoof(g, p, h + 0.09, rise)
    // The narrow raised ridge is visible from both southeast (Bladyniec)
    // and northwest (Homoatrox). No invented rear windows or signage.
    const cx=p.reduce((sum,a)=>sum+a[0],0)/p.length,
      cz=p.reduce((sum,a)=>sum+a[1],0)/p.length
    const monitor=p.map(([x,z])=>[cx+(x-cx)*0.43,cz+(z-cz)*0.83])
    const lantern=at(g,'upper stage roof monitor')
    strip(lantern,wing,monitor,h+rise-0.49,1.42)
    flyRoof(lantern,monitor,h+rise+0.93,0.71)
  }
  else roof(g, 'hipped ' + id, p, h + 0.09, rise)
}
function flyRoof(g, p, h, rise) {
  const [a, b, c, d] = p
  const f = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2],
    r = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]
  const line = (A, B, C, color) => {
    const geo = new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute([...A, ...B, ...C], 3),
    )
    geo.computeVertexNormals()
    obj(g, color, geo, 0, 0, 0)
  }
  const v = ([x, z], y = h) => [x, y, z]
  const A = v(a),
    B = v(b),
    C = v(c),
    D = v(d),
    F = v(f, h + rise),
    R = v(r, h + rise)
  line(A, F, B, slate)
  line(B, F, R, slate)
  line(F, D, C, slate)
  line(R, F, C, slate)
  line(A, D, F, wing)
  line(B, R, C, wing)
  const wr = Math.hypot(r[0] - f[0], r[1] - f[1])
  const ridge = box(
    g,
    seam,
    (r[0] + f[0]) / 2,
    h + rise - 0.04,
    (r[1] + f[1]) / 2,
    0.095,
    0.098,
    wr + 0.22,
  )
  ridge.rotation.y = Math.atan2(r[0] - f[0], r[1] - f[1])
}
export function makeKupalaTheatre() {
  const g = at(
    new T.Group(),
    'kupala-theatre',
    kupalaOrigin[0],
    0,
    kupalaOrigin[1],
    -Math.asin(kupalaBasis[1]),
  )
  g.removeFromParent()
  // The shared shell decks are only at roof/floor elevations, not a front plane over the entrance.
  exteriorSection(g, '401636922', 14.88, 1.22)
  exteriorSection(g, '401636933', 11.94, 1.19)
  // OSM gives 5 levels, not a height. Use the adjoining four-storey model's
  // 14.88 / 4 metre storey module; roof profiles are visual estimates.
  exteriorSection(g, '401636925', (14.88 / 4) * 5, 1.70)
  const gate = at(g, 'entrance risalit and lower returns')
  exteriorSection(gate, '401636926', 10.62, 0.34)
  mainFacade(gate)
  const fronton = at(g, 'front gable above southern block', -0.49, 12.19, -4.21)
  poly(
    fronton,
    cream,
    [
      [-5.56, 0],
      [5.56, 0],
      [0, 2.74],
    ],
    -0.01,
    0.44,
  )
  for (const s of [-1, 1])
    for (const y of [0, 0.105, 0.236])
      stroke(
        fronton,
        y === 0.105 ? stone : ivory,
        s * 5.66,
        y,
        0,
        2.2 + y,
        0.447,
        0.115,
        0.34,
      )
  band(fronton, 11.29, -0.045, 0.39)
  profile(
    fronton,
    ivory,
    arch(2.19, 1.14, 0.78).map(([x, y]) => [x, y - 0.031]),
    0.463,
    0.099,
    0.1,
  )
  for (const x of [-0.46, 0.46])
    box(fronton, ivory, x, 0.41, 0.461, 0.096, 0.64, 0.117)
  for (const p of kupalaSteps) {
    const z = (p.from + p.to) / 2,
      w = p.width,
      d = p.to - p.from
    const m = box(g, plinth, 0, (p.rise - 0.45) / 2, z, w, 0.45 + p.rise, d)
    m.name = 'tread-support'
    const plate = box(g, ledge, 0, p.rise - 0.018, z, w, 0.036, d)
    plate.name = 'tread-top'
  }
  return g
}
export const kupalaTheatre = {
  id: 'kupala-theatre',
  skip: [25327619],
  make: makeKupalaTheatre,
  view: [419.7, 753.2, 29.6, 376.05366, 718.79766, 8.5, 366.1, 749.6, 8.1],
}

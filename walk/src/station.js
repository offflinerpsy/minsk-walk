import {
  casing,
  reveal,
  shopfront,
  vestibule,
  detail,
  modillions,
  festoon,
  battlements,
  relief,
  balustrade,
  spire,
  windowRecess,
} from './gateDetails.js'
import * as T from 'three'

// Metres. Local +Z faces the square in both models. See docs/station.md.
const sides = [-1, 1]
const pi = Math.PI
const limestone = 0xeadbc3,
  plaster = 0xf2e7d4,
  trim = 0xfff3d9,
  sand = 0xc6af8d,
  sepia = 0x92836d,
  slate = 0x706b66,
  iron = 0x302d2e,
  bronze = 0x494638,
  chalk = 0xecebe4,
  zinc = 0xa3b3bc,
  steel = 0x7b8993,
  graphite = 0x2a333c

// Store short flat panels directly. A cornice or mullion need not create a temporary
// Three.js object of its own. Every generated mesh is indexed and has one colour.
function model(x, z, angle) {
  const batches = new Map(), hands = []
  function frame(ox = 0, oy = 0, oz = 0, yaw = 0, hand = null) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    function child(dx, dy, dz, turn = 0) {
      return frame(ox + c * dx + s * dz, oy + dy, oz - s * dx + c * dz, yaw + turn, hand)
    }
    // Both tones belong to one indexed mesh per hand. Build it at the
    // origin so the same bar routine can sweep the rails around local +Z.
    function clockHand(name, turn) {
      const buffer = { name, turn, ox, oy, oz, yaw, p: [], i: [], rgb: [] }
      hands.push(buffer)
      return frame(0, 0, 0, 0, buffer)
    }
    function face(color, ...points) {
      if (hand) {
        const tone = new T.Color(color)
        for (let j = 0; j < points.length; j++) hand.rgb.push(tone.r, tone.g, tone.b)
      } else if (!batches.has(color)) batches.set(color, { p: [], i: [] })
      const { p, i } = hand ?? batches.get(color),
        k = p.length / 3
      for (const [x, y, z] of points) p.push(ox + c * x + s * z, oy + y, oz - s * x + c * z)
      for (let j = 2; j < points.length; j++) i.push(k, k + j - 1, k + j)
    }
    function front(color, x, y, z, w, h) {
      const l = x - w / 2,
        r = x + w / 2,
        b = y - h / 2,
        t = y + h / 2
      face(color, [l, b, z], [r, b, z], [r, t, z], [l, t, z])
    }
    // A solid beam or the face of a thin appliqué (depth zero).
    function bar(color, x0, y0, x1, y1, z, h, d = 0) {
      const n = (h * 0.5) / Math.hypot(x1 - x0, y1 - y0)
      const u = (y0 - y1) * n,
        v = (x1 - x0) * n,
        a = z + d / 2,
        b = z - d / 2
      const p = [
        [x0 - u, y0 - v, a],
        [x1 - u, y1 - v, a],
        [x1 + u, y1 + v, a],
        [x0 + u, y0 + v, a],
      ]
      face(color, ...p)
      if (!d) return
      const q = p.map(([x, y]) => [x, y, b])
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        face(color, p[i], q[i], q[j], p[j])
      }
      face(color, ...q.reverse())
    }
    function box(color, x, y, z, w, h, d) {
      bar(color, x - w / 2, y, x + w / 2, y, z, h, d)
    }
    function disk(color, x, y, z, r, h = r, n = 16) {
      face(
        color,
        ...Array.from({ length: n }, (_, i) => [
          x + r * Math.cos((2 * pi * i) / n),
          y + h * Math.sin((2 * pi * i) / n),
          z,
        ]),
      )
    }
    function cylinder(color, x, y, z, r, h, r2 = r, n = 10) {
      const rings = [-1, 1].map((t) =>
        Array.from({ length: n }, (_, j) => {
          const a = ((j + 0.5) * 2 * pi) / n,
            radius = t < 0 ? r : r2
          return [x + radius * Math.sin(a), y + (t * h) / 2, z + radius * Math.cos(a)]
        }),
      )
      const [b, t] = rings
      for (let i = 0; i < n; i++) face(color, b[i], b[(i + 1) % n], t[(i + 1) % n], t[i])
      face(color, ...b.reverse())
      face(color, ...t)
    }
    return { child, face, front, bar, box, disk, cylinder, clockHand }
  }
  function finish() {
    const group = new T.Group()
    group.position.set(x, 0, z)
    group.rotation.y = angle
    for (const [color, { p, i }] of batches) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
      geo.setIndex(i)
      geo.computeVertexNormals()
      group.add(new T.Mesh(geo, new T.MeshLambertMaterial({ color })))
    }
    if (hands.length) {
      const metal = new T.MeshLambertMaterial({ vertexColors: true })
      for (const { name, turn, ox, oy, oz, yaw, p, i, rgb } of hands) {
        const geo = new T.BufferGeometry()
        geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
        geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
        geo.setIndex(i)
        geo.computeVertexNormals()
        const mesh = new T.Mesh(geo, metal)
        mesh.name = 'Gate clock ' + name
        mesh.userData.gateHand = name
        mesh.position.set(ox, oy, oz)
        mesh.rotation.set(0, yaw, -turn * 2 * pi, 'YXZ')
        mesh.castShadow = mesh.receiveShadow = true
        group.add(mesh)
      }
    }
    return group
  }
  return { ...frame(), finish }
}

// Strokes are drawn in a 4 × 6 design grid. The main vestibule uses Belarusian.
export const glyph = {
  П: ['0600', '0040', '4046'],
  О: ['1001', '0105', '0516', '1636', '3645', '4541', '4130', '3010'],
  Д: ['0605', '0545', '4546', '0510', '1030', '3045'],
  И: ['0006', '0640', '4046'],
  Р: ['0600', '0030', '3041', '4142', '4233', '3303'],
  Б: ['4000', '0006', '0636', '3645', '4544', '4433', '3303'],
  Е: ['4000', '0006', '0646', '0333'],
  Т: ['0040', '2026'],
  Ч: ['0003', '0343', '4046'],
  Ы: ['0006', '0323', '2326', '2606', '4046'],
  Г: ['0600', '0040'],
  У: ['0023', '4023', '2306'],
  Н: ['0006', '0343', '4046'],
  А: ['0620', '2046', '1434'],
  В: ['0600', '0030', '3041', '4142', '4233', '3303', '3344', '4445', '4536', '3606'],
  К: ['0006', '4003', '0346'],
  З: ['0010', '1030', '3041', '4142', '4233', '3313', '3344', '4445', '4536', '3606'],
  Л: ['0615', '1510', '1040', '4046'],
  М: ['0600', '0023', '2340', '4046'],
  І: ['2000', '2040', '2026', '0626', '2646'],
  С: ['4000', '0006', '0646'],
}
function sign(g, text, x, y, z, height, colour) {
  const unit = height / 6
  for (let i = 0; i < text.length; i++) {
    const l = x + (i - (text.length - 1) / 2) * 6.4 * unit - 2 * unit
    for (const [a, b, c, d] of glyph[text[i]] || []) {
      g.bar(
        colour,
        l + a * unit,
        y + (3 - b) * unit,
        l + c * unit,
        y + (3 - d) * unit,
        z,
        unit * 1.04,
        unit * 0.55,
      )
    }
  }
}

// Flat and polygonal curtain walls. Tint changes across the arch suggest the
// square and the sky reflected in bronze-coated glass without image textures.
const panes = [0x786252, 0x79594a, 0x90756a, 0xae9590, 0xb3b7c8, 0xc6d3d9, 0xa9b5c5, 0x868899]
const blue = [0x465263, 0x566778, 0x617987, 0x71909f, 0x80a1b4, 0x8ab1c8]
function glazing(g, w, b, t, n, rows, tones = blue, phase = 0) {
  const dx = w / n,
    dy = (t - b) / rows
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * dx
    for (let j = 0; j < rows; j++) {
      const k = Math.floor(((j + 0.5) * tones.length) / rows + Math.sin(i * 1.7 + phase) * 0.56)
      g.front(
        tones[Math.min(tones.length - 1, Math.max(0, k))],
        x,
        b + (j + 0.5) * dy,
        0,
        dx + 0.004,
        dy + 0.004,
      )
    }
  }
  const metal = tones === panes ? 0x3c3230 : graphite
  for (let i = 0; i <= n; i++) g.box(metal, -w / 2 + i * dx, (b + t) / 2, 0.056, 0.105, t - b, 0.15)
  for (let j = 0; j <= rows; j++) g.front(metal, 0, b + j * dy, 0.044, w, 0.088)
}

import { stationHall } from './stationHall.js'

function entrance(g) {
  // The glazed centre line bows 5.75 m beyond its chord. The vestibule and
  // steps are centred on that arc, not on the asymmetrical roof footprint.
  const arc = (x) => 19.34 + 5.76 * (1 - (x / 15) ** 2)
  for (let i = -6; i < 6; i++) {
    const x = i * 2.5,
      z = arc(x),
      dz = arc(x + 2.5) - z
    const p = g.child(x + 1.25, 0, z + dz / 2, -Math.atan2(dz, 2.5))
    glazing(p, Math.hypot(2.5, dz), 0.75, 18.7, 1, 7, panes, i)
    // A fractured skyline on the curved glass and the bright V of the atrium.
    const w = Math.hypot(2.5, dz)
    const edge = (x) => Math.max(6.1, 17.29 - 1.14 * Math.abs(x))
    const top = (x) => 7.87 + 1.61 * Math.sin(x * 0.53)
    p.face(
      i < 0 ? 0xbdb7b2 : 0xd0c3b0,
      [-w / 2, 5.94, 0.014],
      [w / 2, 5.94, 0.014],
      [w / 2, edge(x + 2.5), 0.014],
      [-w / 2, edge(x), 0.014],
    )
    p.face(
      i % 3 === 0 ? 0x745949 : 0x867368,
      [-w / 2, 3.39, 0.023],
      [w / 2, 3.39, 0.023],
      [w / 2, top(x + 2.5), 0.023],
      [-w / 2, top(x), 0.023],
    )
    if (i === -1 || i === 0) {
      p.front(0x8d9295, 0, 13.46, 0.033, 2.43, 1.45)
      p.front(0xdcd4bd, 0, 11.27, 0.033, 2.43, 1.41)
      p.front(0x8e9190, 0, 9.15, 0.033, 2.43, 1.76)
    }
    for (let k = -1; k <= 1; k++) {
      p.front(0xb99672, k * w * 0.28, 5.44, 0.035, 0.26, 0.52)
      p.front(0xc3aba2, k * w * 0.28, 4.37, 0.035, 0.26, 0.52)
    }
    p.front(i % 2 ? 0xc3ad96 : 0xc4b3a7, -w * 0.42, 10.17, 0.038, w * 0.022, 13.4)
    p.front(0x45382d, 0, 16.89, 0.047, w, 0.11)
    p.front(0x725b47, 0, 3.63, 0.048, w, 0.092)
  }
  g.box(slate, 0, -0.56, 25.2, 39, 1.16, 9)
  for (let i = 0; i < 6; i++)
    g.box(
      i % 2 ? slate : 0x897d75,
      0,
      0.085 + 0.15 * i,
      25.2 - 0.2 * i,
      39 - i * 0.51,
      0.17,
      9 - i * 0.4,
    )
  g.box(0x60413d, 0, 2.84, 25.24, 15.3, 3.88, 3.46)
  g.front(0x271f1e, 0, 2.45, 27, 13.7, 3.09)
  for (let i = -4; i <= 4; i++) {
    const x = i * 1.46
    g.box(0xa62834, x, 2.43, 27.035, 1.435, 2.92, 0.125)
    g.front(i % 3 === 0 ? 0x433a34 : 0x746459, x, 2.46, 27.12, 1.271, 2.57)
    g.front(0x9d2534, x, 2.08, 27.13, 1.28, 0.09)
    for (const d of [-1, 1]) {
      g.front(0x9d2534, x + d * 0.623, 2.46, 27.132, 0.08, 2.62)
      g.front(chalk, x + d * 0.37, 2.73, 27.145, 0.352, 0.15)
    }
    g.front(0xa1282d, x, 1.19, 27.135, 1.29, 0.37)
    g.box(0xe6c992, x + 0.51, 2.19, 27.178, 0.054, 0.48, 0.055)
    g.box(0x683a38, x, 3.87, 27.24, 1.5, 0.07, 0.26)
    g.front(0xe2c691, x, 3.51, 27.14, 1.27, 0.07)
  }
  g.box(0x603e39, 0, 4.43, 26.18, 15.65, 1.11, 2.43)
  g.box(0x352529, 0, 5.01, 26.25, 15.79, 0.09, 2.49)
  for (let i = -7; i <= 7; i++) g.front(0x422c2e, i * 1.046, 4.43, 27.406, 0.018, 1.09)
  g.front(0x332926, 0, 4.66, 27.407, 9.4, 0.526)
  sign(g, 'ЧЫГУНАЧНЫ ВАКЗАЛ', 0, 4.66, 27.46, 0.412, 0xfff4df)
  // English lettering on the lower fascia, traced separately from the Belarusian alphabet.
  const roman = {
    C: glyph.С,
    E: glyph.Е,
    N: ['0600', '0046', '4640'],
    T: glyph.Т,
    R: [...glyph.Р, '1246'],
    A: glyph.А,
    L: ['0006', '0646'],
    S: ['4010', '1001', '0102', '0213', '1333', '3344', '4445', '4536', '3606'],
    I: glyph.І,
    O: glyph.О,
  }
  Array.from('CENTRAL STATION').forEach((letter, i) => {
    const x = (i - 7) * 0.363 - 0.082
    for (const [a, b, c, d] of roman[letter] || [])
      g.bar(0xf9c772, x + a * 0.041, 4.28 - b * 0.041, x + c * 0.041, 4.28 - d * 0.041, 27.45, 0.039)
  })
  for (const s of sides) {
    const p = g.child(s * 24, 0, 19.32)
    glazing(p, 18, -0.6, 18.62, 7, 7, panes, s)
    for (let j = 0; j < 14; j++) {
      p.front(0xbdac95, j * 1.284 - 8.35, 9.85, 0.031, 1.18, 0.94)
      p.front(0xbcc3c9, j * 1.284 - 8.35, 6.31, 0.031, 0.52, 0.71)
      p.front(0x6c5740, j * 1.284 - 8.27, 14.38, 0.033, 0.05, 5.61)
    }
    g.box(0x524744, s * 14.75, 1.2, 23.2, 0.94, 2.42, 1.69)
    g.front(0x9bafb2, s * 14.75, 1.78, 24.06, 0.76, 0.95)
    // Two exterior staircases run up the facade into the raised galleries.
    for (let i = 0; i < 39; i++) {
      g.box(0x958b83, s * (15.94 + i / 3), 0.91 + i * 0.188, 21.1, 0.345, 0.2, 3.36)
    }
    for (const z of [19.54, 22.8]) {
      g.bar(chalk, s * 15.68, 1.56, s * 28.78, 9, z, 2.75, 0.31)
      g.bar(0xb68c4b, s * 15.65, 3.07, s * 28.77, 10.55, z, 0.21, 0.34)
      g.bar(0x413837, s * 15.65, 3.31, s * 28.77, 10.79, z, 0.1, 0.11)
    }
    g.bar(0x8f8279, s * 15.65, 0.47, s * 28.74, 7.95, 21.11, 1.03, 3.16)
    for (let i = 0; i < 12; i++) {
      const x = 15.98 + i * 1.1,
        y = 2.92 + i * 0.624
      g.bar(0xbbae98, s * x, y, s * x, y + 0.64, 22.86, 0.055, 0.052)
      g.front(0xac9676, s * x, y + 0.68, 22.89, 0.08, 0.087)
    }
    g.bar(0xd3ba8e, s * 15.65, 3.74, s * 28.77, 11.22, 22.86, 0.079, 0.094)
    g.box(0x71513d, s * 16.04, 1.44, 22.99, 0.16, 2.88, 0.18)
    g.box(chalk, s * 11.71, 1.99, 22.8, 8.38, 1.89, 0.31)
    g.box(0xc19e64, s * 11.71, 3.02, 22.8, 8.38, 0.15, 0.33)
  }
}

function stationRoof(g) {
  // Swept canopy with a single metal fascia, radial soffit joints and a
  // triangular skylight in the centre.
  const curve = (x) => 31.3 - 7 * (x / 48) ** 2
  const xlist = [
    -48, -43, -38, -33, -28, -23, -18, -13, -9, -6.4, 6.4, 9, 13, 18, 23, 28, 33, 38, 43, 48,
  ]
  for (let i = 1; i < xlist.length; i++) {
    const l = xlist[i - 1],
      r = xlist[i],
      z = curve(l),
      zr = curve(r),
      l0 = l * 0.65,
      r0 = r * 0.65
    const a = [l0, 22.9, 4.45],
      b = [r0, 22.9, 4.45],
      c = [r, 22.9, zr],
      d = [l, 22.9, z]
    const base = (p) => [p[0], 18, p[2]]
    g.face(0x817e78, d, c, b, a)
    g.face(0xc2b3a1, base(a), base(b), base(c), base(d))
    if (l !== -6.4) g.face(i % 3 === 0 ? 0xc7cfd6 : 0xcbd4db, base(d), base(c), c, d)
    const e = g.child((l + r) / 2, 0, (z + zr) / 2, -Math.atan2(zr - z, r - l))
    for (const y of [18, 22.91]) e.box(steel, 0, y, 0, Math.hypot(r - l, zr - z) + 0.02, 0.13, 0.21)
    if (l !== -6.4) e.front(zinc, 0, 20.4, 0.018, Math.hypot(r - l, zr - z), 0.034)
    if (i === 1) g.face(chalk, a, base(a), base(d), d)
    if (i === xlist.length - 1) g.face(chalk, c, base(c), base(b), b)
    const p = g.child((l + l0) / 2, 0, (z + 4.45) / 2, Math.atan2(l - l0, z - 4.45))
    p.box(0x8d8173, 0, 17.95, 0, 0.082, 0.115, Math.hypot(l - l0, z - 4.45))
    p.cylinder(0xf5ecc3, 1, 17.91, (z - 4.45) * 0.39, 0.17, 0.09, 0.17, 6)
  }
  for (const s of sides) {
    const side = [
      [s * 6.4, 18, 31.18],
      [0, 25, 31.18],
      [0, 25, 5.8],
      [s * 6.4, 18, 5.8],
    ]
    g.face(0x8baab8, ...(s > 0 ? side.reverse() : side))
    const panel = [
      [s * 6.4, 18, 31.175],
      [s * 6.4, 22.9, 31.175],
      [s * 1.92, 22.9, 31.175],
    ]
    g.face(0xcbd4db, ...(s > 0 ? panel : panel.reverse()))
    for (let i = 0; i < 4; i++) g.box(chalk, s * i * 1.6, 25 - i * 1.75, 18.5, 0.1, 0.16, 25.45)
    for (let j = 0; j < 9; j++) g.bar(chalk, 0, 25, s * 6.4, 18, 31.21 - 3 * j, 0.18, 0.14)
  }
  g.face(0x7e898d, [-6.4, 18, 31.17], [6.4, 18, 31.17], [0, 25, 31.17])
  for (let i = -2; i <= 2; i++) {
    const h = 7 - (7 * Math.abs(i)) / 3
    g.front(graphite, i * 2.12, 18 + h / 2, 31.26, 0.096, h)
  }
  for (let j = 1; j < 4; j++) g.front(graphite, 0, 18 + j * 1.75, 31.26, 12.8 - j * 3.2, 0.11)
  for (const s of sides) {
    g.bar(graphite, 0, 25.06, s * 6.43, 18.03, 31.32, 0.22, 0.22)
    g.bar(steel, 0, 24.85, s * 3.2, 18, 31.32, 0.14, 0.14)
    g.bar(steel, 0, 22.4, s * 3.25, 20.14, 31.32, 0.13, 0.14)
  }
  // Barrel vault above the main concourse.
  const at = (i, x) => [x, 18 + 5.08 * Math.sin((i * pi) / 12), -0.54 + 5.08 * Math.cos((i * pi) / 12)]
  for (let i = 0; i < 12; i++) {
    const a = at(i, -59),
      b = at(i + 1, -59),
      c = at(i + 1, 81.6),
      d = at(i, 81.6)
    g.face(i > 3 && i < 9 ? 0xa4c2d0 : zinc, a, d, c, b)
    g.face(steel, [-59, 18, -0.54], a, b)
    g.face(0x6a92a2, [81.6, 18, -0.54], d, c)
    g.box(0xc8d6da, 11.3, a[1], a[2], 140.6, 0.105, 0.105)
    for (let x = 81.6; x >= -59; x -= 6)
      g.child(x, 0, 0, -pi / 2).bar(0xc1d2da, a[2], a[1], b[2], b[1], 0, 0.105, 0.14)
  }
  // Square lantern with glazed triangular faces.
  for (let j = 0; j < 4; j++) {
    const p = g.child(0.1, 0, -0.46, (j * pi) / 2)
    p.face(j % 2 ? 0x86abba : 0xabccda, [-7.1, 18, 7.1], [7.1, 18, 7.1], [0, 32, 0])
    p.child(0, 0, 0, pi * 0.75).bar(chalk, 0, 32, 10.04, 18, 0, 0.19, 0.18)
    for (let k = 1; k < 7; k++)
      p.box(0xd8e3e8, 0, 18 + 2 * k, 7.1 * (1 - k / 7), 14.2 * (1 - k / 7), 0.065, 0.1)
  }
}

function gallery(g, s) {
  const end = s > 0 ? 75.7 : 70.2,
    w = end - 28.55,
    x = (s * (end + 28.55)) / 2
  g.box(0x766c64, x, 4.9, 15.9, w, 15.8, 6.6)
  glazing(g.child(x, 0, 19.25), w, -2.3, 13.2, 19, 6, panes, s)
  glazing(g.child(x, 0, 21.78), w, 9.52, 13.16, 21, 2, panes, s)
  g.box(chalk, x, 8.2, 21.15, w, 3.67, 3.38)
  g.box(0xb49050, x, 10.2, 21.28, w, 0.24, 3.27)
  g.box(0x4e413b, x, 10.44, 21.25, w, 0.13, 3.4)
  g.box(0xb29678, x, 6.34, 21.22, w, 0.17, 3.47)
  for (let i = 0; i < 20; i++)
    g.front(0xd2ccbf, s * (28.8 + ((w - 0.5) * i) / 20), 8.26, 22.85, 0.043, 3.52)
  for (let i = 0; i < 4; i++) g.cylinder(chalk, s * (36 + i * 10), 2, 20.45, 0.38, 9, 0.38, 10)
  const corner = g.child(s * end, 0, 18.5)
  corner.cylinder(0x596877, 0, 5.25, 0, 4.93, 15.6, 4.93, 20)
  for (let j = 0; j < 10; j++) {
    const a = (pi * (j - 3.5)) / 12
    const p = corner.child(s * 5 * Math.sin(a), 0, 5 * Math.cos(a), s * a)
    glazing(p, 1.34, -2.2, 13.1, 1, 6, blue, j)
  }
  const edge = s > 0 ? 81.6 : 75.9
  const outer = g.child(s * edge, 0, 0.2, (s * pi) / 2)
  outer.box(0xddd9cf, 0, 5.17, -1.84, 27.4, 15.7, 3.68)
  glazing(outer.child(1.16, 0, 0.08), 12.45, 3.6, 11.5, 6, 4, panes)
  outer.front(0x44332e, -9.56, 1.07, 0.02, 2.42, 4.4)
  outer.box(steel, 0, 0.08, 0.01, 27.4, 0.3, 0.06)
  for (let i = -12; i <= 12; i += 2) outer.front(0xcac6bd, i, 6.71, 0.015, 0.047, 12.16)
  g.box(0xcbd1d6, (s * (edge + 32.55)) / 2, 15.54, 14.4, edge - 32.55, 5.08, 19.9)
  g.box(0xb3bfca, (s * (edge + 32.55)) / 2, 17.91, 14.38, edge - 32.55, 0.4, 20.26)
  g.box(steel, (s * (edge + 32.55)) / 2, 13, 14.43, edge - 32.55, 0.13, 20.1)
  g.box(0x898885, (s * (edge + 34)) / 2, 18.09, 14.05, edge - 34, 0.11, 19.2)
  for (let i = 0; i < 12; i++) g.box(zinc, s * (35 + i * 3.5), 18.16, 14.05, 0.055, 0.08, 19.12)
  for (let i = 0; i < 19; i++) g.front(zinc, s * (33 + i * 2.3), 15.48, 24.361, 0.043, 4.58)
}

function overpass(g) {
  // Elevated concourse with enclosed stairs on each side. Platform axes and
  // stair widths follow the individually mapped station parts.
  const c = g.child(4.6, 0, -51.6)
  c.box(0xd5d0c7, 0, 14, 0, 33.62, 16, 76.35)
  c.box(0xc5bfb0, 0, 17.95, -3, 37.2, 1.7, 84.25)
  c.box(sand, 0, 17.11, -3, 37.36, 0.19, 84.43)
  c.box(0x818688, 0, 21.5, -3, 37.34, 1.1, 84.35)
  c.box(0x9ba7ab, 0, 22.11, -3, 36.94, 0.14, 84.22)
  const far = c.child(0, 0, -38.25, pi)
  glazing(far, 31, 9, 16.76, 15, 4)
  glazing(c.child(0, 0, -45.18, pi), 36.6, 18.69, 21.08, 17, 1)
  for (let i = -6; i <= 6; i++) c.box(zinc, 2.77 * i, 22.22, -3, 0.067, 0.12, 84)
  for (const s of sides) {
    const wall = c.child(s * 16.87, 0, 0, (s * pi) / 2)
    glazing(wall.child(0, 0, 1.77), 84.27, 18.8, 21.08, 36, 1)
    glazing(wall, 74, 8.04, 15.95, 35, 4)
    for (const z of [-34.55, -55.75, -72.1]) {
      const length = s > 0 ? 66.8 : 36.6
      const p = g.child(4.6 + s * 16.8, 0, z, s > 0 ? 0 : pi)
      for (const x of [1.1, 14]) p.cylinder(0xc8bca9, x, 1.1, 0, 0.71, 9.95, 0.71)
      p.box(0xb9aca0, 13.4, 6.15, 0, 26.8, 1.12, 3.27)
      p.box(0xf6b748, 13.4, 13.81, 0, 26.8, 0.46, 3.36)
      p.box(zinc, 13.4, 14.1, 0, 26.82, 0.14, 3.46)
      for (const t of sides)
        glazing(p.child(13.4, 0, t * 1.52, t > 0 ? 0 : pi), 26.8, 6.69, 13.57, 12, 3)
      const to = Math.min(45, length),
        far = to - 26.8
      for (const [h, w, col] of [
        [6.18, 0.85, 0xb4a896],
        [10.2, 7.35, 0x51616e],
        [13.95, 0.36, 0xdac8ab],
      ]) {
        p.bar(col, 26.64, h, to, h - 7.88, 0, w, 3.25)
      }
      for (let j = 1; j <= 8; j++)
        p.box(0xb4bdc1, 26.8 + (j * far) / 8, 10.14 - j * 0.985, 0, 0.083, 6.28, 3.36)
      if (s > 0) {
        p.box(0xbda679, (length + to) / 2, 5.25, 0, length - to, 0.32, 4.87)
        for (let x = to; x < length; x += 8) p.box(steel, x, 0.68, 0, 0.26, 9.08, 0.26)
      }
    }
  }
}

function station() {
  const g = model(-403, 1808, pi - 0.303)
  // Keep the existing outer faces but leave the central light well open to the trusses.
  for (const [paint, x, y, z, w, h, d] of [
    [0xbfb9ae, 2.9, 5.12, 0.06, 157.2, 16.02, 26.69],
    [0x888688, 2.9, 15.53, -0.17, 157.4, 5.08, 26.63],
    [0x746962, 0, 15.51, 10.86, 65.67, 5.06, 12.76],
  ]) {
    for (const s of sides) {
      const outer = w / 2 + s * x
      g.box(paint, (s * (outer + 19)) / 2, y, z, outer - 19, h, d)
    }
    for (const s of sides) {
      // The inside edge of the canopy overlaps the hall at roof level.
      if (paint === 0x746962 && s < 0) continue
      g.box(paint, 0, y, z + s * (d / 2 - 0.09), 38, h, 0.18)
    }
    if (y > 14) g.box(paint, 0, y + h / 2 - 0.065, z, 38, 0.13, d)
  }
  g.box(0x746962, 0, 5.43, 15.36, 65.6, 16.18, 4.06)
  g.box(0xd1ccbe, -5.48, 15.57, -19.23, 174.4, 4.87, 11.85)
  g.box(0x858585, -5.48, 18.12, -19.16, 174.58, 0.29, 12.17)
  for (const s of sides) {
    gallery(g, s)
    const c = s > 0 ? 52.25 : -44.45
    glazing(g.child(c, 0, -13.46, pi), 58.55, 1.14, 12.81, 26, 5)
    for (let x = 0; x < 5; x++) g.box(0xb8b1a5, c + (x - 2) * 12, 5.26, -22.12, 0.97, 15.92, 0.93)
    for (let i = 0; i < 4; i++) g.box(0xa4adaf, c + (i - 1.5) * 13, 18.31, -9.36, 10.41, 0.27, 5.93)
  }
  g.box(0xc3c1ba, -86.17, 15.46, 21.6, 20.25, 5.1, 5.42)
  for (const s of sides) {
    const base = s > 0 ? 81.6 : -75.9
    for (let k = 0; k < 5; k++)
      g.front(0xa5afb1, s * (48 + 3.02 * k), 14.1 + k * 0.72, 24.371, 13, 0.044)
    g.child(base, 0, 16.45, (s * pi) / 2).front(steel, 0, 15.51, 0.05, 15.83, 0.126)
  }
  for (const x of [-93, -83]) g.box(steel, x, 4.57, 21.6, 0.55, 17, 0.55)
  for (const s of sides) {
    const letters = g.child(s > 0 ? 72.5 : -68, 0, 13.7, s * pi * 0.22)
    for (let i = -2; i <= 2; i++) {
      letters.box(steel, i * 4.12, 20.6, 0.01, 0.1, 5.1, 0.125)
      letters.child(i * 4.12, 0, 0, pi / 2).bar(steel, 0, 23, 3.71, 18.1, 0, 0.088, 0.11)
    }
    for (let y of [20.6, 22.77]) letters.box(steel, 0, y, 0.085, 17, 0.081, 0.1)
    sign(letters, 'ЧЫГУНАЧНЫ', 0, 23.16, 0.28, 1.64, 0xc0994c)
    sign(letters, 'ВАКЗАЛ', 0, 20.86, 0.28, 1.64, 0xc0994c)
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 12,
        b = a + pi / 12
      letters.bar(
        steel,
        6.12 * Math.cos(a),
        20.61 + 4.52 * Math.sin(a),
        6.12 * Math.cos(b),
        20.61 + 4.52 * Math.sin(b),
        0.03,
        0.09,
        0.12,
      )
    }
  }
  sign(g.child(45, 0, -25.26, pi), 'МІНСК', 0, 15.7, 0.04, 1.42, 0xf5b638)
  entrance(g)
  stationRoof(g)
  overpass(g)
  return g.finish().add(stationHall(model(0, 0, 0), sign))
}

// Gates of Minsk. The lower houses, recessed upper floors and roof ornaments
// have their own outlines, so the towers keep their silhouette from Kirova.
import { medallion } from './gateMedallion.js'
import { gateClock } from './gateClock.js'
import { gateFigure, gateArms, attic } from './gateRelief.js'

function cornice(g, w, d, y, large = false) {
  g.box(large ? sand : sepia, 0, y - 0.24, 0, w + 0.31, 0.12, d + 0.31)
  g.box(trim, 0, y - 0.055, 0, w + 0.46, 0.28, d + 0.46)
  g.box(sepia, 0, y + 0.12, 0, w + 0.6, 0.09, d + 0.6)
  if (large) {
    g.box(limestone, 0, y + 0.22, 0, w + 1.18, 0.14, d + 1.18)
    g.box(slate, 0, y + 0.32, 0, w + 1.28, 0.07, d + 1.28)
    if (y > 24) {
      for (let i = 0; i < 4; i++)
        modillions(g.child(0, y, 0, (i * pi) / 2).child(0, 0, (i % 2 ? w : d) / 2), i % 2 ? d : w)
      return
    }
    for (const s of sides) {
      for (let i = 0; i <= 21; i++)
        g.box(sand, w * (i / 21 - 0.5), y - 0.44, s * (d / 2 + 0.22), 0.31, 0.38, 0.44)
      for (let i = 0; i <= 23; i++)
        g.box(sand, s * (w / 2 + 0.22), y - 0.44, d * (i / 23 - 0.5), 0.44, 0.38, 0.31)
    }
  }
}
function arch(g, c, x, y, z, r, h = r, n = 12) {
  g.face(
    c,
    ...Array.from({ length: n + 1 }, (_, j) => [
      x + r * Math.cos((pi * j) / n),
      y + h * Math.sin((pi * j) / n),
      z,
    ]),
  )
}
function windowBay(g, x, y, w, h, round = false, plain = false) {
  const r = round ? Math.min(0.48 * w, h * 0.31) : 0
  const tone = [0x434147, 0x504944, 0x48525a, 0x544d48, 0x363e45][
    Math.abs(Math.round(x * 3 + y * 7)) % 5
  ]
  if (!plain) g.front(sand, x, y + (h - r) / 2, 0.025, w + 0.32, h - r + 0.26)
  g.front(iron, x, y + (h - r) / 2, 0.047, w, h - r)
  g.front(tone, x, y + (h - r) / 2, 0.072, w - 0.19, h - r - 0.16)
  if (w > 1.12 && h > 1.98) reveal(g, x, y, w, h - r)
  if (round) {
    const top = y + h - r
    if (!plain) arch(g, sand, x, top, 0.027, w / 2 + 0.16, r + 0.18)
    arch(g, iron, x, top, 0.06, w / 2, r)
    arch(g, tone, x, top, 0.072, w / 2 - 0.105, r - 0.091)
    g.front(iron, x, top, 0.084, w, 0.096)
  }
  if (w > 1.17) g.front(iron, x, y + h * 0.5, 0.086, 0.093, h - 0.09)
  g.front(iron, x, y + (h - r) * 0.68, 0.087, w, 0.068)
  if (!plain) {
    g.box(trim, x, y - 0.077, 0.118, w + 0.42, 0.15, 0.32)
    g.front(sepia, x, y - 0.214, 0.039, w + 0.39, 0.105)
  }
}
function railing(g, x, y, w, d = 0.7) {
  g.box(limestone, x, y - 0.13, d / 2, w + 0.27, 0.25, d + 0.05)
  g.box(iron, x, y + 0.05, d, w, 0.095, 0.075)
  g.box(iron, x, y + 0.93, d, w, 0.094, 0.085)
  for (const s of sides) g.box(iron, x + (s * w) / 2, y + 0.93, d / 2, 0.073, 0.085, d)
  const n = Math.ceil(w / 0.25)
  for (let j = 0; j <= n; j++) g.front(iron, x + w * (j / n - 0.5), y + 0.49, d + 0.02, 0.068, 0.93)
}
function balcony(g, x, y, w = 2.6) {
  railing(g, x, y, w, 1.04)
  for (const s of sides) g.box(sepia, x + s * w * 0.32, y - 0.44, 0.38, 0.33, 0.41, 0.63)
}
function rosette(g, x, y, r, z = 0.07) {
  const n = r < 0.7 ? 10 : 14
  g.disk(sand, x, y, z, r, r, n)
  g.disk(sepia, x, y, z + 0.022, r * 0.77, r * 0.77, n)
  g.disk(limestone, x, y, z + 0.04, r * 0.63, r * 0.63, n)
  g.disk(sand, x, y, z + 0.053, r * 0.26, r * 0.26, 8)
}
function archShop(g, x) {
  arch(g, 0xcabda9, x, 4.85, 0.041, 3.14, 3.05)
  arch(g, iron, x, 4.85, 0.061, 2.04)
  arch(g, 0x45474a, x, 4.85, 0.075, 1.88, 1.9)
  for (let j = 0; j < 7; j++) {
    const a = (pi * j) / 6
    g.bar(
      limestone,
      x + 2.05 * Math.cos(a),
      4.85 + 2.05 * Math.sin(a),
      x + 3.14 * Math.cos(a),
      4.85 + 3.05 * Math.sin(a),
      0.082,
      0.047,
    )
    g.bar(iron, x, 4.88, x + 1.9 * Math.cos(a), 4.88 + 1.9 * Math.sin(a), 0.09, 0.087)
  }
  g.box(limestone, x, 7.46, 0.13, 0.5, 1.11, 0.24)
  g.front(iron, x, 2.61, 0.061, 4.1, 4.61)
  g.front(0x4e5554, x, 2.46, 0.077, 3.89, 4.1)
  g.front(limestone, x, 4.11, 0.093, 4.15, 0.78)
  for (let i = -1; i <= 1; i++) g.front(iron, x + 1.02 * i, 2, 0.117, 0.106, 3.49)
  for (const y of [1.62, 2.92, 3.65, 4.63]) g.front(iron, x, y, 0.125, 4, 0.091)
}
function towerLower(g, width, front, back) {
  const spread = width * 0.093
  if (front) {
    for (const s of sides) {
      archShop(g, s * 4.08)
      shopfront(g, s * 4.08)
      g.front(iron, s * 8.6, 1.88, 0.05, 1.16, 3.15)
      g.front(0x62605b, s * 8.6, 1.91, 0.08, 0.91, 2.85)
    }
    g.box(sand, 0, 3.78, 0.175, 3.52, 0.34, 0.38)
    g.front(iron, 0, 1.92, 0.13, 2.72, 3.59)
    for (const s of sides) {
      g.front(0x54423a, s * 0.65, 1.91, 0.17, 1.14, 3.31)
      g.front(0xb39d6e, s * 0.13, 1.72, 0.2, 0.042, 0.48)
    }
    vestibule(g)
    rosette(g, 0, 5.96, 1.19, 0.135)
    g.disk(iron, 0, 5.96, 0.23, 0.87)
    for (const s of sides) {
      detail(g, 'swag', sand, s * 1.01, 11.25, 0.12, 0.51, 0.52, 0.93)
      detail(g, 'pendant', sand, s * 2.02, 11.14, 0.16, 0.74, 1.46, 0.91)
      detail(g, 'leaf', sand, s * 2.23, 10.95, 0.13, 0.92, 0.6, 0.87)
      g.bar(sand, s * 0.07, 10.93, s * 1.13, 10.02, 0.224, 0.126, 0.21)
    }
  } else {
    for (const x of [-7.2, 0, 7.2]) archShop(g, x)
  }
  for (let j = -2; j <= 2; j++) {
    const x = j * width * 0.186
    if (!back && Math.abs(j) < 2) {
      for (const y of [14.08, 20.16]) windowRecess(g, x, 2.09, y, y + 3.04)
      g.box(sand, x, 14.65, 0.26, 2.28, 0.1, 0.17)
      for (let n = -4; n <= 4; n++) {
        const a = x + 0.236 * n
        g.front(trim, a, 14.23, 0.306, 0.096, 0.64)
        for (const side of sides) {
          const l = a + 0.048 * side,
            h = 14.23
          g.face(
            limestone,
            [l, h - 0.32 * side, 0.306],
            [l, h - 0.32 * side, 0.174],
            [l, h + 0.32 * side, 0.174],
            [l, h + 0.32 * side, 0.306],
          )
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const bay = i >= 2 && Math.abs(j) < 2
      const y = 8 + i * 3.04
      if (i >= 4 && !bay) {
        if (i === 4) {
          g.front(0xc6b49c, x, y + 0.84, 0.041, 1.75, 1.68)
          arch(g, 0xc6b49c, x, y + 1.68, 0.041, 0.876)
        }
        continue
      }
      windowBay(
        g,
        x,
        y,
        bay ? 2.09 : j % 2 === 0 ? 1.23 : 1.71,
        bay ? (i === 5 ? 1.83 : 2.57) : 2.06,
        (i === 2 && !bay) || (i === 4 && bay && front) || (front && i === 0 && j === 0),
        !bay && i !== 0,
      )
      if (bay && !back && i !== 2 && i !== 5) {
        g.front(iron, x, y + 0.43, 0.103, 2.07, 0.054)
        g.front(iron, x, y + 0.07, 0.103, 2.07, 0.074)
        for (let n = -4; n <= 4; n++) g.front(iron, x + n * 0.221, y + 0.24, 0.106, 0.053, 0.44)
      }
    }
    if (!back && j % 2) balcony(g, x, 11.02, 2.4)
    if (!back && j === 0) {
      balcony(g, x, 8.01, 2.7)
      if (front)
        for (let i = -1; i <= 1; i++) detail(g, 'corbel', sand, i * 0.73, 7.24, 0.05, 0.97, 0.88, 1.3)
    }
    if (Math.abs(j) < 2) {
      for (const y of [13.7, 19.75]) g.box(limestone, x, y + 0.03, 0.181, 2.81, 0.18, 0.56)
      g.front(sand, x, 21.97, 0.067, 2.52, 0.38)
    }
  }
  for (const s of sides) {
    for (const x of [0.094, 0.278]) rosette(g, s * x * width, 12.18, 0.48)
    g.box(trim, s * spread, 22.25, 0.14, 0.91, 5.62, 0.36)
    g.box(trim, s * spread * 3, 22.25, 0.14, 0.91, 5.62, 0.36)
    for (const x of [s * spread, s * spread * 3]) {
      g.box(sand, x, 19.91, 0.2, 1.1, 0.24, 0.46)
      g.box(sand, x, 24.69, 0.2, 1.12, 0.24, 0.46)
    }
    g.front(sepia, s * width * 0.384, 23.33, 0.08, 2.67, 2.16)
    g.front(limestone, s * width * 0.384, 23.33, 0.105, 2.41, 1.93)
    if (front) relief(g, s * width * 0.384, 23.33, 0.138)
    else rosette(g, s * width * 0.384, 23.33, 0.86, 0.127)
  }
  if (!back) {
    railing(g, 0, 19.44, 11.16, 0.56)
    for (let j = 0; j < 13; j++) g.front(sand, 0, 0.52 + j * 0.565, 0.021, width, 0.034)
  }
}

function sculpture(g, kind) {
  g.box(sand, 0, 25.72, 0, 1.44, 0.84, 1.54)
  g.box(trim, 0, 26.14, 0, 1.53, 0.12, 1.62)
  g.box(0x564a3f, 0, 26.28, 0, 0.97, 0.18, 0.79)
  gateFigure(g, kind)
}
function towerTop(g, w, front, left, flank) {
  if (front) {
    g.box(plaster, 0, 40.23, -1.47, 8.44, 4.1, 3.55)
    g.box(0x8d7b68, 0, 42.36, -1.56, 8.71, 0.17, 3.94)
    battlements(g)
    attic(g)
    for (let i = -1; i <= 1; i++) windowBay(g.child(0, 0, 0.31), i * 1.29, 41.55, 0.45, 0.55, true, true)
    for (const s of sides) {
      rosette(g, s * 2.99, 41.52, 0.62, 0.31)
      windowBay(g, s * 4.36, 36.5, 0.47, 1.09, false, true)
    }
    windowBay(g, 0, 36.32, 0.47, 0.79, false, true)
    festoon(g)
    const badge = g.child(0, -0.61, 0)
    casing(badge, left ? 2.46 : 2.12)
    if (left) gateClock(badge.child(0, 39.67, 0))
    else gateArms(badge.child(0, 39.67, 0))
  } else {
    for (let i = -1; i <= 1; i++) {
      windowBay(g, i * 4.1, 36.74, 0.52, 1.1, false, true)
      if (flank) {
        spire(g, i * 4.06)
        for (const s of sides)
          detail(g, 'pendant', sand, i * 4.1 + s * 0.72, 37.35, 0.05, 0.66, 0.88, 0.53)
      }
    }
  }
  for (const x of [-4.3, 0, 4.3]) {
    for (const y of [26.37, 29.46, 32.49])
      windowBay(g, x, y, 1.77, y < 27 ? 2 : y > 32 ? 2.43 : 2.7, y > 32, y < 27)
    g.front(iron, x, 29.94, 0.114, 1.69, 0.089)
    g.front(iron, x, 29.56, 0.109, 1.69, 0.098)
    for (let j = -3; j <= 3; j++) g.front(iron, x + j * 0.22, 29.72, 0.119, 0.056, 0.42)
  }
  for (let i = -2; i <= 2; i++) {
    g.front(sand, i * 1.48, 35.12, 0.02, 0.055, 6.1)
  }
  for (const s of sides) {
    g.box(limestone, s * (w / 2 - 0.17), 33.52, 0.087, 0.28, 9.04, 0.19)
    for (let k = 0; k < 3; k++)
      g.front(sand, s * (w / 2 - 1.27) + (0.61 - k * 0.61), 33.72, 0.282, 0.047, 8.14)
  }
  for (let j = -3; j <= 3; j += 2) {
    rosette(g, j * 2.11, 27.82, 0.58)
    g.box(trim, j * 2.11, 27.12, 0.12, 0.37, 0.5, 0.24)
  }
  for (const s of sides) {
    const x = s * (w / 2 - 1.27)
    g.box(limestone, x, 33.73, 0.104, 1.63, 9.26, 0.31)
    g.box(0xc4ab8b, x, 32.91, 0.284, 1.74, 0.11, 0.38)
    g.box(trim, x, 32.79, 0.285, 1.71, 0.095, 0.34)
    g.box(sand, x, 38.27, 0.341, 1.79, 0.125, 0.61)
    g.box(trim, x, 33.71, 0.288, 0.41, 9.15, 0.19)
    g.box(sand, x, 37.87, 0.24, 1.83, 0.19, 0.46)
    if (!flank) spire(g.child(0, 0, -0.68), x + s * 0.54)
  }
}
function tower(g, left) {
  const w = 21.36,
    d = 23.35,
    u = 16.42,
    v = 18.8
  g.box(plaster, 0, 12.04, 0, w, 26.38, d)
  g.box(0x876f60, 0, -0.31, 0, w + 0.18, 1.37, d + 0.17)
  g.box(plaster, 0, 31.66, 0, u, 13.42, v)
  for (const y of [13.58, 19.38, 25.24]) cornice(g, w, d, y, y > 18)
  for (const y of [28.88, 38.23]) cornice(g, u, v, y)
  for (const x of sides)
    for (const z of sides) {
      const role = (z === 1 ? left : !left) ? 0 : 2
      const plinth = g.child(10.01 * x, 0, 10.98 * z, z < 0 ? pi : 0)
      sculpture(plinth, role + (x === z ? 1 : 0))
    }
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2,
      front = i === 0
    const wall = g.child(0, 0, 0, a)
    const lower = wall.child(0, 0, (i % 2 ? w : d) / 2)
    towerLower(lower, i % 2 ? d : w, front, i === 2)
    const width = i % 2 ? d : w
    balustrade(lower.child(0, 0, -0.18), width)
    towerTop(wall.child(0, 0, (i % 2 ? u : v) / 2), i % 2 ? v : u, front, left, i % 2 === 1)
  }
  g.box(slate, 0, 38.43, 0, u - 0.33, 0.11, v - 0.31)
  g.box(0xb7aa98, 0, 39.06, 1.5, 8.38, 1.14, 9.13)
  g.box(0x8f9797, 0, 39.69, 1.5, 8.59, 0.17, 9.33)
  g.box(steel, 0, 41.27, 0, 0.082, 3.42, 0.092)
}

// The courtyard and end bays are well away from the close-up views.
// Keep the sash and the dark surround, omit the little blinds and trim.
function courtyard(g, x, y, w, h) {
  g.front(iron, x, y + h / 2, 0.046, w, h)
  g.front(0x48525a, x, y + h / 2, 0.069, w - 0.18, h - 0.14)
  g.front(iron, x, y + h / 2, 0.085, 0.09, h - 0.11)
  g.front(iron, x, y + h * 0.68, 0.086, w, 0.068)
}
function apartments(g, w, d, n, formal = true, h = 18.32) {
  g.box(limestone, 0, h / 2 - 0.91, 0, w, h + 1.82, d)
  g.box(slate, 0, -0.52, 0, w + 0.06, 1.94, d + 0.16)
  cornice(g, w, d, h)
  cornice(g, w, d, 10.82)
  g.box(0x798489, 0, h + 0.17, 0, w - 0.58, 0.14, d - 0.45)
  for (const s of sides) {
    const p = g.child(0, 0, (s * d) / 2, s > 0 ? 0 : pi)
    for (let i = 0; i < n; i++) {
      const x = w * ((i + 0.5) / n - 0.5),
        ornament = formal && s === 1
      const bay = s > 0 ? windowBay : courtyard
      bay(p, x, 0.62, 2.02, 3.01, ornament, true)
      for (let j = 0; j < (h < 16 ? 3 : 4); j++)
        bay(p, x, 4.42 + j * 3.28, j > 1 ? 1.51 : 1.28, 2.14, ornament && j === 3 && i % 4 === 1, true)
      if (s > 0) {
        p.front(trim, x, 3.94, 0.042, 2.27, 0.122)
        for (const y of [4.25, 7.53, 11, 14.14]) p.front(sepia, x, y, 0.13, 1.86, 0.102)
      }
      if (!ornament) continue
      if (i % 4 === 1) {
        balcony(p, x, 14.2, 2.57)
        p.box(sand, x, 17.02, 0.12, 2.61, 0.22, 0.33)
        p.disk(sepia, x, 17.55, 0.07, 0.25, 0.42)
      }
      if (i % 4 === 3) {
        p.box(trim, x - 1.71, 6.98, 0.32, 0.8, 7.27, 0.63)
        p.box(sand, x - 1.71, 10.02, 0.36, 1.11, 0.24, 0.88)
        rosette(p, x, 12.04, 0.54)
      }
      p.front(sepia, x, 6.83, 0.03, 1.64, 0.087)
      p.front(sepia, x, 10.13, 0.03, 1.64, 0.087)
    }
    if (formal && s === 1) {
      railing(p, 0, 10.99, w - 0.89, 1.02)
      const count = Math.floor(w / 12)
      for (let i = 0; i < count; i++) {
        const x = w * ((i + 0.5) / count - 0.5)
        const top = 17.98
        p.bar(sand, x - 5.12, 16.67, x - 2.25, 17.66, 0.076, 0.156)
        p.bar(sand, x - 2.25, 17.66, x, top, 0.076, 0.156)
        p.bar(sand, x, top, x + 2.25, 17.66, 0.076, 0.156)
        p.bar(sand, x + 2.25, 17.66, x + 5.12, 16.67, 0.076, 0.156)
      }
    }
    const end = g.child((s * w) / 2, 0, 0, (s * pi) / 2)
    for (let j = 0; j < 4; j++) {
      for (let k = 0; k < (h < 16 ? 4 : 5); k++)
        courtyard(end, ((j - 1.5) * d) / 4, 0.91 + k * 3.38, 1.27, 2.17)
    }
  }
}
function wing(g, right) {
  // The two returns are differently shaped. At the eastern end the ground
  // has fallen by nearly two metres, compensated by the continuous plinth.
  const near = right ? 58 : 60.82,
    far = right ? 143.24 : 146.09
  const s = right ? 1 : -1
  apartments(
    g.child(s * ((near + far) / 2), right ? -1.19 : 0, right ? 14.05 : 14.71),
    far - near,
    15.14,
    24,
  )
  apartments(g.child(s * (near + 4.68), right ? -0.52 : 0, right ? -0.39 : 1.05), 9.54, 14.65, 3, false)
  apartments(
    g.child((s * (near + 39.22)) / 2, right ? -0.32 : 0, right ? -0.19 : 1.12),
    near - 39.22,
    14.72,
    5,
    true,
  )
  if (right) {
    apartments(g.child(155.21, -2.02, 8.42), 23.87, 16.33, 7, false, 15.83)
    apartments(g.child(173.59, -2.12, -2.42, 0.935), 32.74, 13.04, 9, false, 15.83)
  } else apartments(g.child(-144.53, 0, -0.41), 15.64, 15.12, 4, false, 15.83)
}
function gates() {
  const g = model(-360.68, 1672.8, -0.3295)
  tower(g.child(-28.82, 0.07, 1.18), true)
  tower(g.child(28.79, -0.13, -0.85), false)
  for (const s of sides) wing(g, s === 1)
  const group = g.finish()
  group.add(medallion())
  return group
}

export const stationModels = [
  {
    id: 'station',
    skip: [358224860],
    make: station,
    view: [-413, 1698, 44, -400, 1798, 11, -386, 1754, 14],
  },
  {
    id: 'gates',
    skip: [602639195, 602639199, 9383682],
    make: gates,
    view: [-395, 1750, 30, -361, 1673, 21, -393, 1766, 20],
  },
]

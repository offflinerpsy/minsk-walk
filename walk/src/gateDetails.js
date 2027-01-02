import parts from '../models/gate.json' with { type: 'json' }

// Put triangles directly into station.js's per-colour batches. No material, draw
// call, new Three.js mesh or geometry generator is needed for each repetition.
const shapes = Object.fromEntries(
  Object.entries(parts).map(([name, { verts, index }]) => [
    name,
    Array.from({ length: verts.length / 3 }, (_, i) =>
      verts.slice(3 * i, 3 * i + 3).map((v) => v / 1000),
    ),
  ]),
)
export function detail(g, name, tint, x, y, z, sx = 1, sy = 1, sz = 1) {
  const mesh = shapes[name].map(([u, v, w]) => [x + u * sx, y + v * sy, z + w * sz])
  const ix = parts[name].index
  for (let i = 0; i < ix.length; i += 3) g.face(tint, mesh[ix[i]], mesh[ix[i + 1]], mesh[ix[i + 2]])
}

const stone = 0xe8d6b8,
  white = 0xfff2db,
  shadow = 0x8d7762,
  patina = 0x5d5446
export function modillions(g, w) {
  g.box(0xaa9375, 0, -0.51, 0.09, w, 0.52, 0.18)
  g.box(stone, 0, -0.82, 0.125, w, 0.11, 0.25)
  g.box(white, 0, -0.245, 0.315, w + 0.9, 0.12, 0.63)
  const n = Math.round(w / 1.12)
  for (let j = 0; j < n; j++) {
    const x = w * ((j + 0.5) / n - 0.5)
    detail(g, 'corbel', white, x, -0.87, 0.075)
  }
}

// Staggered layers under the clock and arms, with the hanging folds
// fastened to five bosses. The two outer folds are shorter than the middle.
export function festoon(g) {
  for (const s of [-1, 1]) {
    detail(g, 'swag', shadow, s * 2.04, 36.33, 0.035, 1, 0.95, 0.65)
    detail(g, 'swag', stone, s * 2.04, 36.4, 0.1, 1, 0.86, 1)
    detail(g, 'swag', white, s * 2.04, 36.44, 0.24, 1, 0.77, 0.83)
    detail(g, 'swag', stone, s * 4.94, 36.41, 0.08, 0.42, 0.56, 1)
    detail(g, 'pendant', stone, s * 4.03, 36.31, 0.24, 0.98, 0.83, 1)
    detail(g, 'pendant', white, s * 4.28, 36.39, 0.32, 0.53, 0.68, 1)
    detail(g, 'pendant', stone, s * 5.72, 36.2, 0.1, 0.83, 0.73, 0.8)
  }
  detail(g, 'pendant', white, 0, 36.37, 0.19, 1, 0.77, 1)
  for (const x of [-5.74, -4.07, 0, 4.07, 5.74]) {
    g.box(stone, x, 36.42, 0.28, 0.48, 0.7, 0.61)
    g.disk(shadow, x, 36.58, 0.6, 0.27)
    g.disk(white, x, 36.58, 0.62, 0.17)
  }
}

export function battlements(g) {
  // Six merlons with flared bases and deep rectangular recesses.
  g.box(shadow, 0, 42.12, 0.24, 8.75, 0.21, 0.47)
  g.box(white, 0, 42.28, 0.27, 8.97, 0.16, 0.78)
  g.box(0xa59378, 0, 43.01, -1.48, 8.21, 1.38, 2.74)
  g.box(patina, 0, 43.82, -1.59, 8.37, 0.13, 2.94)
  for (const sign of [-1, 1]) {
    const side = g.child(sign * 4.01, 0, -1.87, (sign * Math.PI) / 2)
    for (const i of [-1, 1]) {
      detail(side, 'merlon', stone, i * 0.747, 42.36, 0.038)
      side.box(patina, i * 0.747, 43.88, 0.09, 1.35, 0.09, 1.02)
    }
    side.box(white, 0, 42.23, 0.17, 3.27, 0.15, 0.76)
    side.box(shadow, 0, 42.08, 0.1, 3.24, 0.11, 0.57)
    for (const i of [-1, 1]) side.disk(0xb49b7b, i * 0.74, 41.48, 0.24, 0.32)
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 1.452
    detail(g, 'merlon', stone, x, 42.36, 0.09)
    g.front(shadow, x, 43.08, 0.489, 0.6, 0.595)
    g.box(white, x, 43.78, 0.138, 1.31, 0.11, 0.98)
    g.box(patina, x, 43.88, 0.138, 1.35, 0.09, 1.02)
  }
  for (const s of [-1, 1]) {
    const x = s * 5.23
    g.box(stone, x, 38.64, 0, 1.22, 0.44, 1.07)
    g.box(shadow, x, 38.99, 0, 1.01, 0.22, 0.96)
    detail(g, 'globe', 0xb6aea1, x, 39.1, 0, 1.2, 1.19, 1.2)
  }
}

export function relief(g, x, y, z) {
  g.disk(0xad9776, x, y, z, 0.859)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const dx = Math.sin(a) * 0.7,
      dy = Math.cos(a) * 0.7
    g.bar(stone, x + 0.24 * dx, y + 0.24 * dy, x + dx, y + dy, z + 0.088, 0.42, 0.136)
  }
  g.disk(white, x, y, z + 0.167, 0.51)
  g.disk(shadow, x, y, z + 0.177, 0.425)
  g.disk(stone, x, y, z + 0.185, 0.375)
  for (const s of [-1, 1]) {
    detail(g, 'leaf', stone, x + s * 0.82, y - 0.69, z, 0.82, 1, 0.86)
    detail(g, 'pendant', white, x + s * 1.02, y + 0.56, z, 0.56, 0.57, 1)
  }
}

// Stone piers and a pierced parapet at the plinth of the sculptures.
export function balustrade(g, span) {
  const run = span - 1.8,
    n = 6
  g.box(patina, 0, 25.56, 0, run, 0.07, 0.48)
  g.box(stone, 0, 25.64, 0, run, 0.12, 0.39)
  g.box(stone, 0, 26.37, 0, run, 0.12, 0.34)
  g.box(patina, 0, 26.47, 0, run, 0.064, 0.39)
  for (let i = 0; i < n; i++) {
    const x = run * ((i + 0.5) / n - 0.5)
    if (i) {
      const post = x - run / (2 * n)
      g.box(stone, post, 26, 0, 0.81, 0.82, 0.45)
      g.box(white, post, 26.38, 0, 0.94, 0.17, 0.49)
      g.front(shadow, post, 26, 0.24, 0.55, 0.41)
      g.disk(white, post, 26, 0.26, 0.21)
    }
    for (let j = -2; j <= 2; j++) {
      const px = x + (j * 0.113 * run) / n
      g.box(stone, px, 25.99, 0, 0.14, 0.72, 0.18)
      g.front(white, px, 26.19, 0.1, 0.195, 0.17)
    }
  }
}

export function spire(g, x) {
  g.box(stone, x, 39.36, 0.08, 1.6, 2.4, 1.61)
  g.box(shadow, x, 39.97, 0.09, 1.67, 0.14, 1.72)
  g.box(white, x, 40.09, 0.09, 1.72, 0.11, 1.79)
  g.box(stone, x, 40.56, 0.09, 1.09, 0.85, 1.12)
  g.box(shadow, x, 41.02, 0.09, 1.23, 0.14, 1.26)
  g.cylinder(stone, x, 41.88, 0.09, 0.84, 1.61, 0.45, 4)
  g.disk(shadow, x, 42.21, 0.632, 0.245)
  g.disk(stone, x, 42.21, 0.653, 0.154)
  detail(g, 'finial', patina, x, 42.67, 0.09)
}

export function windowRecess(g, x, w, first, second) {
  const bottom = first - 0.28,
    top = second + (second > 20 ? 1.88 : 2.58),
    h = top - bottom,
    mid = (top + bottom) / 2
  g.front(0xb29c81, x, mid, 0.014, w + 0.32, h)
  for (const s of [-1, 1]) {
    g.box(shadow, x + s * (w / 2 + 0.063), mid, 0.12, 0.11, h, 0.23)
    g.box(stone, x + s * (w / 2 + 0.216), mid, 0.147, 0.24, h, 0.32)
  }
  g.box(0xb29c81, x, top, 0.17, w + 0.51, 0.125, 0.355)
  g.box(white, x, bottom, 0.12, w + 0.56, 0.15, 0.36)
}

// Projecting housing behind each dial, closed against the attic wall.
export function casing(g, r) {
  const at = (i, z) => [r * Math.cos((i * Math.PI) / 24), 39.67 + r * Math.sin((i * Math.PI) / 24), z]
  for (let i = 0; i < 48; i++)
    g.face(0x665747, at(i, 0.49), at(i, 0.29), at(i + 1, 0.29), at(i + 1, 0.49))
}

export function vestibule(g) {
  g.box(shadow, 0, 3.71, 0.32, 3.18, 0.19, 0.69)
  g.box(white, 0, 3.81, 0.32, 3.31, 0.15, 0.75)
  g.box(patina, 0, 3.92, 0.32, 3.35, 0.08, 0.77)
  for (const s of [-1, 1]) {
    g.box(stone, s * 1.45, 1.93, 0.17, 0.22, 3.55, 0.35)
    g.box(shadow, s * 1.45, 0.45, 0.17, 0.31, 0.61, 0.43)
    g.box(white, s * 1.45, 3.52, 0.19, 0.32, 0.17, 0.39)
    g.front(0x4e5554, s * 0.63, 2.18, 0.19, 0.87, 2.09)
    g.front(0x292724, s * 0.63, 2.85, 0.208, 0.93, 0.078)
    g.box(0xbba865, s * 0.16, 1.7, 0.265, 0.048, 0.5, 0.08)
    g.box(0x625145, s * 0.65, 0.69, 0.194, 0.88, 0.42, 0.06)
  }
  g.front(0x45474a, 0, 3.43, 0.18, 2.35, 0.31)
  g.box(0x8c8376, 0, 0.06, 0.59, 3.85, 0.2, 1.21)
  g.box(0x9f9183, 0, 0.207, 0.46, 3.55, 0.114, 0.94)
}

export function shopfront(g, x) {
  for (const s of [-1, 1]) {
    g.box(shadow, x + s * 1.99, 2.45, 0.143, 0.12, 4.2, 0.29)
    g.box(white, x + s * 2.13, 2.36, 0.114, 0.15, 4.01, 0.26)
  }
  g.box(patina, x, 0.419, 0.171, 4.19, 0.12, 0.33)
  g.box(white, x, 3.681, 0.123, 4.34, 0.1, 0.32)
  g.box(0xbdae97, x, 4.498, 0.125, 4.09, 0.11, 0.31)
  for (let i = 0; i < 4; i++) {
    const point = x + (i - 1.5) * 1.013
    g.front(i % 2 ? 0x566778 : 0x617987, point, 3.307, 0.103, 0.904, 0.584)
    g.front(0x69655c, point, 1.066, 0.092, 0.898, 1.006)
    g.front(0x405360, point, 1.83, 0.093, 0.9, 0.29)
    g.front(0x37332f, point, 0.628, 0.099, 0.89, 0.1)
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 12,
      b = ((j + 1) * Math.PI) / 12
    g.bar(
      0x8d7c6a,
      x + 1.94 * Math.cos(a),
      4.85 + 1.94 * Math.sin(a),
      x + 1.94 * Math.cos(b),
      4.85 + 1.94 * Math.sin(b),
      0.123,
      0.088,
      0.135,
    )
  }
  for (let i = 0; i < 12; i++) {
    const at = (j, r, z) => [
      x + r * Math.cos((j * Math.PI) / 12),
      4.85 + r * Math.sin((j * Math.PI) / 12),
      z,
    ]
    const r = 2.07,
      d = i % 2 ? 0.18 : 0.155
    g.face(i % 2 ? 0xc3b49e : 0xcebfac, at(i, r, d), at(i, 3.06, d), at(i + 1, 3.06, d), at(i + 1, r, d))
    g.face(shadow, at(i, r, 0.037), at(i, r, d), at(i + 1, r, d), at(i + 1, r, 0.037))
  }
}

// Hints of a blind or a curtain, placed behind the dark mullions.
export function reveal(g, x, y, w, h) {
  const pick = Math.abs(Math.floor(x * 31 + y * 107)) % 9
  if (pick === 4 || pick === 6) {
    const side = pick === 4 ? 1 : -1
    g.front(
      pick === 4 ? 0x797267 : 0x615b54,
      x + side * w * 0.318,
      y + h * 0.36,
      0.078,
      w * 0.19,
      h * 0.6,
    )
    g.front(0x898074, x + side * w * 0.36, y + h * 0.35, 0.081, 0.046, h * 0.57)
  }
  if (pick < 3) g.front(0x8a8178, x, y + h * 0.814, 0.079, w - 0.19, h * 0.234)
  if (w > 1.6) g.front(0x717777, x, y + h * 0.657, 0.079, w - 0.2, 0.034)
  g.front(patina, x, y + h * 0.97, 0.084, w, 0.068)
}

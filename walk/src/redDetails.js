// Photographic reconstruction of the nave. Local +Z faces the doors under the rose.
import * as T from 'three'

const plaster = 0xe7ded1,
  chalk = 0xfbf5e7,
  shade = 0xbbab95,
  iron = 0x322831,
  walnut = 0x583721,
  gold = 0xc99b48,
  glass = 0x8fbbde,
  pearl = 0xfff1cc,
  vault = 0x682e2c,
  stone = 0xada198
const sides = [-1, 1],
  tau = Math.PI * 2

// Each finish becomes part of the city's shared landmark batch.
function builder(parent) {
  const paints = new Map()
  function face(c, a, b, d, e) {
    if (!paints.has(c)) paints.set(c, [])
    const points = paints.get(c)
    points.push(...a, ...b, ...d)
    if (e) points.push(...a, ...d, ...e)
  }
  function box(c, x, y, z, w, h, d) {
    const p = (i, j, k) => [x + (i * w) / 2, y + (j * h) / 2, z + (k * d) / 2]
    for (const s of sides) {
      face(c, p(s, -1, -1), p(s, 1, -1), p(s, 1, 1), p(s, -1, 1))
      face(c, p(-1, s, -1), p(1, s, -1), p(1, s, 1), p(-1, s, 1))
      face(c, p(-1, -1, s), p(1, -1, s), p(1, 1, s), p(-1, 1, s))
    }
  }
  function band(c, x, y, z, inner, outer, n, start = 0, end = tau) {
    const p = (i, r) => [
      x + Math.cos(start + ((end - start) * i) / n) * r,
      y + Math.sin(start + ((end - start) * i) / n) * r,
      z,
    ]
    for (let i = 0; i < n; i++) {
      if (inner === 0) face(c, [x, y, z], p(i, outer), p(i + 1, outer))
      else face(c, p(i, inner), p(i, outer), p(i + 1, outer), p(i + 1, inner))
    }
  }
  function panel(c, x, y, z, w, h) {
    face(
      c,
      [x - w / 2, y - h / 2, z],
      [x + w / 2, y - h / 2, z],
      [x + w / 2, y + h / 2, z],
      [x - w / 2, y + h / 2, z],
    )
  }
  function finish(indoor) {
    for (const [hex, coords] of paints) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
      g.computeVertexNormals()
      const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: hex, side: T.DoubleSide }))
      if (indoor)
        m.userData.avenueFinish = [pearl, glass, 0xe38e33, 0x506bb2].includes(hex)
          ? 242
          : hex === vault
            ? 243
            : hex === stone
              ? 244
              : 241
      parent.add(m)
    }
  }
  return { face, box, band, panel, finish }
}

export function naveInterior(g) {
  g.name = 'red-nave'
  const { face, box, band, panel, finish } = builder(g)
  const radius = 5.56,
    spring = 11.8,
    front = 17.86,
    back = -14.8
  // White and gold drapes under the painted vault, visible on the 2016 and 2022 photographs.
  function swag(targetX, targetZ, h, sag, c, width, dz) {
    const p = (t, k) => {
      const s = Math.sinh(t * 1.15) / Math.sinh(1.15)
      return [
        targetX * t + k * width * (0.18 + 0.82 * t),
        16.95 + (h - 16.95) * s - sag * 4 * t * (1 - t) + 0.075 * (k % 2),
        0.4 + (targetZ - 0.4) * t + dz,
      ]
    }
    for (let j = 0; j < 18; j++)
      for (let i = -2; i < 2; i++) {
        const a = j / 18,
          b = (j + 1) / 18
        face(i % 2 ? c : c === gold ? 0xe5bc51 : 0xd1c9bb, p(a, i), p(b, i), p(b, i + 1), p(a, i + 1))
      }
  }
  box(stone, 0, 0.665, 1.5, 11.17, 0.17, 32.9)
  for (const z of [front, back]) {
    panel(plaster, 0, 6.24, z, 11.15, 11.2)
    band(plaster, 0, spring, z, 0, 5.62, 26, 0, Math.PI)
  }
  const rib = (a, z, r) => [r * Math.cos(a), spring + r * Math.sin(a), z]
  for (let i = 0; i < 24; i++) {
    const a = (Math.PI * i) / 24,
      b = (Math.PI * (i + 1)) / 24
    face(vault, rib(a, back, radius), rib(a, front, radius), rib(b, front, radius), rib(b, back, radius))
  }
  for (let j = 0; j <= 5; j++) {
    const z = back + ((front - back) * j) / 5
    for (const d of [-0.13, 0.13])
      band(0x713931, 0, spring, z + d, radius - 0.27, radius, 24, 0, Math.PI)
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * i) / 24,
        b = (Math.PI * (i + 1)) / 24,
        r = radius - 0.27
      face(0x773834, rib(a, z - 0.13, r), rib(a, z + 0.13, r), rib(b, z + 0.13, r), rib(b, z - 0.13, r))
    }
    for (const s of sides) {
      box(plaster, s * 5.23, 6.35, z, 0.71, 11.4, 0.73)
      for (let i = -1; i <= 1; i++) box(chalk, s * 4.85, 6.27, z + i * 0.197, 0.15, 10.67, 0.146)
      box(shade, s * 5.13, 1.06, z, 0.95, 0.61, 0.93)
      for (let i = 0; i < 3; i++)
        box(
          i === 1 ? shade : chalk,
          s * 5.13,
          11.52 + i * 0.14,
          z,
          0.98 + 0.12 * i,
          0.136,
          0.88 + 0.14 * i,
        )
    }
  }
  for (const s of sides) {
    // Shallow lateral arcades and high paired windows.
    const sidePanel = (c, d, y, z, w, h) =>
      face(
        c,
        [s * d, y, z - w / 2],
        [s * d, y, z + w / 2],
        [s * d, y + h, z + w / 2],
        [s * d, y + h, z - w / 2],
      )
    const sideArch = (c, d, y, z, r) => {
      for (let i = 0; i < 14; i++) {
        const p = (k) => [
          s * d,
          y + r * Math.sin((k * Math.PI) / 14),
          z + r * Math.cos((k * Math.PI) / 14),
        ]
        face(c, [s * d, y, z], p(i), p(i + 1))
      }
    }
    sidePanel(plaster, 5.565, 0.72, 1.5, 33, 11.1)
    for (let j = 0; j < 5; j++) {
      const z = back + ((front - back) * (j + 0.5)) / 5
      for (const [d, r, c] of [
        [5.51, 2.08, shade],
        [5.47, 1.93, chalk],
        [5.43, 1.78, 0x71503a],
      ]) {
        sidePanel(c, d, 0.7, z, 2 * r, 3.13)
        sideArch(c, d, 3.83, z, r)
      }
      for (const a of sides) {
        const f = z + a * 0.85
        sidePanel(iron, 5.49, 8.51, f, 1.29, 1.91)
        sideArch(iron, 5.49, 10.42, f, 0.645)
        sidePanel(glass, 5.45, 8.58, f, 1.13, 1.84)
        sideArch(pearl, 5.45, 10.42, f, 0.565)
        for (let k = 0; k < 4; k++)
          sidePanel(k % 2 ? pearl : 0xe38e33, 5.43, 8.61 + 0.47 * k, f, 0.64, 0.33)
        sidePanel(iron, 5.41, 8.57, f, 0.034, 2.41)
        for (const dz of [-0.46, 0.46]) sidePanel(gold, 5.405, 8.57, f + dz, 0.062, 1.87)
      }
      sidePanel(walnut, 5.44, 6.04, z, 4.32, 2.03)
      sidePanel(gold, 5.42, 6.126, z, 4.18, 1.85)
      sidePanel(0x51332d, 5.407, 6.173, z, 4.053, 1.736)
    }
    for (let j = 0; j < 18; j++) {
      const z = 13.77 - j * 1.07
      const x = s * 2.77
      box(walnut, x, 1.215, z, 3.58, 0.098, 0.44)
      box(0x452a1d, x, 1.458, z + 0.221, 3.58, 0.411, 0.066)
      box(0x815639, x, 1.685, z + 0.213, 3.64, 0.081, 0.107)
      for (const a of sides) box(walnut, x + a * 1.69, 1.142, z, 0.11, 0.792, 0.469)
    }
    for (const z of [-10.91, 14.02]) {
      swag(s * 4.76, z, 6.12, 1.91, gold, 0.255, 0.026)
      swag(s * 4.72, z, 6.48, 1.21, chalk, 0.176, -0.026)
    }
    for (const dz of [0, 1])
      box(dz ? gold : walnut, s * (0.787 + dz * 0.049), 0.757, 1.5, 0.042, 0.012, 32.49)
  }
  // Three doors, transoms and the circular window (centre and eight lights).
  for (let i = -1; i <= 1; i++) {
    const x = i * 3.08
    panel(iron, x, 2.13, 17.794, 1.89, 2.81)
    panel(walnut, x, 2.14, 17.764, 1.73, 2.66)
    for (const a of sides) {
      panel(i ? 0x744331 : glass, x + a * 0.413, 2.19, 17.708, 0.761, 2.25)
      panel(gold, x + a * 0.101, 2.14, 17.677, 0.057, 0.41)
    }
    band(shade, x, 3.57, 17.759, 1.011, 1.11, 16, 0, Math.PI)
    band(glass, x, 3.57, 17.73, 0, 0.91, 16, 0, Math.PI)
    panel(iron, x, 3.556, 17.682, 1.933, 0.104)
    panel(iron, x, 4.011, 17.66, 0.075, 0.84)
  }
  const ry = 12.84
  band(shade, 0, ry, 17.81, 3.2, 3.44, 48)
  band(0x95877a, 0, ry, 17.786, 0, 3.21, 48)
  for (let i = 0; i <= 8; i++) {
    const x = i === 8 ? 0 : 2.065 * Math.sin((tau * i) / 8),
      y = ry + (i === 8 ? 0 : 2.065 * Math.cos((tau * i) / 8)),
      r = i === 8 ? 1.156 : 0.779
    band(iron, x, y, 17.747, 0, r, 24)
    for (let j = 0; j < 16; j++) {
      const angle = (tau * j) / 16
      band(
        [0xe38e33, 0x506bb2, pearl, glass][j % 4],
        x,
        y,
        17.713,
        0,
        0.914 * r,
        1,
        angle + 0.018,
        angle + tau / 16 - 0.018,
      )
    }
    band(gold, x, y, 17.688, 0.501 * r, 0.605 * r, 20)
    band(pearl, x, y, 17.674, 0, 0.49 * r, 20)
    band(0xe38e33, x, y, 17.657, 0.185 * r, 0.224 * r, 12)
  }
  // Altar end. The small steps and light niches are a schematic backdrop.
  for (let j = -1; j <= 1; j++) {
    const x = j * 3.1
    for (const [z, w, c] of [
      [-14.71, 2, shade],
      [-14.64, 1.77, glass],
    ]) {
      panel(c, x, 9.64, z, w, 4.93)
      band(c, x, 12.1, z, 0, w / 2, 16, 0, Math.PI)
    }
    for (let y = 7.3; y < 12; y += 0.59) panel(pearl, x, y, -14.53, 1.233, 0.506)
    band(chalk, x, 4.68, -14.57, 0, 1.41, 16, 0, Math.PI)
    panel(chalk, x, 2.78, -14.57, 2.82, 3.8)
    band(gold, x, 4.68, -14.5, 1.17, 1.234, 16, 0, Math.PI)
  }
  for (let i = 0; i < 4; i++)
    box(i % 2 ? chalk : stone, 0, 0.83 + 0.129 * i, -12.36, 9 - i * 0.32, 0.165, 4.72 - i * 0.4)
  box(gold, 0, 1.786, -11.46, 3.32, 1.068, 1)
  box(chalk, 0, 2.35, -11.46, 3.592, 0.174, 1.254)
  for (const s of sides)
    for (let i = 0; i < 3; i++) {
      const x = s * (2.19 + i * 0.3)
      box(gold, x, 1.86, -12.17, 0.073, 1.52, 0.073)
      box(pearl, x, 2.854, -12.17, 0.11, 0.62, 0.11)
    }
  for (let j = 0; j < 32; j++) {
    const p = (a, r) => [Math.cos((a * tau) / 32) * r, 5.25 + Math.sin((a * tau) / 32) * r, -13.895]
    face(gold, p(j, 0.55), p(j + 0.5, 1.25 + (j % 2) * 0.49), p(j + 1, 0.55))
  }
  band(pearl, 0, 5.25, -13.87, 0, 0.57, 28)
  box(walnut, 0, 5.27, -13.78, 0.092, 0.901, 0.085)
  box(walnut, 0, 5.396, -13.78, 0.61, 0.091, 0.085)
  finish(true)
}

// Radial brick joints, fan-light glazing bars and the balusters of the
// main portal. Keep the two transept doors as the original simpler version.
export function portalDetails(g) {
  const { face, box, band, panel, finish } = builder(g)
  const bronze = 0x473e32
  for (let i = 0; i < 4; i++) {
    const r = 1.88 - i * 0.105,
      z = 2.224 + 0.075 * i
    const y = 3.5 + 0.001 * i
    for (let j = 0; j < 39; j++) {
      const a = (tau * j) / 78
      band(
        [0xa24b34, 0x97442e, 0xb05a3f][(j + i) % 3],
        0,
        y,
        z,
        r - 0.102,
        r,
        2,
        a,
        a + tau / 78 - 0.006,
      )
    }
    for (const s of sides) {
      panel(bronze, s * (r - 0.022), 2.11, z, 0.022, 2.804)
      for (let k = 0; k < 25; k++) panel(0xd6a189, s * (r - 0.051), 0.79 + k * 0.107, z, 0.097, 0.009)
    }
  }
  band(bronze, 0, 3.459, 2.692, 1.078, 1.14, 30, 0, Math.PI)
  band(bronze, 0, 3.459, 2.688, 0.45, 0.495, 18, 0, Math.PI)
  for (let i = 0; i < 9; i++) {
    const a = (tau * i) / 16
    band(bronze, 0, 3.459, 2.689, 0.486, 1.11, 1, a - 0.019, a + 0.019)
  }
  box(bronze, 0, 3.457, 2.677, 2.23, 0.062, 0.061)
  box(bronze, 0, 2.54, 2.677, 2.23, 0.085, 0.061)
  for (const s of sides) {
    for (let m = 0; m < 3; m++) panel(bronze, s * 0.575, 2.703 + m * 0.21, 2.684, 1.085, 0.022)
    for (const x of [0.42, 0.79]) panel(bronze, s * x, 3.025, 2.685, 0.037, 0.87)
    for (let j = 0; j < 19; j++) {
      const a = (tau * j) / 19
      band(0x9e8354, s * 0.586, 1.555, 2.749, 0.382, 0.402, 2, a, a + tau / 19 - 0.04)
    }
    for (const y of [0.853, 1.59, 2.289]) {
      panel(0x85755e, s * 0.98, y, 2.752, 0.294, 0.069)
      band(0xcbb182, s * 0.895, y, 2.754, 0, 0.029, 8)
    }
    for (const h of [1.535, 2.1]) band(0x957c53, 0.134 * s, h, 2.748, 0, 0.091, 12)
    // Ringlets below the handrails follow the grade of the stairs.
    for (let i = 0; i < 6; i++) {
      const z = 2.825 + i * 0.236,
        y = 1.33 - i * 0.07
      const point = (r, t) => [s * 2.12, y + r * Math.cos(t), z + r * Math.sin(t)]
      for (let k = 0; k < 12; k++) {
        const a = (k * tau) / 12,
          b = ((k + 1) * tau) / 12
        face(iron, point(0.095, a), point(0.113, a), point(0.113, b), point(0.095, b))
      }
    }
  }
  finish(false)
}

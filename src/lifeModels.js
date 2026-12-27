import * as T from 'three'
const sides = [-1, 1],
  tau = Math.PI * 2
// Low-poly surfaces with baked vertex colours. +Z points forward.
// A section describes [height, half-width, back, front, bevel].
export function shape(make) {
  const pos = [],
    col = [],
    color = new T.Color()
  function face(c, a, b, d, e) {
    color.set(c)
    for (const p of e ? [a, b, d, a, d, e] : [a, b, d]) {
      pos.push(...p)
      col.push(color.r, color.g, color.b)
    }
  }
  function loft(c, ...sections) {
    let prev
    for (const [y, w, b, f, d = 0] of sections) {
      const ring = d
        ? [
            [-w + d, y, b],
            [w - d, y, b],
            [w, y, b + d],
            [w, y, f - d],
            [w - d, y, f],
            [-w + d, y, f],
            [-w, y, f - d],
            [-w, y, b + d],
          ]
        : [
            [-w, y, b],
            [w, y, b],
            [w, y, f],
            [-w, y, f],
          ]
      if (prev)
        ring.forEach((p, i) => {
          const j = (i + 1) % ring.length
          face(c, prev[i], p, ring[j], prev[j])
        })
      prev = ring
    }
    for (let i = 2; i < prev.length; i++) face(c, prev[0], prev[i], prev[i - 1])
  }
  function box(c, x, y, z, w, h, d) {
    const x0 = x - w / 2,
      x1 = x + w / 2,
      y0 = y - h / 2,
      y1 = y + h / 2,
      z0 = z - d / 2,
      z1 = z + d / 2
    for (const a of [x0, x1]) face(c, [a, y0, z0], [a, y1, z0], [a, y1, z1], [a, y0, z1])
    for (const b of [y0, y1]) face(c, [x0, b, z0], [x1, b, z0], [x1, b, z1], [x0, b, z1])
    for (const e of [z0, z1]) face(c, [x0, y0, e], [x1, y0, e], [x1, y1, e], [x0, y1, e])
  }
  make(loft, face, box)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

export function carTrim(loft, face, box) {
  box(0x91989c, 0, 0.607, 2.193, 0.86, 0.034, 0.014)
  box(0xc4cfd3, 0, 0.63, -2.19, 0.87, 0.032, 0.014)
  for (let j of sides)
    for (let i = -3; i <= 3; i++) box(0x444951, 0.055 * i, 0.472, j * 2.206, 0.025, 0.054, 0.009)
  for (const sign of sides) {
    box(0x515458, sign * 0.89, 0.655, -0.37, 0.009, 0.475, 0.015)
    box(0x22282e, sign * 0.886, 0.343, 0, 0.093, 0.129, 1.97)
    box(0xe7c37b, sign * 0.696, 0.706, 2.189, 0.075, 0.113, 0.024)
    box(0xffbaa0, sign * 0.436, 0.714, -2.193, 0.083, 0.076, 0.023)
  }
  const glass = 0x344b5c,
    black = 0x20232a
  loft(glass, [0.88, 0.85, -1.75, 1.2], [1.39, 0.67, -1.12, 0.49])
  face(0x688493, [-0.72, 1.29, 0.65], [0.72, 1.29, 0.65], [0.676, 1.38, 0.515], [-0.676, 1.38, 0.515])
  for (const s of sides) {
    face(
      black,
      [s * 0.86, 0.88, -0.43],
      [s * 0.86, 0.88, -0.33],
      [s * 0.68, 1.4, -0.33],
      [s * 0.68, 1.4, -0.43],
    )
    face(
      0x849096,
      [s * 0.87, 0.898, -1.7],
      [s * 0.87, 0.898, 1.2],
      [s * 0.87, 0.922, 1.16],
      [s * 0.87, 0.922, -1.68],
    )
    for (const a of [-1.39, -0.2]) {
      face(
        0xaab3b8,
        [s * 0.88, 0.778, a],
        [s * 0.88, 0.778, a + 0.18],
        [s * 0.88, 0.812, a + 0.18],
        [s * 0.88, 0.812, a],
      )
    }
    face(
      black,
      [s * 0.77, 0.953, 0.89],
      [s * 1.035, 0.934, 0.85],
      [s * 1.019, 1.04, 0.83],
      [s * 0.9, 1.035, 0.9],
    )
    face(
      0x445460,
      [s * 0.9, 1.035, 0.9],
      [s * 1.019, 1.04, 0.83],
      [s * 1.035, 0.934, 0.85],
      [s * 0.86, 0.937, 1.06],
    )
    for (const z of [-1.4, 1.39]) {
      const pt = (x, r, t) => [
        s * x,
        0.33 + r * Math.cos((t * tau) / 12),
        z + r * Math.sin((t * tau) / 12),
      ]
      for (let i = 0; i < 12; i++) {
        face(black, pt(0.923, 0.33, i), pt(0.923, 0.33, i + 1), pt(0.7, 0.33, i + 1), pt(0.7, 0.33, i))
        face(
          black,
          pt(0.924, 0.33, i),
          pt(0.924, 0.33, i + 1),
          pt(0.924, 0.18, i + 1),
          pt(0.924, 0.18, i),
        )
        face(0x61646a, pt(0.924, 0.18, i), pt(0.924, 0.18, i + 1), pt(0.924, 0, 0))
      }
    }
    for (const z of [2.19, -2.19]) {
      face(
        z > 0 ? 0xfff4cd : 0xcb2825,
        [s * 0.39, 0.63, z],
        [s * 0.704, 0.63, z],
        [s * 0.704, 0.79, z],
        [s * 0.41, 0.76, z],
      )
    }
    face(
      0x31373b,
      [-0.7, 0.275, s * 2.16],
      [0.7, 0.275, s * 2.16],
      [0.7, 0.322, s * 2.17],
      [-0.7, 0.322, s * 2.17],
    )
    face(
      black,
      [-0.43, 0.37, s * 2.19],
      [0.43, 0.37, s * 2.19],
      [0.47, 0.58, s * 2.19],
      [-0.47, 0.58, s * 2.19],
    )
    face(
      0xf4f2de,
      [-0.24, 0.42, s * 2.2],
      [0.24, 0.42, s * 2.2],
      [0.24, 0.53, s * 2.2],
      [-0.24, 0.53, s * 2.2],
    )
  }
}

// One pair of wheel faces in local axle coordinates. The tyres are part of the trim.
export function spokes(_, face) {
  for (const sign of sides) {
    const at = (r, a) => [sign * 0.931, Math.sin(a) * r, Math.cos(a) * r]
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12,
        b = (tau * (i + 1)) / 12
      face(0xe3e5e2, at(0.19, a), at(0.19, b), at(0.158, b), at(0.158, a))
      face(0x92979a, at(0.065, a), at(0.065, b), at(0, 0))
      if (!(i % 2))
        face(0xe1deda, at(0.059, a), at(0.059, a + 0.54), at(0.168, a + 0.34), at(0.168, a + 0.11))
    }
  }
}

export function busBody(loft, face, box) {
  loft(0x282e31, [0.17, 1.09, -5.3, 5.3, 0.28], [0.47, 1.226, -5.42, 5.42, 0.19])
  loft(
    0xffffff,
    [0.38, 1.23, -5.42, 5.42, 0.2],
    [2.72, 1.23, -5.42, 5.42, 0.2],
    [2.93, 1.135, -5.33, 5.33, 0.21],
  )
  box(0xcad3d6, 0, 3.036, -1.7, 1.72, 0.25, 3.3)
  box(0x49525b, 0, 3.21, -1.7, 1.5, 0.1, 2.2)
  box(0xdce3e2, 0, 2.96, 2.56, 1.23, 0.11, 1.39)
}
export function busTrim(loft, face, box) {
  const rubber = 0x21252a,
    black = 0x20272b,
    silver = 0xced4d2,
    glass = 0x375362
  box(black, 0, 2.08, 5.422, 2.088, 1.68, 0.02)
  box(glass, 0, 1.97, 5.441, 1.99, 1.25, 0.026)
  box(0x62818f, 0, 2.504, 5.467, 1.99, 0.131, 0.014)
  box(black, 0, 1.97, 5.47, 0.033, 1.3, 0.02)
  box(black, 0, 2.145, -5.426, 2.039, 1.306, 0.034)
  box(glass, 0, 2.15, -5.455, 1.886, 1.08, 0.01)
  for (const s of sides) {
    box(silver, 0, 0.653, s * 5.452, 0.47, 0.128, 0.04)
    box(black, s * 1.232, 1.981, 0, 0.017, 1.474, 10.418)
    box(silver, s * 1.235, 1.211, 0, 0.015, 0.04, 10.376)
    box(black, s * 1.26, 2.46, 5.304, 0.609, 0.065, 0.089)
    box(rubber, s * 1.538, 2.21, 5.311, 0.171, 0.54, 0.206)
    for (let j = 0; j < 8; j++) {
      const z = (j - 3.5) * 1.291
      if (s === -1 && [0, 3, 7].includes(j)) {
        box(black, s * 1.241, 1.523, z, 0.02, 2.362, 1.248)
        for (const t of sides) {
          box(glass, s * 1.258, 1.583, z + t * 0.299, 0.023, 1.881, 0.528)
          box(0x748692, s * 1.273, 2.377, z + t * 0.299, 0.015, 0.133, 0.527)
        }
      } else {
        box(glass, s * 1.252, 1.947, z, 0.026, 1.21, 1.228)
        box(0x60808f, s * 1.272, 2.418, z, 0.012, 0.196, 1.223)
      }
    }
    for (const z of [-3.24, 3.24]) {
      const pt = (x, r, t) => [s * x, 0.483 + r * Math.cos(t), z + r * Math.sin(t)]
      for (let i = 0; i < 14; i++) {
        const a = (i * tau) / 14,
          b = ((i + 1) * tau) / 14
        face(rubber, pt(1.261, 0.477, a), pt(1.261, 0.477, b), pt(1.002, 0.477, b), pt(1.002, 0.477, a))
        face(rubber, pt(1.262, 0.478, a), pt(1.262, 0.478, b), pt(1.262, 0.268, b), pt(1.262, 0.268, a))
        face(silver, pt(1.263, 0.27, a), pt(1.263, 0.27, b), pt(1.263, 0.116, b), pt(1.263, 0.116, a))
        face(0x535861, pt(1.263, 0.12, a), pt(1.263, 0.12, b), pt(1.263, 0, 0))
      }
    }
  }
  // Amber destination panel. No fabricated route number.
  for (let j = 0; j < 15; j++) {
    if (j === 4 || j === 9) continue
    box(0xffac37, (j - 7) * 0.075, 2.754, 5.46, 0.052, j % 3 === 1 ? 0.076 : 0.104, 0.015)
  }
}
export function lamps(_, face, box) {
  for (const s of sides) {
    box(0xfff1ce, s * 0.548, 0.714, 2.204, 0.242, 0.087, 0.016)
    box(0xff2822, s * 0.575, 0.723, -2.204, 0.192, 0.064, 0.022)
  }
}
// All articulated parts pivot around their proximal joint in the vertical pose.
const white = 0xffffff
export function jacket(loft, face, box) {
  loft(
    white,
    [-0.067, 0.185, -0.121, 0.126, 0.053],
    [0.168, 0.161, -0.112, 0.119, 0.049],
    [0.386, 0.198, -0.116, 0.142, 0.052],
    [0.489, 0.204, -0.098, 0.119, 0.063],
    [0.556, 0.086, -0.091, 0.085, 0.04],
  )
  loft(0xd4d6d4, [0.476, 0.106, -0.114, 0.134, 0.046], [0.571, 0.099, -0.087, 0.116, 0.039])
  face(0x99999a, [-0.079, 0.502, 0.136], [0.079, 0.502, 0.136], [0.012, 0.317, 0.146])
  box(0xa6a5a6, 0, 0.166, 0.135, 0.012, 0.407, 0.021)
  for (const s of sides) {
    face(
      0xa1a2a3,
      [s * 0.138, 0.176, 0.121],
      [s * 0.134, 0.161, 0.084],
      [s * 0.074, 0.064, 0.136],
      [s * 0.068, 0.063, 0.136],
    )
  }
}
export function backpack(loft, face, box) {
  loft(
    white,
    [0.026, 0.134, -0.253, -0.068, 0.032],
    [0.202, 0.159, -0.283, -0.06, 0.042],
    [0.408, 0.129, -0.241, -0.061, 0.037],
    [0.474, 0.086, -0.197, -0.067, 0.024],
  )
  box(0xd8d7ce, 0, 0.154, -0.282, 0.214, 0.117, 0.042)
  for (const s of sides) {
    face(
      0xd2d2d2,
      [s * 0.128, 0.166, 0.107],
      [s * 0.159, 0.166, 0.084],
      [s * 0.17, 0.412, 0.13],
      [s * 0.124, 0.412, 0.156],
    )
    face(
      white,
      [s * 0.124, 0.412, 0.156],
      [s * 0.17, 0.412, 0.13],
      [s * 0.159, 0.541, 0.04],
      [s * 0.121, 0.546, 0.069],
    )
    box(white, s * 0.134, 0.516, -0.029, 0.047, 0.052, 0.173)
  }
}
export function portrait(style) {
  return (loft, face, box) => {
    const hair = [0x38271f, 0x684235, 0xb78b5c, 0x735b53][style]
    loft(0xe7ab88, [-0.071, 0.059, -0.039, 0.077, 0.022], [0.049, 0.065, -0.058, 0.088, 0.024])
    loft(
      0xf7bc96,
      [0, 0.039, 0.037, 0.125, 0.018],
      [0.044, 0.071, -0.046, 0.13, 0.022],
      [0.121, 0.087, -0.076, 0.129, 0.034],
      [0.196, 0.082, -0.054, 0.122, 0.039],
      [0.231, 0.053, -0.031, 0.084, 0.021],
    )
    loft(
      hair,
      [0.148, 0.092, -0.09, 0.138, 0.035],
      [0.201, 0.092, -0.078, 0.138, 0.029],
      [0.253, 0.057, -0.043, 0.102, 0.032],
      [0.259, 0.032, -0.022, 0.068, 0.018],
    )
    const bottom = style === 1 ? -0.112 : style === 2 ? -0.04 : 0.06
    loft(
      hair,
      [bottom, style === 1 ? 0.099 : 0.074, -0.099, 0.003, 0.027],
      [0.129, 0.093, -0.095, 0.016, 0.026],
      [0.179, 0.097, -0.092, 0.064, 0.042],
    )
    if (style === 3) {
      loft(
        0x39485d,
        [0.148, 0.098, -0.087, 0.139, 0.036],
        [0.219, 0.094, -0.074, 0.132, 0.037],
        [0.251, 0.053, -0.03, 0.097, 0.028],
      )
      box(0x344153, 0, 0.16, 0.152, 0.166, 0.014, 0.095)
    }
    for (const s of sides) {
      box(0xdf9775, s * 0.084, 0.086, 0.017, 0.023, 0.049, 0.033)
      box(hair, s * 0.083, 0.128, 0.048, 0.018, 0.062, 0.056)
      box(0x6c4939, s * 0.038, 0.131, 0.132, 0.044, 0.007, 0.004)
      box(0xffead7, s * 0.036, 0.111, 0.131, 0.032, 0.011, 0.005)
      box(0x433830, s * 0.034, 0.111, 0.135, 0.011, 0.012, 0.003)
      face(0xe4a17c, [0, 0.129, 0.13], [s * 0.015, 0.074, 0.131], [0, 0.068, 0.156])
    }
    face(0xb7725a, [-0.015, 0.074, 0.131], [0.015, 0.074, 0.131], [0, 0.068, 0.156])
    box(0xad5d51, 0, 0.038, 0.131, 0.042, 0.007, 0.003)
  }
}
export function sleeve(loft) {
  loft(
    white,
    [-0.301, 0.059, -0.055, 0.069, 0.031],
    [-0.143, 0.066, -0.068, 0.068, 0.036],
    [0.003, 0.071, -0.067, 0.078, 0.038],
    [0.042, 0.046, -0.042, 0.048, 0.022],
  )
}
export function cuff(loft) {
  loft(
    white,
    [-0.237, 0.043, -0.032, 0.046, 0.021],
    [-0.18, 0.05, -0.04, 0.049, 0.023],
    [-0.076, 0.059, -0.054, 0.061, 0.029],
    [0.012, 0.058, -0.053, 0.066, 0.029],
  )
  loft(0xb8b7b8, [-0.251, 0.043, -0.032, 0.046, 0.021], [-0.229, 0.044, -0.034, 0.046, 0.021])
}
export function hand(loft) {
  loft(
    0xefae88,
    [-0.107, 0.027, -0.027, 0.054, 0.018],
    [-0.036, 0.031, -0.028, 0.056, 0.018],
    [0.01, 0.028, -0.027, 0.033, 0.014],
  )
}
export function thigh(loft) {
  loft(0xc3c4c7, [-0.393, 0.065, -0.058, 0.074, 0.026], [-0.342, 0.071, -0.057, 0.079, 0.028])
  loft(
    white,
    [-0.343, 0.071, -0.057, 0.079, 0.028],
    [-0.092, 0.091, -0.103, 0.099, 0.043],
    [0.04, 0.084, -0.116, 0.12, 0.056],
  )
}
export function calf(loft) {
  loft(
    white,
    [-0.398, 0.053, -0.056, 0.046, 0.026],
    [-0.17, 0.065, -0.079, 0.046, 0.029],
    [0.018, 0.064, -0.063, 0.072, 0.026],
  )
}
export function shoe(loft) {
  loft(0xe3e2dc, [-0.083, 0.058, -0.075, 0.174, 0.029], [-0.061, 0.061, -0.077, 0.18, 0.029])
  loft(
    0x332d2e,
    [-0.061, 0.061, -0.078, 0.18, 0.03],
    [-0.034, 0.061, -0.074, 0.181, 0.024],
    [0.015, 0.054, -0.069, 0.059, 0.024],
  )
}

// Cast figures on the four corners of each tower. Sections are measured from
// the top of the metal shoe plate, not from ground. See docs/gates09.md.
const tau = Math.PI * 2
const coat = 0x575857,
  edge = 0x716e65,
  dark = 0x383b39,
  skin = 0x736f62,
  hair = 0x454540
const both = [-1, 1]

// Horizontal rings offset along the centreline, optionally fluted for folds.
function shape(g, colour, n, sections, pleat = 0) {
  let prev
  for (const [y, x, z, w, d] of sections) {
    const row = Array.from({ length: n }, (_, i) => {
      const a = (tau * (i + 0.5)) / n,
        r = i % 2 ? 1 - pleat : 1
      return [x + r * w * Math.sin(a), y, z + r * d * Math.cos(a)]
    })
    if (!prev) g.face(colour, ...[...row].reverse())
    else
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        g.face(colour, prev[i], prev[j], row[j], row[i])
      }
    prev = row
  }
  g.face(colour, ...prev)
}

// The forearm can be level. Align its section with the elbow-wrist vector.
function rod(g, colour, p, q, w, v = w, n = 6) {
  const [dx, dy, dz] = q.map((a, i) => a - p[i])
  const s = Math.hypot(dx, dy),
    len = Math.hypot(s, dz)
  const u = s ? [dy / s, -dx / s, 0] : [1, 0, 0],
    b = s ? [(-u[1] * dz) / len, (u[0] * dz) / len, -s / len] : [0, Math.sign(dz), 0]
  const ring = (xyz, r) =>
    Array.from({ length: n }, (_, i) =>
      xyz.map((a, k) => a + r * (u[k] * Math.cos((i * tau) / n) + b[k] * Math.sin((i * tau) / n))),
    )
  const a = ring(p, w),
    z = ring(q, v)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    g.face(colour, a[i], a[j], z[j], z[i])
  }
  g.face(colour, ...a.reverse())
  g.face(colour, ...z)
}
function head(g, kind) {
  shape(g, skin, 9, [
    [2.32, 0, 0, 0.112, 0.12],
    [2.47, 0.004, 0, 0.104, 0.109],
    [2.51, 0.011, 0.065, 0.115, 0.145],
    [2.66, 0, 0.05, 0.169, 0.18],
    [2.78, -0.007, 0.027, 0.155, 0.166],
    [2.85, 0, 0, 0.112, 0.148],
  ])
  const tip = [0, 2.604, 0.252],
    bridge = [0, 2.703, 0.201]
  const left = [-0.041, 2.604, 0.188],
    right = [0.041, 2.604, 0.188]
  g.face(skin, left, tip, bridge)
  g.face(edge, bridge, tip, right)
  g.face(hair, left, right, tip)
  g.bar(hair, -0.044, 2.565, 0.045, 2.565, 0.202, 0.011, 0.012)
  for (const s of both) {
    const inner = [s * 0.025, 2.683, 0.214],
      outer = [s * 0.119, 2.675, 0.147],
      brow = [s * 0.058, 2.696, 0.225]
    const arc = [inner, [s * 0.057, 2.653, 0.223], outer, [s * 0.093, 2.707, 0.168]]
    if (s < 0) arc.reverse()
    for (let i = 0; i < 4; i++) g.face(i === 0 ? hair : skin, arc[i], arc[(i + 1) % 4], brow)
    rod(g, hair, [s * 0.033, 2.655, 0.215], [s * 0.089, 2.657, 0.191], 0.008, 0.007, 5)
    g.bar(skin, s * 0.156, 2.646, s * 0.154, 2.579, 0.023, 0.043, 0.064)
  }
  shape(g, hair, 8, [
    [2.61, 0, -0.059, 0.172, 0.126],
    [2.76, 0, 0, 0.188, 0.188],
    [2.83, 0.001, 0.014, 0.163, 0.167],
    [2.88, 0.03, 0.021, 0.086, 0.077],
  ])
  if (kind === 1) {
    shape(g, coat, 8, [
      [2.765, 0, 0.018, 0.184, 0.19],
      [2.87, 0, 0.01, 0.172, 0.185],
      [2.932, 0, 0.022, 0.048, 0.168],
    ])
    g.disk(edge, 0, 2.846, 0.207, 0.03, 0.03, 6)
  } else if (kind === 2) {
    shape(g, edge, 8, [
      [2.693, 0, -0.021, 0.198, 0.212],
      [2.823, -0.01, 0.016, 0.22, 0.214],
      [2.917, -0.026, 0.009, 0.13, 0.164],
    ])
    shape(g, coat, 7, [
      [2.347, 0, -0.142, 0.174, 0.084],
      [2.648, 0, -0.114, 0.182, 0.115],
      [2.75, 0, -0.061, 0.165, 0.148],
    ])
  } else if (kind === 0) {
    shape(g, hair, 8, [
      [2.498, 0, -0.134, 0.092, 0.096],
      [2.584, 0, -0.157, 0.16, 0.122],
      [2.74, 0, -0.128, 0.137, 0.115],
    ])
  } else {
    shape(g, hair, 9, [
      [2.753, 0.022, 0.118, 0.113, 0.084],
      [2.811, 0.006, 0.1, 0.146, 0.103],
      [2.857, -0.031, 0.073, 0.126, 0.095],
      [2.879, -0.034, 0.052, 0.077, 0.057],
    ])
  }
}

export function gateFigure(base, kind) {
  const g = base.child(0, 26.37, 0)
  const farmer = kind === 0,
    soldier = kind === 1,
    partisan = kind === 2,
    engineer = kind === 3
  for (const s of both) {
    const x = s * (farmer ? 0.123 : 0.165),
      z = s * 0.099
    shape(g, dark, 7, [
      [0, x, z + 0.053, 0.121, 0.223],
      [0.079, x, z + 0.065, 0.131, 0.225],
      [0.159, x, z, 0.11, 0.122],
    ])
    shape(g, coat, 7, [
      [0.104, x, z, 0.102, 0.115],
      [0.568, x + 0.015, z, 0.131, 0.139],
      [0.69, x, z, 0.127, 0.151],
    ])
    if (!farmer) {
      if (!engineer)
        shape(g, dark, 7, [
          [0.52, x, z, 0.141, 0.155],
          [0.634, x, z, 0.149, 0.156],
        ])
      shape(g, coat, 7, [
        [engineer ? 0.129 : 0.6, x, z, 0.144, 0.154],
        [0.801, x, z, 0.166, 0.179],
        [1.411, s * 0.128, 0, 0.203, 0.208],
      ])
    }
  }
  const hem = farmer ? 0.188 : partisan ? 0.787 : 1.182
  if (farmer || partisan)
    shape(
      g,
      coat,
      16,
      [
        [hem, 0.013, 0, 0.396, 0.322],
        [1.24, 0, -0.017, 0.353, 0.283],
        [1.63, 0.026, 0, 0.289, 0.232],
      ],
      0.115,
    )
  shape(g, coat, 10, [
    [farmer ? 1.5 : hem, 0, 0, farmer ? 0.302 : 0.387, 0.269],
    [1.573, 0.014, -0.027, 0.324, 0.244],
    [1.833, 0.019, -0.037, 0.301, 0.219],
    [2.118, 0, 0.009, farmer ? 0.334 : 0.414, 0.261],
    [2.295, 0, 0, 0.398, 0.209],
    [2.38, 0.001, -0.026, 0.215, 0.163],
  ])
  if (!engineer) {
    shape(g, dark, 10, [
      [1.69, 0.014, -0.018, 0.327, 0.251],
      [1.782, 0.012, -0.016, 0.325, 0.245],
    ])
    g.box(edge, 0, 1.738, 0.231, 0.102, 0.092, 0.033)
  }
  if (soldier) {
    shape(g, hair, 11, [
      [0.525, 0, -0.219, 0.516, 0.213],
      [1.36, 0, -0.183, 0.452, 0.219],
      [2.297, 0, -0.12, 0.442, 0.164],
      [2.393, 0, -0.051, 0.288, 0.175],
    ])
    for (const s of both) {
      g.front(edge, s * 0.19, 2.022, 0.249, 0.162, 0.111)
      g.front(coat, s * 0.19, 1.97, 0.261, 0.155, 0.068)
    }
  }
  if (engineer || partisan) {
    shape(g, edge, 10, [
      [2.296, 0, 0, 0.225, 0.163],
      [2.435, 0, -0.028, 0.179, 0.156],
    ])
    for (const s of both) {
      g.face(edge, [0, 2.002, 0.286], [s * 0.18, 2.345, 0.15], [s * 0.254, 2.309, 0.185])
      g.face(edge, [0, 2.002, 0.286], [s * 0.254, 2.309, 0.185], [s * 0.18, 2.345, 0.15])
      if (engineer) g.bar(edge, s * 0.111, 1.167, s * 0.032, 2.078, 0.25, 0.035)
    }
  }
  for (let i = 0; i < 4; i++) g.disk(edge, 0, 1.813 + i * 0.107, 0.26, 0.022, 0.022, 6)
  const poses = [
    [
      [
        [-0.505, 1.85, -0.021],
        [-0.32, 1.619, 0.061],
      ],
      [
        [0.45, 1.87, -0.019],
        [0.423, 1.62, 0.14],
      ],
    ],
    [
      [
        [-0.514, 1.868, 0.076],
        [-0.348, 1.763, 0.325],
      ],
      [
        [0.491, 1.889, 0.02],
        [0.504, 1.453, 0.11],
      ],
    ],
    [
      [
        [-0.432, 1.838, 0.059],
        [-0.281, 2.092, 0.257],
      ],
      [
        [0.477, 1.845, 0.04],
        [0.404, 1.494, 0.19],
      ],
    ],
    [
      [
        [-0.514, 1.812, 0.022],
        [-0.455, 1.499, 0.201],
      ],
      [
        [0.515, 1.913, 0.045],
        [0.31, 2.058, 0.263],
      ],
    ],
  ][kind]
  for (const s of both) {
    const [elbow, wrist] = poses[s === 1 ? 1 : 0]
    rod(g, coat, [s * 0.302, 2.234, 0], elbow, 0.146, 0.116)
    rod(g, coat, elbow, wrist, 0.119, 0.096)
    const [x, y, z] = wrist
    shape(g, skin, 6, [
      [y - 0.12, x, z, 0.066, 0.065],
      [y - 0.03, x, z + 0.031, 0.084, 0.11],
      [y + 0.075, x, z, 0.073, 0.079],
    ])
  }
  if (farmer) {
    for (let j = -2; j <= 2; j++) {
      const end = [0.459 + j * 0.074, 2.011 - Math.abs(j) * 0.052, 0.18 + (j % 2) * 0.057]
      rod(g, edge, [0.441, 1.06, 0.172], end, 0.035, 0.062, 5)
      rod(g, edge, end, [end[0] + j * 0.024, end[1] + 0.163, end[2]], 0.069, 0.013, 5)
    }
    g.bar(hair, 0.327, 1.738, 0.55, 1.738, 0.243, 0.063, 0.093)
  }
  if (soldier) {
    rod(g, dark, [-0.24, 0.03, 0.283], [-0.371, 2.358, 0.326], 0.068, 0.043)
    rod(g, edge, [-0.366, 2.315, 0.326], [-0.406, 3.055, 0.338], 0.026, 0.011)
    g.bar(hair, -0.244, 0.112, -0.285, 0.754, 0.304, 0.145, 0.113)
  }
  if (partisan) {
    g.bar(dark, -0.285, 2.28, 0.336, 1.551, 0.264, 0.047, 0.047)
    rod(g, hair, [-0.634, 1.098, -0.174], [0.312, 2.367, -0.181], 0.081, 0.036)
  }
  if (engineer) {
    g.box(hair, -0.404, 1.25, 0.193, 0.373, 0.391, 0.109)
    rod(g, edge, [-0.609, 1.405, 0.289], [-0.257, 1.481, 0.283], 0.059, 0.059)
    g.box(edge, 0.172, 2.052, 0.265, 0.144, 0.038, 0.012)
  }
  head(g, kind)
}

// Points on the vertical dial are in metres from the hub. The two open
// hands are static, as in the original views of the square.
export function dialHands(g) {
  const brass = 0xe9c380
  for (const [a, l, z] of [
    [2.59, 1.19, 0.65],
    [0.539, 1.697, 0.713],
  ]) {
    const c = Math.cos(a),
      s = Math.sin(a)
    for (const side of both) {
      const elbow = [0.73 * l * c - side * s * 0.071, 0.73 * l * s + side * c * 0.071]
      g.bar(brass, -0.275 * c, -0.275 * s, ...elbow, z, 0.037, 0.043)
      g.bar(brass, ...elbow, l * c, l * s, z, 0.044, 0.043)
    }
  }
  g.disk(0x92774f, 0, 0, 0.748, 0.131, 0.131, 14)
  g.disk(brass, 0, 0, 0.765, 0.097, 0.097, 12)
  g.disk(0x3d3833, 0, 0, 0.774, 0.033, 0.033, 8)
}

function star(g, x, y, z, r, colour) {
  const pt = (i) => [
    x + r * (i % 2 ? 0.44 : 1) * Math.sin((i * tau) / 10),
    y + r * (i % 2 ? 0.44 : 1) * Math.cos((i * tau) / 10),
    z,
  ]
  for (let i = 0; i < 10; i++) g.face(colour, pt(i + 1), pt(i), [x, y, z + r * 0.31])
}
export function attic(g) {
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.452
    g.disk(0xbfa582, x, 43.036, 0.619, 0.5, 0.5, 14)
    g.disk(0xe8d6b8, x, 43.036, 0.635, 0.446, 0.446, 14)
    star(g, x, 43.036, 0.658, 0.423, 0xc8b091)
  }
  for (const side of both) {
    for (let j = 0; j < 8; j++) {
      const y = 38.6 + j * 0.426
      g.bar(0x6e6862, side * 4.2, y, side * 4.77, y + 0.062, -0.082, 0.069, 0.128)
      g.bar(0xa59f93, side * 4.62, y + 0.15, side * 4.85, y + 0.028, 0.003, 0.132, 0.202)
    }
    for (let j = 0; j < 4; j++) {
      const y = 38.74 + j * 0.57
      g.front(0xcdba9f, side * 3.233, y, 0.312, 1.674, 0.019)
    }
  }
}

export function gateArms(g) {
  const base = 0x292e32,
    steel = 0x4e5557,
    trim = 0x6d7271,
    face = 0x5d6466
  g.disk(base, 0, 0, 0.497, 2.12, 2.12, 48)
  g.disk(0x393e41, 0, 0, 0.516, 2.025, 2.025, 48)
  for (let j = 0; j <= 24; j++) {
    const a = (tau * j) / 48
    const x = Math.cos(a),
      y = Math.sin(a)
    g.bar(steel, 0.481 * x, -0.91 + 0.44 * y, 0.989 * x, -0.91 + 0.946 * y, 0.543, 0.037)
  }
  // A field of sunbeams. Lower half of sun hidden by the scroll.
  g.disk(face, 0, -0.903, 0.566, 0.464, 0.42, 24)
  g.disk(trim, 0, -0.899, 0.579, 0.402, 0.386, 24)
  for (let i = 0; i < 14; i++) {
    const a = (tau * (i - 6.5)) / 58
    g.bar(
      steel,
      Math.sin(a) * 0.34,
      1.38 - Math.cos(a) * 0.204,
      Math.sin(a) * 1.46,
      1.38 - Math.cos(a) * 1.403,
      0.543,
      0.027,
    )
  }
  for (const side of both) {
    for (let i = 0; i < 5; i++) {
      const y = -0.56 - 0.091 * i
      g.bar(steel, side * 0.511, y, side * 0.974, y + 0.273, 0.561, 0.038)
    }
    // Three bent ears of grain on each side, each seed a ridged lozenge.
    for (let j = 0; j < 3; j++) {
      const r = 1.293 + 0.237 * j
      for (let i = 0; i < 9; i++) {
        const a = 0.32 + (i + j * 0.32) * 0.119,
          c = Math.cos(a),
          s = Math.sin(a)
        const x = r * s * side,
          y = r * c
        const pt = (u, v, z) => [x + side * (u * c + v * s), y - u * s + v * c, z]
        const mid = pt(0, 0, 0.7)
        const rim = [pt(-0.163, 0, 0.597), pt(0, 0.108, 0.586), pt(0.143, 0, 0.594), pt(0, -0.095, 0.59)]
        if (side > 0) rim.reverse()
        for (let k = 0; k < 4; k++) g.face(j % 2 ? steel : face, rim[k], rim[(k + 1) % 4], mid)
      }
    }
    // Each ribbon wraps towards the viewer along a curved strip.
    for (let j = 0; j < 3; j++) {
      const at = (i, dy) => {
        const a = 0.26 - j * 0.43 + i * 0.054
        const r = 1.065 + (0.115 - 0.015 * j) * i
        return [
          side * r * Math.cos(a),
          r * Math.sin(a) - (0.136 - 0.021 * j) * i + dy,
          0.68 + 0.114 * Math.sin((i * tau) / 14),
        ]
      }
      for (let i = 0; i < 7; i++) {
        const points = [at(i, -0.245), at(i + 1, -0.245), at(i + 1, 0.245), at(i, 0.245)]
        g.face(j === 1 ? steel : face, ...(side < 0 ? points.reverse() : points))
      }
    }
  }
  star(g, 0, 1.58, 0.713, 0.345, trim)
  // Raised hammer and sickle.
  g.bar(trim, 0.643, -0.268, -0.339, 0.696, 0.713, 0.145, 0.101)
  g.bar(trim, -0.6, 0.415, -0.074, 0.938, 0.72, 0.256, 0.112)
  g.bar(face, -0.36, 0.625, -0.287, 0.685, 0.769, 0.172)
  const arc = (i, r, z) => {
    const a = 2.95 + i * 0.233
    return [r * Math.cos(a) - 0.114, r * Math.sin(a) + 0.485, z]
  }
  for (let i = 0; i < 21; i++) {
    const r = 0.777 + 0.058 * Math.sin(i * 0.15),
      s = 0.777 + 0.058 * Math.sin((i + 1) * 0.15)
    const d = 0.17 * Math.sin(0.149 * (i + 1)) + 0.019,
      f = 0.17 * Math.sin(0.149 * (i + 2)) + 0.019
    g.face(trim, arc(i, r, 0.831), arc(i + 1, s, 0.831), arc(i + 1, s - f, 0.831), arc(i, r - d, 0.831))
    g.face(steel, arc(i, r, 0.831), arc(i, r, 0.751), arc(i + 1, s, 0.751), arc(i + 1, s, 0.831))
  }
  g.bar(trim, -0.601, 0.031, -0.978, -0.283, 0.84, 0.121, 0.094)
  // Curved lower scroll and block letters БССР.
  const point = (x, y, z) => [x, y - 0.283 * x * x, z]
  for (let i = 0; i < 12; i++) {
    const x = (i - 6) * 0.138,
      y = x + 0.138
    g.face(
      face,
      point(x, -1.428, 0.795),
      point(y, -1.428, 0.795),
      point(y, -0.87, 0.795),
      point(x, -0.87, 0.795),
    )
    g.face(
      trim,
      point(x, -1.425, 0.807),
      point(y, -1.425, 0.807),
      point(y, -1.389, 0.807),
      point(x, -1.389, 0.807),
    )
  }
  const glyphs = [
    ['0020', '0004', '0424', '2224', '2202'],
    ['2000', '0004', '0424'],
    ['2000', '0004', '0424'],
    ['0004', '0020', '2022', '2202'],
  ]
  for (let i = 0; i < 4; i++)
    for (const [a, b, c, d] of glyphs[i]) {
      const x = (i - 1.5) * 0.309 - 0.08
      const [x1, y1] = point(x + a * 0.08, -0.995 - b * 0.071, 0),
        [x2, y2] = point(x + c * 0.08, -0.995 - d * 0.071, 0)
      g.bar(base, x1, y1, x2, y2, 0.823, 0.048, 0.041)
    }
}

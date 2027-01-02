import * as T from 'three'

// Metres, ground at y=0, front elevation facing +Z. See architecture.md for survey sources.
// Geometry is shared. Clone before baking a mesh transform into its geometry.
const sides = [-1, 1],
  pi = Math.PI
const bone = 0xeae8df,
  chalk = 0xf7f8f6,
  ivory = 0xf1e3d4,
  shadow = 0xc5b8a4
const stone = 0x91877e,
  slate = 0x443f41,
  patina = 0x377f6a,
  tile = 0x984d3f
const iron = 0x282730,
  gold = 0xd8a14c,
  pane = 0x38474e,
  oak = 0x673d30
const cube = new T.BoxGeometry()
const sphere = new T.SphereGeometry(1, 12, 8)
const materials = new Map()

function part(parent, x = 0, z = 0, angle = 0) {
  const g = new T.Group()
  g.position.set(x, 0, z)
  g.rotation.y = angle
  parent.add(g)
  return g
}
function mesh(g, geometry, color, x, y, z, w = 1, h = 1, d = 1) {
  if (!materials.has(color))
    materials.set(
      color,
      new T.MeshStandardMaterial({
        color,
        roughness: color === gold ? 0.36 : color === pane ? 0.18 : 0.84,
        metalness: color === gold ? 0.38 : 0,
      }),
    )
  const m = new T.Mesh(geometry, materials.get(color))
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  g.add(m)
  return m
}
function box(g, c, x, y, z, w, h, d) {
  return mesh(g, cube, c, x, y, z, w, h, d)
}
function ball(g, c, x, y, z, r) {
  return mesh(g, sphere, c, x, y, z, r, r, r)
}
function drum(g, c, x, y, z, r, h, rt = r, n = 16) {
  return mesh(g, new T.CylinderGeometry(rt, r, h, n), c, x, y, z)
}
function disc(g, c, x, y, z, r) {
  drum(g, c, x, y, z, r, 0.06, r, 24).rotation.x = pi / 2
}
function lathe(g, c, x, y, z, profile) {
  const curve = profile.map(([r, h]) => new T.Vector2(r, h))
  return mesh(g, new T.LatheGeometry(curve, 20), c, x, y, z)
}
// Extrude a section in the XY plane. Indexed attributes also work in merged scenes.
function relief(g, c, x, y, z, points, depth) {
  const shape = new T.Shape(points.map((p) => new T.Vector2(...p)))
  const geo = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
  return mesh(g, geo, c, x, y, z - depth / 2)
}
function beam(g, c, x1, y1, x2, y2, z, h, d) {
  const b = box(g, c, (x1 + x2) / 2, (y1 + y2) / 2, z, Math.hypot(x2 - x1, y2 - y1), h, d)
  b.rotation.z = Math.atan2(y2 - y1, x2 - x1)
  return b
}
function gable(g, c, x, y, z, w, h, d) {
  relief(
    g,
    c,
    x,
    y,
    z,
    [
      [-w / 2, 0],
      [0, h],
      [w / 2, 0],
    ],
    d,
  )
  for (const s of sides) beam(g, c, x + (s * w) / 2, y, x, y + h, z, 0.14, d + 0.08)
}
function cornice(g, x, y, z, w, d, c = chalk, top = stone) {
  box(g, c, x, y - 0.23, z, w + 0.26, 0.3, d + 0.26)
  box(g, c, x, y - 0.05, z, w + 0.55, 0.16, d + 0.55)
  box(g, top, x, y + 0.055, z, w + 0.61, 0.06, d + 0.61)
}
// Base at y. Each concentric layer has a small projected reveal.
function arch(g, c, x, y, z, w, h, rise = w * 0.5, d = 0.08) {
  const outline = [
    [-w / 2, 0],
    [w / 2, 0],
  ]
  for (let i = 0; i <= 12; i++)
    outline.push([(Math.cos((i * pi) / 12) * w) / 2, h - rise + rise * Math.sin((i * pi) / 12)])
  relief(g, c, x, y, z, outline, d)
}
function light(g, x, y, z, w, h, round = 0.26, trim = chalk, glass = pane, grid = true) {
  if (round) {
    arch(g, shadow, x, y - 0.07, z + 0.05, w + 0.39, h + 0.32, w * round + 0.19, 0.13)
    arch(g, trim, x, y - 0.05, z + 0.11, w + 0.28, h + 0.22, w * round + 0.13, 0.1)
    arch(g, glass, x, y, z + 0.16, w, h, w * round, 0.055)
  } else {
    box(g, trim, x, y + h / 2, z + 0.07, w + 0.24, h + 0.24, 0.19)
    box(g, glass, x, y + h / 2, z + 0.18, w, h, 0.05)
  }
  box(g, trim, x, y - 0.075, z + 0.17, w + 0.5, 0.16, 0.4)
  if (!grid) return
  if (glass === oak) {
    // Framed double door with lower and upper raised panels.
    const jamb = w / 2,
      panel = (h - round * w - 0.09) / 2
    for (const s of sides) {
      for (const j of [0, 1]) {
        box(
          g,
          0x412620,
          x + (s * jamb) / 2,
          y + panel * (0.5 + j),
          z + 0.202,
          jamb - 0.15,
          panel - 0.15,
          0.046,
        )
        box(
          g,
          oak,
          x + (s * jamb) / 2,
          y + panel * (0.5 + j),
          z + 0.232,
          jamb - 0.23,
          panel - 0.26,
          0.061,
        )
      }
      box(g, gold, x + s * 0.13, y + 1.22, z + 0.282, 0.054, 0.33, 0.061)
    }
    box(g, 0x3c2720, x, y + panel, z + 0.223, 0.041, 2 * panel, 0.06)
    if (round) box(g, 0x422b29, x, y + 2 * panel, z + 0.223, w, 0.095, 0.09)
    return
  }
  const col = shadow
  const cols = w > 2 ? 3 : 2,
    rows = Math.max(2, Math.round(h / 0.78))
  for (let i = 1; i < cols; i++)
    box(g, col, x + w * (i / cols - 0.5), y + h * 0.48, z + 0.208, 0.052, h * 0.96, 0.064)
  for (let i = 1; i < rows; i++) box(g, col, x, y + (h * i) / rows, z + 0.2, w, 0.046, 0.057)
}
function column(g, x, z, y, h, r, c = chalk) {
  const a = 1.36 * r
  drum(g, c, x, y + h / 2, z, r, h - 0.74 * r, r * 0.84)
  for (const s of sides) {
    const end = y + (s > 0 ? h : 0)
    box(g, c, x, end - s * 0.18 * r, z, 2 * a, 0.36 * r, 2 * a)
    drum(g, c, x, end - s * 0.48 * r, z, r * 1.22, 0.27 * r)
    drum(g, c, x, end - s * 0.8 * r, z, r * 1.06, 0.16 * r)
  }
}
function rail(g, w, z, y, h, c = bone) {
  box(g, c, 0, y + h, z, w, 0.115, 0.17)
  box(g, c, 0, y, z, w, 0.12, 0.17)
  const n = Math.ceil(w / 0.31)
  for (let i = 0; i <= n; i++) {
    const t = i % 6 === 0 ? 0.135 : 0.069
    box(g, c, w * (i / n - 0.5), y + h / 2, z, t, h, t)
  }
}
function cross(g, x, y, z, h, c = iron) {
  ball(g, gold, x, y, z, 0.13 * h)
  box(g, c, x, y + h * 0.48, z, h * 0.06, h, h * 0.06)
  box(g, c, x, y + h * 0.68, z, h * 0.57, h * 0.063, h * 0.06)
  for (const s of sides) ball(g, c, x + s * h * 0.285, y + h * 0.68, z, h * 0.048)
}
function faceRing(g, x, z, fn) {
  for (let i = 0; i < 4; i++) fn(part(g, x, z, (i * pi) / 2), i)
}

function cityHall(g) {
  // Draw the fine metalwork in the same vertex-colour batch as the masonry.
  // One-sided strokes have no hidden geometry on the back of the clock.
  const stroke = new T.PlaneGeometry()
  const circle = new T.CircleGeometry(1, 24)
  const mark = (group, c, x, y, z, w, h, a = 0) => {
    mesh(group, stroke, c, x, y, z, w, h).rotation.z = a
  }
  const dot = (group, c, x, y, z, r) => mesh(group, circle, c, x, y, z, r, r)
  function clockFace(face) {
    const dial = part(face, 0, 3.22)
    dial.name = 'hall-clock'
    dial.position.y = 24.26
    mesh(dial, new T.RingGeometry(0.94, 1.11, 56), chalk, 0, 0, 0.025)
    disc(dial, slate, 0, 0, 0.04, 0.99)
    mesh(dial, new T.CircleGeometry(0.948, 56), chalk, 0, 0, 0.106)
    mesh(dial, new T.RingGeometry(0.901, 0.918, 56), stone, 0, 0, 0.115)
    mesh(dial, new T.RingGeometry(0.601, 0.62, 48), slate, 0, 0, 0.12)
    // Radial numerals, with 60 separate minute marks on the inner chapter ring.
    const labels = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for (let i = 0; i < 60; i++) {
      const a = (-i * pi) / 30
      mark(
        dial,
        iron,
        -0.565 * Math.sin(a),
        0.565 * Math.cos(a),
        0.121,
        i % 5 ? 0.012 : 0.026,
        i % 5 ? 0.036 : 0.064,
        a,
      )
      if (i % 5) continue
      const group = part(dial)
      group.rotation.z = a
      const word = labels[i / 5]
      let x = -[...word].reduce((n, c) => n + (c === 'I' ? 0.064 : 0.135), 0) / 2
      for (const c of word) {
        const width = c === 'I' ? 0.064 : 0.135
        x += width / 2
        if (c === 'I') mark(group, iron, x, 0.78, 0.124, 0.036, 0.224)
        else
          for (const s of sides)
            mark(
              group,
              iron,
              x + (c === 'V' ? s * 0.026 : 0),
              0.78,
              0.124,
              s > 0 ? 0.022 : 0.037,
              0.236,
              -s * 0.24,
            )
        x += width / 2
      }
      for (const y of [0.669, 0.891]) mark(group, slate, 0, y, 0.126, x * 2, 0.018)
    }
    // Fixed 10:10. Both hands share the same pivot and have counterweights.
    for (const [minutes, length, width, depth] of [[50 + 10 / 12, 0.54, 0.068, 0.16], [10, 0.78, 0.043, 0.21]]) {
      const angle = minutes * pi / 30
      const dx = Math.sin(angle), dy = Math.cos(angle)
      beam(dial, iron, -dx*0.152, -dy*0.152, dx*length, dy*length, depth, width, 0.024)
      dot(dial, iron, -dx*0.145, -dy*0.145, depth + 0.014, width)
      mesh(dial, new T.RingGeometry(0.056, 0.082, 12), iron,
        dx*length*0.69, dy*length*0.69, depth + 0.014)
    }
    dot(dial, gold, 0, 0, 0.25, 0.079)
    dot(dial, iron, 0, 0, 0.26, 0.035)
  }

  // Small heraldic relief, simplified from the photograph of the front elevation.
  function cityShield(face) {
    const crest = part(face, 0, 3.235)
    crest.position.y = 20.31
    crest.name = 'hall-crest'
    const shield = [
      [-0.71, 0.52],
      [-0.57, 0.73],
      [0, 0.8],
      [0.57, 0.73],
      [0.71, 0.52],
      [0.65, 0.29],
      [0.71, 0.14],
      [0.58, -0.45],
      [0.36, -0.68],
      [0, -0.81],
      [-0.36, -0.68],
      [-0.58, -0.45],
      [-0.71, 0.14],
      [-0.65, 0.29],
    ]
    relief(crest, gold, 0, 0, 0.048, shield, 0.1)
    relief(
      crest,
      0x46769c,
      0,
      0,
      0.11,
      shield.map(([x, y]) => [x * 0.925, y * 0.925]),
      0.04,
    )
    dot(crest, gold, 0, 0.35, 0.14, 0.153)
    dot(crest, 0xf0c096, 0, 0.34, 0.151, 0.086)
    relief(
      crest,
      0x263a74,
      0,
      0,
      0.171,
      [
        [-0.17, -0.49],
        [0.17, -0.49],
        [0.1, 0.21],
        [-0.1, 0.21],
      ],
      0.042,
    )
    relief(
      crest,
      0x963443,
      0,
      0,
      0.21,
      [
        [-0.2, -0.12],
        [-0.125, 0.21],
        [0, 0.26],
        [0.125, 0.21],
        [0.2, -0.12],
        [0, 0.065],
      ],
      0.025,
    )
    for (const s of sides) {
      dot(crest, gold, s * 0.37, 0.42, 0.14, 0.083)
      for (const u of sides) mark(crest, ivory, s * 0.37 + u * 0.098, 0.45, 0.16, 0.066, 0.19, -u * 0.94)
      dot(crest, gold, s * 0.398, 0.105, 0.15, 0.094)
      dot(crest, 0xf0c096, s * 0.398, 0.105, 0.16, 0.06)
      relief(
        crest,
        ivory,
        s * 0.398,
        0,
        0.166,
        [
          [0, 0.056],
          [s * 0.18, 0.23],
          [s * 0.13, -0.02],
          [0, -0.17],
          [s * 0.025, -0.28],
          [-s * 0.15, -0.36],
          [-s * 0.066, -0.14],
        ],
        0.026,
      )
    }
  }

  // Paired scrolls (volutes) at the heads of the Ionic columns.
  function ionic(group, x, z, y, h, r) {
    column(group, x, z, y, h, r)
    const cap = part(group, x, z + 1.36 * r)
    cap.name = 'ionic-capital'
    cap.position.y = y + h - 0.237
    for (const s of sides) {
      const mid = s * r
      dot(cap, stone, mid, 0, 0.008, 0.179)
      dot(cap, chalk, mid, 0, 0.026, 0.156)
      let px = mid,
        py = 0
      for (let k = 1; k <= 25; k++) {
        const a = (k * pi) / 7.5,
          dist = (0.14 * k) / 25
        const qx = mid + s * dist * Math.sin(a),
          qy = dist * Math.cos(a)
        mark(
          cap,
          stone,
          (px + qx) / 2,
          (py + qy) / 2,
          0.086,
          Math.hypot(px - qx, py - qy) + 0.007,
          0.016,
          Math.atan2(qy - py, qx - px),
        )
        px = qx
        py = qy
      }
    }
  }

  function balustrade(group, w, z, y, h, piers = false) {
    box(group, chalk, 0, y + h, z, w, 0.12, 0.22)
    box(group, stone, 0, y + h + 0.075, z, w, 0.036, 0.235)
    box(group, bone, 0, y, z, w, 0.12, 0.2)
    const profile = [
      [0.064, 0],
      [0.064, 0.14],
      [0.106, 0.26],
      [0.037, 0.74],
      [0.09, 0.98],
    ]
    const turned = new T.LatheGeometry(
      profile.map(([r, v]) => new T.Vector2(r, v * h)),
      5,
    )
    const n = piers ? 32 : Math.round(w / 0.33)
    for (let i = 0; i <= n; i++) {
      const x = w * (i / n - 0.5)
      if (piers && i % 8 === 0) {
        box(group, bone, x, y + h / 2, z, 0.46, h + 0.12, 0.44)
        box(group, chalk, x, y + h, z, 0.55, 0.16, 0.54)
        box(group, stone, x, y + h + 0.1, z, 0.56, 0.05, 0.56)
      } else mesh(group, turned, chalk, x, y, z)
    }
  }

  // Poster graphics are original, inspired by the paired displays in October 2026.
  function museumPoster(x) {
    const frame = part(g, x, 9.11)
    frame.name = 'hall-poster'
    // An arched opening in the wall behind each free-standing display.
    arch(frame, pane, 0, 0.24, -0.332, 1.62, 3.72, 0.81, 0.048)
    const fan = part(frame, 0, -0.273)
    fan.name = 'hall-fanlight'
    fan.position.y = 3.15
    for (let i = 0; i <= 10; i++) {
      const a = pi*i/10
      beam(fan, chalk, 0.31*Math.cos(a), 0.31*Math.sin(a),
        0.797*Math.cos(a), 0.797*Math.sin(a), 0, 0.028, 0.039)
      if (i > 0 && i < 10 && i % 2)
        mark(fan, ivory, 0.153*Math.cos(a), 0.153*Math.sin(a), 0.01, 0.31, 0.022, a)
    }
    for (const r of [0.31, 0.759])
      mesh(fan, new T.RingGeometry(r, r+0.035, 24, 1, 0, pi), chalk, 0, 0, 0.022)
    for (const sign of sides) {
      box(frame, iron, 0.733*sign, 1.68, -0.25, 0.071, 2.98, 0.09)
      box(frame, slate, 0.663*sign, 1.72, -0.019, 0.061, 2.71, 0.364)
    }
    box(frame, 0xe7dbbd, 0, 1.72, 0.172, 1.34, 2.72, 0.049)
    for (const s of sides) box(frame, slate, 0.694 * s, 1.73, 0.197, 0.042, 2.83, 0.054)
    for (const y of [0.325, 3.13]) box(frame, slate, 0, y, 0.2, 1.44, 0.065, 0.06)
    for (let i = 0; i < 4; i++)
      mark(frame, oak, 0, 2.847 - i * 0.11, 0.203, [0.99, 0.74, 0.38, 0.88][i], i ? 0.019 : 0.058)
    if (x < 0) {
      for (const s of sides)
        for (let i = 0; i < 3; i++) {
          const y = 0.78 + i * 0.597
          const c = [0x566787, 0xa25737, 0x923642][i]
          relief(
            frame,
            c,
            s * 0.319,
            y,
            0.213,
            [
              [-0.132, 0.143],
              [0.132, 0.143],
              [0.118, -0.08],
              [0, -0.16],
              [-0.118, -0.08],
            ],
            0.015,
          )
          dot(frame, gold, s * 0.319, y, 0.231, 0.08)
          mark(frame, slate, s * 0.319, y - 0.204, 0.205, 0.29, 0.02)
        }
    } else {
      dot(frame, oak, -0.228, 1.345, 0.212, 0.383)
      dot(frame, 0xc48a50, -0.228, 1.345, 0.22, 0.33)
      mesh(frame, new T.RingGeometry(0.195, 0.215, 24), oak, -0.228, 1.345, 0.23, 0.75, 1.69)
      mark(frame, oak, -0.228, 1.345, 0.239, 0.85, 0.045, -0.22)
      for (const s of sides) {
        mark(frame, oak, 0.378 + s * 0.1, 1.235, 0.232, 0.037, 1.44, 0.134 * s)
        mark(frame, oak, -0.228 + s * 0.16, 0.788, 0.229, 0.053, 0.44)
      }
      mark(frame, iron, 0.378, 1.977, 0.24, 0.49, 0.079, -0.27)
    }
  }
  // Window coordinates are measured on the face of the plaster. The outer
  // skin has actual holes, with a continuous core 24 cm behind it.
  function skin(face, width, height, openings) {
    const rect = (x, y, w, h) => [
      new T.Vector2(x - w/2, y), new T.Vector2(x + w/2, y),
      new T.Vector2(x + w/2, y + h), new T.Vector2(x - w/2, y + h),
    ]
    const plaster = new T.Shape(rect(0, 0, width, height))
    for (const [x, y, w, h, rows = 4] of openings) {
      plaster.holes.push(new T.Path(rect(x, y, w, h).reverse()))
      const bay = part(face, x)
      bay.position.y = y
      bay.name = rows === 0 ? 'hall-louvre' : 'hall-recess'
      const depth = 0.18
      for (const sign of sides) {
        mesh(bay, stroke, 0xb1a99c, sign*w/2, h/2, -depth/2, depth, h).rotation.y = -sign*pi/2
        mesh(bay, stroke, sign > 0 ? 0x887f72 : ivory, 0, h/2 + sign*h/2, -depth/2, w, depth).rotation.x = sign*pi/2
      }
      box(bay, rows ? pane : slate, 0, h/2, -depth - 0.012, w, h, 0.024).name = 'hall-glass'
      for (const sign of sides) {
        mark(bay, bone, sign*(w/2-0.034), h/2, -0.166, 0.068, h)
        mark(bay, bone, 0, h/2 + sign*(h/2-0.035), -0.162, w, 0.07)
      }
      box(bay, chalk, 0, h/2, -0.148, 0.082, h, 0.058)
      const n = rows || 10
      for (let j = 1; j < n; j++)
        mark(bay, rows ? bone : stone, 0, j*h/n, -0.15, w, rows ? 0.041 : 0.045)
      box(bay, slate, 0, -0.026, -0.03, w + 0.11, 0.052, 0.35)
      box(bay, bone, 0, -0.11, 0.04, w + 0.06, 0.12, 0.13)
    }
    mesh(face, new T.ShapeGeometry(plaster), bone, 0, 0, 0).name = 'wall-bay'
  }

  function portal(face, x, base, z, w, h) {
    const door = part(face, x, z)
    door.name = 'hall-portal'
    door.position.y = base
    box(door, bone, 0, h/2, -0.088, w + 0.39, h + 0.09, 0.212)
    box(door, 0x382522, 0, h/2, 0.02, w + 0.1, h + 0.05, 0.065)
    for (const sign of sides) {
      const mid = sign*w/4
      box(door, oak, mid, h/2, 0.066, w/2 - 0.018, h, 0.07).name = 'oak-leaf'
      for (const [center, span] of [[0.16, 0.19], [0.51, 0.431], [0.85, 0.145]]) {
        mark(door, 0x3d211b, mid, h*center, 0.104, w/2 - 0.19, h*span)
        box(door, 0x70402b, mid, h*center, 0.109, w/2 - 0.253, h*span - 0.075, 0.048).name = 'door-field-panel'
        mark(door, 0x9d6950, mid, h*(center+span/2)-0.05, 0.134, w/2 - 0.27, 0.021)
      }
      box(door, 0x49352b, sign*0.074, 1.18, 0.125, 0.085, 0.316, 0.055)
      box(door, 0xb79055, sign*0.076, 1.18, 0.165, 0.033, 0.222, 0.066)
      box(door, chalk, sign*(w/2+0.115), h/2, 0.1, 0.161, h + 0.08, 0.23)
    }
    box(door, chalk, 0, h + 0.109, 0.1, w+0.39, 0.155, 0.25)
    box(door, chalk, 0, h + 0.155, 0.161, 0.42, 0.263, 0.182)
  }

  const front = part(g, 0, 4.835)
  const rear = part(g, 0, -5.515, pi)
  rear.name = 'hall-rear'
  box(g, bone, 0, 5.43, -0.34, 31.52, 10.86, 9.87)
  box(g, stone, 0, 0.2, -0.34, 32.3, 0.4, 10.57)
  cornice(g, 0, 10.92, -0.34, 32.1, 10.35)
  skin(front, 32, 10.86, sides.flatMap(s => [8.19, 10.44, 12.69].flatMap(x =>
    [[x*s, 1.08, 1.23, 2.07], [x*s, 5.82, 1.23, 2.16]])))
  skin(rear, 32, 10.86, [
    ...[-13.35, -11, -8.65, -6.3, -1.24, 3.56, 8.36].map(x => [x, 5.39, 1.29, 2.04]),
    ...[-1.24, 3.56, 8.36].map(x => [x, 8.98, 1.3, 1.07, x === 3.56 ? 0 : 2]),
  ])
  for (const face of [front, rear]) {
    for (const [y, h, d] of [[9.04, 0.085, 0.12], [9.24, 0.12, 0.14], [9.5, 0.06, 0.17]]) {
      const spans = face === rear ? [[-19.46,-1.92],[-0.56,2.88],[4.24,7.68],[9.04,19.46]] : [[-19.46,19.46]]
      for (const [a,b] of spans) box(face, chalk, (a+b)/2, y, 0, b-a, h, d)
    }
    for (let i = -22; i <= 22; i++) {
      if (face === front && Math.abs(i) < 8) continue
      box(face, bone, i*0.86, 10.44, 0.17, 0.29, 0.24, 0.34)
    }
    for (const x of [-14.58, -6.91, 6.91, 14.58]) {
      const low = face === rear && Math.abs(x) < 10 ? 4.6 : 0.23
      mesh(face, new T.CylinderGeometry(0.06, 0.06, 7, 7, 1, true), 0xadaea5,
        x, (10.85 + low)/2, 0.107, 1, (10.85-low)/7, 1)
      for (const y of [low+0.19, 7.4, 10.31]) box(face, stone, x, y, 0.108, 0.157, 0.048, 0.159)
    }
  }
  // A folded strip between arbitrary points, used along the hips and dome.
  function fold(parent, a, b, width = 0.045) {
    const delta = b.clone().sub(a)
    const mid = a.clone().lerp(b, 0.5)
    const rib = box(parent, 0x30393b, mid.x, mid.y, mid.z, width, width, delta.length() + 0.014)
    rib.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), delta.normalize())
    rib.name = 'hall-fold'
  }

  // A four-pitched roof with clipped ridge ends.
  const roof = new T.BoxGeometry(39.62, 3.47, 11.14)
  const pts = roof.attributes.position
  for (let i = 0; i < pts.count; i++)
    if (pts.getY(i) > 0) {
      pts.setX(i, pts.getX(i) * 0.72)
      pts.setZ(i, pts.getZ(i) * 0.009)
    }
  roof.computeVertexNormals()
  mesh(g, roof, 0x405947, 0, 12.76, -0.34)
  // Standing seams follow the actual slope between eaves and ridge.
  for (const s of sides) {
    for (let i = -15; i <= 15; i++) {
      if (s > 0 && Math.abs(i) < 5) continue
      box(g, 0x353d44, i * 0.9, 12.78, -0.34 + s * 2.803, 0.044, 0.059, 6.498).rotation.x =
        s * Math.atan2(3.47, 5.52)
    }
  }
  box(g, slate, 0, 14.52, -0.34, 28.6, 0.14, 0.23)
  for (const s of sides) {
    for (const t of sides) {
      fold(g, new T.Vector3(s*14.26, 14.51, -0.34+t*0.05),
        new T.Vector3(s*19.81, 11.05, -0.34+t*5.57), 0.095)
      for (let k = 1; k <= 5; k++) {
        const span = 0.9*k
        fold(g, new T.Vector3(s*19.81, 11.048, -0.34+t*span),
          new T.Vector3(s*(14.26+span), 14.525-span*0.627, -0.34+t*span))
      }
    }
    fold(g, new T.Vector3(s*19.81, 11.05, -0.34), new T.Vector3(s*14.26, 14.51, -0.34))
  }
  for (const s of sides) {
    const end = part(g, 16 * s, -0.34, (s * pi) / 2)
    for (const x of [-4.48, -1.65, 1.65, 4.48]) ionic(end, x, 2.68, 0, 9.13, 0.454)
    end.name = 'hall-end'
    skin(end, 10.35, 10.86, [[-2.91, 0.88, 1.3, 2.18], [2.91, 0.88, 1.3, 2.18],
      [0, 4.69, 1.39, 2.87, 5]])
    portal(end, 0, 0.26, 0.14, 1.62, 2.85)
    box(end, stone, 0, 0.13, 0.52, 2.43, 0.26, 1.04)
    box(end, 0x81776d, 0, 0.067, 1.14, 2.64, 0.134, 0.31)
    for (const sign of sides) {
      const edge = part(end, sign*4.46, 1.32, sign*pi/2)
      balustrade(edge, 2.56, 0, 4.64, 0.97)
    }
    for (let i = -5; i <= 5; i++)
      box(end, bone, i*0.89, 10.44, 3.59, 0.29, 0.24, 0.34)
    for (const y of [9.04, 9.24, 9.5]) box(end, chalk, 0, y, 3.47, 10.42, 0.092, 0.22)
    box(end, bone, 0, 9.52, 1.78, 10.36, 0.89, 3.49)
    box(end, bone, 0, 10.32, 1.8, 10.36, 1.04, 3.46)
    cornice(end, 0, 10.92, 1.9, 10.43, 3.26)
    box(end, chalk, 0, 4.49, 1.45, 9.17, 0.32, 2.89)
    balustrade(end, 8.87, 2.72, 4.64, 0.97)
    for (const [x,z,w,h,n] of [[10.1,2.4,0.74,14.65,3],[13.9,2.4,0.74,14.65,3],[8.29,-1.33,2.97,15.53,8]]) {
      const flue = part(g, s*x, z)
      flue.name = 'hall-flue'
      box(flue, bone, 0, (h+12)/2, 0, w, h-12, 0.81)
      box(flue, chalk, 0, h-0.035, 0, w+0.18, 0.12, 0.99)
      box(flue, slate, 0, h+0.051, 0, w+0.3, 0.068, 1.08)
      for (const side of sides) {
        const vents = part(flue, 0, side*0.41, side > 0 ? 0 : pi)
        for (let j = 0; j < n; j++) mark(vents, iron, w*((j+0.5)/n-0.5), h-0.21, 0, w/n*0.55, 0.21)
      }
    }
  }

  // Low garden wing. Blind recesses and urn reliefs, with entries at its ends.
  function urn(face, x) {
    const niche = part(face, x, 0)
    niche.name = 'hall-urn'
    arch(niche, 0xbdb4a7, 0, 0.89, 0.056, 1.29, 2.33, 0.645)
    arch(niche, 0xded9ce, 0, 0.89, 0.103, 1.22, 2.16, 0.61)
    box(niche, chalk, 0, 1, 0.175, 0.91, 0.21, 0.19)
    const profile = [[0.35,0],[0.19,0.16],[0.21,0.34],[0.4,0.58],[0.43,0.86],
      [0.26,0.99],[0.44,1.05],[0.24,1.23],[0,1.27]]
    mesh(niche, new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), 8, -pi/2, pi),
      chalk, 0, 1.1, 0.146, 1, 1, 0.55)
  }
  function pilaster(face, x) {
    box(face, bone, x, 2, 0.083, 0.42, 2.72, 0.21).name = 'pilaster'
    for (const y of [0.81, 3.29]) box(face, chalk, x, y, 0.123, 0.53, 0.17, 0.28)
  }
  box(rear, bone, 0, 1.99, 3.12, 20.24, 3.98, 6.53)
  box(rear, stone, 0, 0.33, 3.15, 20.48, 0.66, 6.67)
  cornice(rear, 0, 4.11, 3.15, 20.42, 6.51)
  box(rear, chalk, 0, 3.51, 3.15, 20.64, 0.14, 6.79)
  box(rear, 0x3c5346, 0, 4.33, 3.24, 21.09, 0.14, 6.92).rotation.x = 0.05
  const garden = part(rear, 0, 6.385)
  for (const s of sides) {
    urn(garden, s*8.58)
    for (const x of [2.3, 6.42, 7.26, 9.83]) pilaster(garden, s*x)
    const annex = part(rear, 10.12*s, 3.2, s*pi/2)
    for (const x of [-2.89, -1.08, 1.08, 2.89]) pilaster(annex, x)
    urn(annex, s*-1.94)
    arch(annex, shadow, s*1.94, 1.24, 0.057, 1.24, 2.01, 0.62)
    box(annex, pane, s*1.94, 1.96, 0.128, 0.88, 1.14, 0.078)
    arch(annex, shadow, 0, 0.53, 0.077, 1.78, 2.77, 0.89)
    arch(annex, oak, 0, 0.53, 0.131, 1.52, 2.63, 0.76)
    portal(annex, 0, 0.53, 0.186, 1.34, 1.89)
    for (let i = 0; i < 3; i++)
      box(annex, stone, 0, 0.088 + i*0.176, 0.67 - i*0.13, 2.32-i*0.19, 0.176, 1.34-i*0.26)
  }

  // Ionic portico, arched recess, tympanum and balcony.
  box(g, bone, 0, 5.4, 6.745, 12.16, 10.8, 3.91)
  const entrance = new T.Shape()
  entrance.moveTo(-6.33, 0)
  entrance.lineTo(6.33, 0)
  entrance.lineTo(6.33, 10.8)
  entrance.lineTo(-6.33, 10.8)
  entrance.closePath()
  for (const s of sides) {
    const x = 4.08*s
    const opening = new T.Path()
    opening.moveTo(x - 0.79, 0.24)
    opening.lineTo(x - 0.79, 3.15)
    opening.absarc(x, 3.15, 0.79, pi, 0, true)
    opening.lineTo(x + 0.79, 0.24)
    opening.closePath()
    entrance.holes.push(opening)
  }
  mesh(g, new T.ExtrudeGeometry(entrance, { depth: 0.264, bevelEnabled: false, curveSegments: 10 }),
    bone, 0, 0, 8.736)
  const bloom = new T.OctahedronGeometry(1)
  const planter = new T.LatheGeometry([
    [0.123, 0.116], [0.282, 0.21], [0.359, 0.375], [0.359, 0.438],
    [0.384, 0.448], [0.384, 0.487], [0.322, 0.487],
  ].map(p => new T.Vector2(...p)), 10)
  box(g, stone, 0, 0.2, 6.9, 12.82, 0.4, 4.24)
  for (const s of sides) {
    const flank = part(g, s * 6.33, 6.88, (s * pi) / 2)
    skin(flank, 4.1, 10.8, [[0, 5.82, 1.23, 2.16]])
    for (const y of [9.04, 9.24, 9.5]) box(flank, chalk, 0, y, 0, 4.13, 0.09, 0.17)
    for (const x of [2.65, 5.54]) ionic(g, s * x, 11.65, 0.15, 8.95, 0.47)
    museumPoster(s * 4.08)
    for (const [x, z, base] of [[3.65, 12.1, 0.2], [5.92, 12.81, 0], [7.66, 6.14, 0]]) {
      const pot = part(g, s*x, z)
      pot.name = 'hall-planter'
      pot.position.y = base
      for (const foot of sides)
        for (const back of sides)
          box(pot, iron, foot*0.135, 0.094, back*0.135, 0.035, 0.2, 0.035).rotation.z = foot*0.27
      mesh(pot, planter, 0x39302c, 0, 0, 0)
      drum(pot, 0x455533, 0, 0.528, 0, 0.342, 0.139, 0.27, 9)
      for (let j = 0; j < 20; j++) {
        const r = Math.sqrt(j / 19) * 0.322
        const angle = j*2.4 + x*s
        const rose = [0x98223e, 0xd74069, 0xad2748, 0xee6685, 0x841e43][j%5]
        mesh(pot, bloom, rose, r*Math.sin(angle), 0.678 - r*0.41,
          r*Math.cos(angle), 0.118, 0.095, 0.121).rotation.y = angle
      }
    }
    const plaque = part(g, s*1.536, 9)
    plaque.name = 'hall-bronze-plaque'
    plaque.position.y = 2.64
    box(plaque, 0x382d2a, 0, 0, 0.044, 0.786, 0.62, 0.098)
    box(plaque, 0x977446, 0, 0, 0.103, 0.759, 0.591, 0.027)
    mark(plaque, 0x503c2c, 0, 0, 0.119, 0.724, 0.56)
    for (const dx of sides)
      for (const dy of sides)
        mark(plaque, gold, dx*0.332, dy*0.249, 0.127, 0.026, 0.026)
    for (let j = 0; j < 4; j++)
      mark(plaque, 0xcdad73, 0, 0.141 - 0.094*j, 0.126, [0.34, 0.546, 0.49, 0.295][j], 0.021)
    box(g, bone, s * 2.66, 7.76, 9.13, 0.61, 4.98, 0.31)
    box(g, chalk, s * 2.66, 9.95, 9.16, 0.78, 0.35, 0.51)
    arch(g, shadow, s * 4.03, 5.24, 9.04, 0.96, 3.37, 0.48)
    arch(g, 0xded9ce, s * 4.03, 5.24, 9.08, 0.87, 3.22, 0.43)

  }
  box(g, stone, 0, 0.1, 10.56, 12.91, 0.2, 3.89)
  box(g, 0x776e64, 0, 0.236, 9.729, 3.65, 0.133, 1.21)
  box(g, 0xb6a99a, 0, 0.323, 9.655, 3.43, 0.053, 0.907)
  portal(g, 0, 0.358, 9.118, 1.58, 2.81)
  arch(g, bone, 0, 5.12, 9.035, 2.58, 5.37, 1.29, 0.09)
  arch(g, chalk, 0, 5.13, 9.113, 2.21, 5.17, 1.11, 0.08)
  light(g, 0, 5.16, 9.16, 1.52, 2.92, 0)
  box(g, bone, 0, 4.85, 10.23, 11.05, 0.36, 2.54)
  balustrade(g, 10.69, 11.29, 5.01, 1.01)
  // An actual cut-out casts shadow into a deep niche in the pediment.
  const archEdge = Array.from({ length: 19 }, (_, i) => [
    -2.06 * Math.cos((i * pi) / 18),
    10.83 + 2.06 * Math.sin((i * pi) / 18),
  ])
  relief(
    g,
    bone,
    0,
    0,
    10.54,
    [
      [-6.44, 9.77],
      [-2.06, 9.77],
      ...archEdge,
      [2.06, 9.77],
      [6.44, 9.77],
      [6.44, 11.04],
      [0, 14.47],
      [-6.44, 11.04],
    ],
    3.46,
  )
  arch(g, 0xd6d0c4, 0, 9.77, 11.32, 4.28, 3.23, 2.15, 0.15)
  mesh(g, new T.RingGeometry(2.063, 2.12, 36, 1, 0, pi), ivory, 0, 10.83, 12.277)
  box(g, stone, 0, 10.127, 11.831, 4.13, 0.048, 0.899)
  box(g, chalk, 0, 9.93, 12.19, 12.94, 0.21, 0.31)
  for (const s of sides) cornice(g, s * 4.317, 10.98, 10.6, 4.153, 3.29)
  for (const s of sides) {
    beam(g, chalk, 0, 14.47, s * 6.59, 11.04, 12.42, 0.32, 0.42)
    beam(g, 0x405947, 0, 14.7, s * 6.73, 11.16, 8.24, 0.15, 8.89)
    for (let j = 0; j < 10; j++) {
      const z = 4.18 + j*0.91
      beam(g, 0x30393b, 0, 14.793, s*6.73, 11.253, z, 0.044, 0.043)
    }
    for (const y of [9.08, 9.27, 9.5]) box(g, chalk, s*4.31, y, 10.6, 4.13, 0.09, 3.46)
    box(g, bone, s*4.31, 9.43, 10.55, 4.09, 0.74, 3.4)
    drum(g, chalk, s*1.24, 7.15, 9.32, 0.16, 4.26, 0.135)
    box(g, chalk, s*1.24, 9.26, 9.32, 0.44, 0.18, 0.45)
    for (let i = 1; i <= 11; i++) box(g, chalk, s * i * 0.55, 14.05 - i * 0.285, 12.46, 0.22, 0.28, 0.23)
  }

  const tower = part(g, 0, 4.72)
  box(tower, bone, 0, 13.34, 0, 8.26, 4.84, 8.26)
  cornice(tower, 0, 15.76, 0, 9.4, 9.4)
  box(tower, bone, 0, 19.1, 0, 6.43, 6.75, 6.43)
  cornice(tower, 0, 22.42, 0, 6.6, 6.6)
  box(tower, bone, 0, 24.26, 0, 6.43, 3.54, 6.43)
  cornice(tower, 0, 26.01, 0, 6.04, 6.04)
  faceRing(tower, 0, 0, (f, i) => {
    balustrade(f, 9.61, 4.79, 15.86, 1.04, true)
    arch(f, stone, 0, 25.33, 3.231, 0.76, 0.42, 0.38)
    arch(f, iron, 0, 25.34, 3.294, 0.57, 0.314, 0.285)
    for (const s of sides) {
      const corbel = part(f, s * 2.62, 4.11, pi / 2)
      relief(
        corbel,
        chalk,
        0,
        14.01,
        0,
        [
          [0, 0],
          [-0.27, 0.23],
          [-0.4, 0.803],
          [-0.735, 1.089],
          [-0.735, 1.45],
          [0.09, 1.45],
          [0.09, 0],
        ],
        0.345,
      )
      box(f, chalk, s * 2.62, 15.254, 4.495, 0.5, 0.157, 0.962)
    }
    for (const s of sides) {
      box(f, chalk, s * 2.98, 19.1, 3.28, 0.59, 5.83, 0.43)
      box(f, chalk, s * 2.98, 21.83, 3.32, 0.78, 0.49, 0.62)
    }
    light(f, 0, 16.36, 3.23, 1.23, 2.43, 0.5, chalk, pane, false)
    for (const s of sides) {
      beam(f, chalk, 0, 18.175, s*0.428, 18.603, 3.448, 0.036, 0.041)
      box(f, chalk, s*2.89, 24.09, 3.253, 0.6, 2.94, 0.092)
    }
    for (const y of [16.92, 17.54, 18.175])
      box(f, chalk, 0, y, 3.437, 1.23, 0.054, 0.052)
    box(f, chalk, 0, 17.55, 3.449, 0.067, 2.38, 0.052)
    for (const y of [22.01, 22.18, 25.55, 25.72]) box(f, bone, 0, y, 3.34, 6.8, 0.063, 0.24)
    // The shield faces the square. The garden side has an arched window.
    if (i === 0) cityShield(f)
    else {
      const upper = part(f)
      upper.name = i === 2 ? 'hall-rear-tower-window' : 'hall-side-tower-window'
      light(upper, 0, 19.67, 3.23, 1.04, 1.21, 0.5)
    }
    clockFace(f)
  })
  // The square roof curves inward up to the base of the spire.
  const roofRadius = (a) => 4.66 - 1.58 * (1 - Math.cos(a))
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 12,
      b = ((i + 1) * pi) / 12
    const bottom = 26.07 + 1.85 * Math.sin(a),
      top = 26.07 + 1.85 * Math.sin(b)
    drum(
      tower,
      slate,
      0,
      (top + bottom) / 2,
      0,
      roofRadius(a),
      top - bottom,
      roofRadius(b),
      4,
    ).rotation.y = pi / 4
  }
  faceRing(tower, 0, 0, f => {
    for (let k = -4; k <= 4; k++) {
      let prev
      for (let j = 0; j <= 6; j++) {
        const a = j*pi/12
        const radius = roofRadius(a) * Math.SQRT1_2
        const next = new T.Vector3(k*radius/4, 26.084 + 1.85*Math.sin(a), radius+0.011)
        if (prev) fold(f, prev, next, 0.033)
        prev = next
      }
    }
  })
  drum(tower, slate, 0, 29.11, 0, 0.39, 2.46, 0.093, 4).rotation.y = pi/4
  drum(tower, iron, 0, 31.15, 0, 0.046, 1.69, 0.039, 8)
  ball(tower, iron, 0, 31.42, 0, 0.103)
  box(tower, iron, 0, 31.42, 0, 2.14, 0.09, 0.09)
  relief(
    tower,
    iron,
    0,
    31.42,
    0,
    [
      [-1.4, 0],
      [-0.83, 0.3],
      [-0.83, -0.3],
    ],
    0.11,
  )
  relief(
    tower,
    iron,
    0,
    31.42,
    0,
    [
      [0.45, 0.2],
      [1.31, 0.36],
      [1.15, 0],
      [1.31, -0.36],
      [0.45, -0.2],
    ],
    0.11,
  )
}

// A recessed belfry with paired piers and a moulded impost, on all four sides.
function belfry(g, y, top, w, opening, c, trim = chalk, open = false) {
  const h = top - y
  if (open) {
    const r = opening * 0.39
    box(g, c, 0, y + 0.07 * h, 0, w, 0.14 * h, w)
    box(g, iron, 0, y + h * 0.705, 0, 0.17, 0.23, w - 0.57)
    drum(g, iron, 0, y + h * 0.52, 0, 0.07, h * 0.36)
    lathe(g, 0x48403c, 0, y + 0.32 * h, 0, [
      [0, 0],
      [r, 0],
      [r, 0.09],
      [0.73 * r, 0.24],
      [0.56 * r, 0.79 * r],
      [0.54 * r, 1.25 * r],
      [0.41 * r, 1.42 * r],
      [0, 1.48 * r],
    ])
    ball(g, iron, 0, y + 0.32 * h - 0.04, 0, 0.09)
  } else box(g, c, 0, y + h / 2, 0, w, h, w)
  cornice(g, 0, top, 0, w, w, trim, slate)
  faceRing(g, 0, 0, (f) => {
    for (const s of sides) {
      const x = s * (w / 2 - 0.35)
      box(f, trim, x, y + h / 2, w / 2, 0.59, h - 0.14, 0.34)
      box(f, trim, x, y + 0.27, w / 2, 0.74, 0.42, 0.51)
      box(f, trim, x, top - 0.65, w / 2, 0.81, 0.41, 0.57)
    }
    if (open) {
      const r = opening / 2,
        mid = h * 0.798 - r,
        low = h * 0.14
      const soffit = [
        [-w / 2, low],
        [-w / 2, h],
        [w / 2, h],
        [w / 2, low],
        [r, low],
      ]
      const casing = []
      for (let j = 0; j <= 12; j++) {
        const a = (pi * j) / 12
        const p = [Math.cos(a) * r, mid + Math.sin(a) * r]
        soffit.push(p)
        casing.push(p)
      }
      for (let j = 12; j >= 0; j--) {
        const a = (pi * j) / 12
        casing.push([Math.cos(a) * (r + 0.16), mid + Math.sin(a) * (r + 0.16)])
      }
      soffit.push([-r, low])
      relief(f, c, 0, y, w / 2 - 0.28, soffit, 0.56)
      relief(f, trim, 0, y, w / 2 + 0.04, casing, 0.14)
      for (const s of sides)
        box(f, trim, s * (r + 0.08), y + (mid + low) / 2, w / 2 + 0.04, 0.16, mid - low, 0.14)
      rail(f, opening + 0.16, w / 2 + 0.09, y + low, 0.67, iron)
    } else {
      light(f, 0, y + h * 0.141, w / 2, opening, h * 0.657, 0.5, trim, iron, false)
      for (let j = 0; j < 5; j++)
        box(f, 0x484246, 0, y + h * (0.193 + 0.081 * j), w / 2 + 0.208, opening, 0.075, 0.079)
    }
  })
}
function nave(g, w, depth, z, aisle, h, rise, sideH, roof, c, bays) {
  box(g, c, 0, h / 2, z, w, h, depth)
  box(g, c, 0, sideH / 2, z, w + 2 * aisle, sideH, depth - 0.15)
  cornice(g, 0, h, z, w, depth, bone, roof)
  cornice(g, 0, sideH, z, w + 2 * aisle, depth - 0.18, bone, roof)
  gable(g, roof, 0, h + 0.04, z, w + 0.55, rise, depth + 0.38)
  for (const s of sides) {
    const side = part(g, 0, z, (s * pi) / 2)
    const eave = w / 2 + aisle
    const slope = part(g, 0, z, s === 1 ? 0 : pi)
    relief(
      slope,
      roof,
      w / 2,
      sideH + 0.08,
      0,
      [
        [0, 0],
        [0, 2.01],
        [aisle + 0.27, 0],
      ],
      depth - 0.04,
    )
    box(side, stone, 0, 0.28, eave, depth, 0.56, 0.34)
    for (let i = 0; i < bays; i++) {
      const x = depth * ((i + 0.5) / bays - 0.5)
      light(side, x, sideH - 4.72, eave, 1.52, 3.6, 0.48)
      const wh = h - sideH - 3.57
      light(side, x, h - wh - 1, w / 2, 1.62, wh, 0.4)
      if (i > 0) {
        box(side, bone, x - (depth / bays) * 0.5, sideH * 0.5, eave, 0.41, sideH - 0.56, 0.39)
        box(side, bone, x - (depth / bays) * 0.5, (sideH + h) / 2, w / 2, 0.34, h - sideH - 0.68, 0.31)
      }
    }
  }
}
function holySpirit(g) {
  nave(g, 9, 23.08, -1.86, 4.38, 13, 2.96, 8, patina, chalk, 4)
  // Small ridge lantern and regular dormers on the nave.
  drum(g, chalk, 0, 16.54, -11.58, 0.7, 1.71, 0.7, 8)
  drum(g, slate, 0, 17.94, -11.58, 0.92, 1.16, 0.1, 8)
  cross(g, 0, 18.49, -11.58, 0.98)
  for (const s of sides) {
    const side = part(g, 0, 0, (s * pi) / 2)
    for (const t of [-8, -2.9, 2.2, 7.3]) {
      arch(side, patina, s * t, 13.39, 3.17, 0.86, 0.91, 0.44, 1.32)
      arch(side, iron, s * t, 13.45, 3.87, 0.56, 0.65, 0.28)
    }
    for (const t of [-7.6, -2, 3.6]) {
      arch(side, patina, s * t, 8.32, 7.07, 0.73, 0.79, 0.37, 1.2)
      arch(side, iron, s * t, 8.4, 7.72, 0.48, 0.52, 0.24)
    }
  }
  // Polygonal sanctuary.
  drum(g, chalk, 0, 6.45, -11.76, 4.94, 12.9, 4.94, 8).rotation.y = pi / 8
  drum(g, bone, 0, 12.78, -11.76, 5.11, 0.38, 5.11, 8).rotation.y = pi / 8
  drum(g, patina, 0, 14.47, -11.76, 5.24, 3.02, 0, 8).rotation.y = pi / 8
  for (const s of [-1, 0, 1]) {
    const back = part(g, 0, -11.76, pi + (s * pi) / 4)
    light(back, 0, 6.74, 4.57, 1.44, 4.65, 0.45)
  }
  box(g, chalk, 0, 4.25, 13, 21.34, 8.5, 6.81)
  box(g, 0x5e5a56, 0, 0.33, 13, 21.49, 0.66, 6.98)
  cornice(g, 0, 8.43, 13, 21.36, 6.84, bone)
  box(g, chalk, 0, 10.84, 13, 20.85, 4.9, 6.24)
  cornice(g, 0, 13.28, 13, 20.98, 6.28, chalk, slate)
  for (const s of sides) {
    const f = part(g, s * 10.68, 13, (s * pi) / 2)
    arch(f, bone, 0, 0.65, 0, 3.68, 6.85, 1.84)
    arch(f, chalk, 0, 0.7, 0.061, 3.25, 6.42, 1.64)
    light(f, 0, 0.16, 0.12, 1.47, 2.57, 0.39, chalk, oak)
    gable(f, slate, 0, 3.05, 0.55, 2.52, 0.56, 1.25)
    light(f, 0, 9.39, -0.25, 1.49, 2.52, 0.22)
    light(g, s * 7.21, 1.49, 16.41, 1.19, 1.89, 0.23)
    light(g, s * 7.21, 4.82, 16.41, 1.36, 2.11, 0.25)
    light(g, s * 7.21, 9.47, 16.13, 1.41, 2.29, 0.28)
    for (const x of [3.94, 10.01]) {
      box(g, chalk, s * x, 4.35, 16.44, 0.66, 7.78, 0.36)
      box(g, bone, s * x, 8, 16.45, 0.92, 0.35, 0.48)
      box(g, chalk, s * x, 10.76, 16.18, 0.49, 4.41, 0.31)
      box(g, bone, s * x, 12.72, 16.26, 0.76, 0.32, 0.54)
    }
    const tower = part(g, s * 7.28, 13)
    belfry(tower, 13.26, 19.27, 5.12, 1.36, chalk, bone)
    belfry(tower, 19.29, 23.5, 4.02, 1.51, chalk, bone, true)
    lathe(tower, slate, 0, 23.5, 0, [
      [2.53, 0],
      [2.18, 0.35],
      [1.92, 0.79],
      [1.52, 1.86],
      [0.72, 2.28],
      [0, 2.3],
    ])
    faceRing(tower, 0, 0, (dormer) => {
      arch(dormer, chalk, 0, 23.52, 1.51, 1.49, 1.9, 0.77, 0.75)
      arch(dormer, iron, 0, 23.54, 1.96, 0.88, 1.36, 0.44)
    })
    drum(tower, chalk, 0, 26.38, 0, 0.91, 1.62, 0.79, 8)
    faceRing(tower, 0, 0, (lantern) => arch(lantern, iron, 0, 25.86, 0.83, 0.51, 1.04, 0.28))
    lathe(tower, slate, 0, 27.09, 0, [
      [1.11, 0],
      [0.89, 0.32],
      [0.66, 0.69],
      [0.57, 1.25],
      [0.34, 1.66],
      [0.26, 2.04],
      [0, 2.34],
    ])
    cross(tower, 0, 29.36, 0, 1.47)
  }
  light(g, 0, 9.22, 16.13, 1.71, 2.67, 0.39)
  light(g, 0, 4.81, 16.41, 1.82, 2.32, 0.35)
  for (const s of sides) {
    box(g, slate, s * 3.21, 2.91, 16.68, 0.1, 0.31, 0.55)
    box(g, gold, s * 3.21, 3.01, 17, 0.34, 0.47, 0.33)
    drum(g, slate, s * 3.21, 3.39, 17, 0.37, 0.32, 0.1, 4).rotation.y = pi / 4
    box(g, stone, s * 3.21, 2.2, 16.51, 0.47, 0.66, 0.14)
  }
  for (let i = 0; i < 3; i++)
    box(g, stone, 0, 0.075 + i * 0.15, 16.93 - i * 0.17, 4.31 - i * 0.18, 0.15, 1.53 - i * 0.34)
  light(g, 0, 0.48, 16.41, 2.11, 3.06, 0.39, chalk, oak)
  for (const s of sides) column(g, s * 1.48, 16.78, 0.44, 2.59, 0.17)
  arch(g, bone, 0, 3.01, 16.8, 3.88, 1.12, 1.06, 0.53)
  arch(g, chalk, 0, 3.04, 17.09, 3.51, 0.86, 0.86)
  disc(g, gold, 0, 3.42, 17.17, 0.24)
  for (const x of [-7.21, 0, 7.21]) {
    box(g, slate, x, 4.31, 16.77, 2.17, 0.09, 0.76).rotation.x = 0.41
  }
  arch(g, slate, 0, 2.94, 17.08, 2.71, 0.42, 0.39, 1.41)
  // Central Baroque gable. The mosaic is suggested in coloured stone.
  relief(
    g,
    chalk,
    0,
    13.22,
    15.28,
    [
      [-4.69, 0],
      [-4.69, 0.6],
      [-3.66, 0.88],
      [-3, 2.1],
      [-2.74, 4.37],
      [-2.88, 5.01],
      [-1.48, 5.34],
      [0, 6.1],
      [1.48, 5.34],
      [2.88, 5.01],
      [2.74, 4.37],
      [3, 2.1],
      [3.66, 0.88],
      [4.69, 0.6],
      [4.69, 0],
    ],
    1.13,
  )
  for (const s of sides) {
    box(g, bone, s * 2.21, 15.74, 15.89, 0.48, 4.89, 0.39)
    beam(g, slate, 0, 19.42, 2.91 * s, 18.26, 15.39, 0.13, 1.53)
    beam(g, slate, s * 2.77, 17.99, s * 3.14, 15.29, 15.34, 0.14, 1.34)
    beam(g, slate, s * 3.14, 15.29, s * 4.61, 13.49, 15.34, 0.16, 1.28)
  }
  arch(g, gold, 0, 13.53, 15.9, 2.82, 4.64, 0.81)
  arch(g, 0x577e88, 0, 13.64, 15.963, 2.53, 4.39, 0.7)
  disc(g, gold, 0, 17.09, 16.034, 0.61)
  disc(g, 0x674839, 0, 17.02, 16.11, 0.31)
  relief(
    g,
    0x783e36,
    0,
    13.8,
    16.1,
    [
      [-0.93, 0],
      [-0.52, 2.68],
      [0, 3.07],
      [0.48, 2.68],
      [0.93, 0],
    ],
    0.11,
  )
  relief(
    g,
    0x274361,
    0,
    13.86,
    16.22,
    [
      [-0.44, 0],
      [0.03, 2.75],
      [0.42, 2.56],
      [0.38, 0],
    ],
    0.09,
  )
  cross(g, 0, 19.53, 15.31, 1.31)
}

function statue(g, y, z) {
  arch(g, bone, 0, y, z, 1.76, 3, 0.88, 0.14)
  arch(g, shadow, 0, y + 0.14, z + 0.13, 1.46, 2.7, 0.72, 0.14)
  box(g, chalk, 0, y + 0.16, z + 0.25, 1.72, 0.21, 0.59)
  drum(g, bone, 0, y + 1.04, z + 0.37, 0.46, 1.61, 0.22, 8)
  ball(g, bone, 0, y + 2.01, z + 0.36, 0.23)
  for (const s of sides) beam(g, bone, s * 0.2, y + 1.73, s * 0.44, y + 0.99, z + 0.36, 0.16, 0.2)
}
function saintMary(root) {
  // The nave is slightly off centre because of the asymmetric annexes.
  const g = part(root, -0.55, 0)
  nave(g, 14.61, 27.1, -1.76, 4.26, 19, 5.76, 9, tile, ivory, 5)
  box(g, ivory, 13.7, 2, -1.02, 4.39, 4, 25.29)
  box(g, tile, 13.73, 4.49, -1.02, 4.6, 0.18, 25.41).rotation.z = -0.2
  for (const s of sides) {
    box(g, ivory, 9.85 * s, 3.05, -16.32, 9.25, 6.1, 6.82)
    box(g, tile, 9.85 * s, 6.35, -16.32, 9.59, 0.19, 7.11).rotation.x = 0.19
    const chapel = part(g, s * 8.74, -12.62)
    drum(chapel, ivory, 0, 5.73, 0, 2.77, 11.46, 2.77, 8).rotation.y = pi / 8
    drum(chapel, slate, 0, 12.7, 0, 3, 2.53, 0.97, 8).rotation.y = pi / 8
    drum(chapel, bone, 0, 14.51, 0, 0.84, 1.24, 0.84, 8)
    lathe(chapel, slate, 0, 15, 0, [
      [1, 0],
      [0.72, 0.37],
      [0.71, 1.08],
      [0.42, 1.73],
      [0, 2.31],
    ])
    ball(chapel, gold, 0, 17.25, 0, 0.13)
    const back = part(g, s * 9.85, -19.74, pi)
    for (const x of [-3, 0, 3]) light(back, x, 1.4, 0, 1.36, 3.06, 0.42)
  }
  drum(g, ivory, 0, 8.5, -18.21, 4.83, 17, 4.83, 24)
  box(g, ivory, 0, 8.5, -16.72, 9.66, 17, 3.21)
  drum(g, tile, 0, 19, -18.21, 5.05, 4, 0, 24)
  gable(g, tile, 0, 17, -16.69, 10.08, 4, 3.07)
  for (const i of [-1, 0, 1]) {
    const apse = part(g, 0, -18.21, pi + (i * pi) / 4)
    light(apse, 0, 9.97, 4.81, 1.8, 5.36, 0.49)
  }
  // Central pediment and clerestory.
  box(g, ivory, 0, 9.53, 14.32, 12.1, 19.01, 5.61)
  cornice(g, 0, 19, 14.57, 12.28, 5.53, bone, slate)
  relief(
    g,
    ivory,
    0,
    19,
    16.41,
    [
      [-6, 0],
      [-6, 2.23],
      [-5, 2.4],
      [-3.84, 3.15],
      [-3.27, 4.09],
      [-2.12, 5.41],
      [-2.15, 5.81],
      [-1.54, 5.89],
      [0, 6.54],
      [1.54, 5.89],
      [2.15, 5.81],
      [2.12, 5.41],
      [3.27, 4.09],
      [3.84, 3.15],
      [5, 2.4],
      [6, 2.23],
      [6, 0],
    ],
    1.49,
  )
  for (const s of sides) {
    const p = [
      [0, 25.58],
      [2.18, 24.84],
      [3.36, 23.1],
      [3.87, 22.22],
      [5, 21.51],
      [6, 21.32],
    ]
    for (let j = 1; j < p.length; j++) {
      beam(g, slate, s * p[j - 1][0], p[j - 1][1], s * p[j][0], p[j][1], 16.47, 0.15, 1.82)
    }
    ball(g, stone, s * 2, 25.29, 16.5, 0.27)
    box(g, bone, s * 2, 25, 16.5, 0.48, 0.5, 0.43)
    column(g, s * 2.32, 17.25, 11.66, 6.71, 0.29, bone)
    column(g, s * 3.21, 17.25, 11.66, 6.71, 0.29, bone)
    box(g, bone, s * 3.59, 15.93, 17.19, 0.71, 5.79, 0.43)
    box(g, bone, s * 4.55, 15.93, 17.19, 0.66, 5.79, 0.43)
    box(g, bone, s * 4.05, 18.39, 17.22, 1.92, 0.47, 0.62)
    const tower = part(g, s * 8.68, 14.62)
    box(tower, ivory, 0, 9.5, 0, 5.76, 19, 5.83)
    cornice(tower, 0, 10.94, 0, 5.79, 5.86, bone, slate)
    cornice(tower, 0, 19.03, 0, 5.86, 5.9, bone, slate)
    for (const edge of sides) {
      const x = edge * 2.46
      box(tower, bone, x, 9.6, 2.95, 0.59, 18.47, 0.33)
      box(tower, chalk, x, 18.32, 3.07, 0.86, 0.47, 0.49)
      box(tower, bone, x, 11.46, 3.07, 0.86, 0.69, 0.49)
      box(tower, bone, x, 10.17, 3.07, 0.86, 0.58, 0.49)
    }
    box(tower, stone, 0, 0.415, 0, 5.91, 0.83, 6.05)
    light(tower, 0, 0.16, 3.05, 1.94, 2.77, 0.11, bone, oak)
    disc(tower, shadow, 0, 4.68, 2.99, 1.02)
    disc(tower, bone, 0, 4.68, 3.06, 0.92)
    disc(tower, pane, 0, 4.68, 3.12, 0.71)
    for (const a of [0, pi / 2]) box(tower, shadow, 0, 4.68, 3.2, 1.42, 0.091, 0.096).rotation.z = a
    disc(tower, shadow, 0, 7.71, 2.99, 1.09)
    disc(tower, bone, 0, 7.71, 3.06, 0.96)
    disc(tower, pane, 0, 7.71, 3.12, 0.74)
    for (const a of [0, pi / 2]) box(tower, shadow, 0, 7.71, 3.2, 1.51, 0.091, 0.096).rotation.z = a
    box(tower, bone, 0, 15.12, 2.95, 2.12, 4.99, 0.21)
    box(tower, ivory, 0, 15.12, 3.07, 1.78, 4.61, 0.06)
    box(tower, chalk, 0, 17.5, 3.11, 2.49, 0.18, 0.34)
    box(tower, chalk, 0, 12.58, 3.13, 2.46, 0.21, 0.41)
    statue(tower, 12.79, 3.19)
    box(tower, bone, 0, 16.77, 3.19, 1.66, 1.24, 0.13)
    belfry(tower, 19.06, 24.95, 4.83, 1.78, ivory, bone, true)
    belfry(tower, 24.97, 29.95, 3.81, 1.28, ivory, chalk, true)
    box(tower, ivory, 0, 30.89, 0, 2.96, 1.91, 2.96)
    cornice(tower, 0, 31.99, 0, 3.1, 3.1, bone, slate)
    faceRing(tower, 0, 0, (f) => {
      disc(f, bone, 0, 30.83, 1.5, 0.61)
      disc(f, iron, 0, 30.83, 1.56, 0.42)
      box(f, bone, 1.64, 30.42, 1.62, 0.43, 0.86, 0.48)
      ball(f, stone, 1.64, 30.97, 1.62, 0.27)
      ball(f, stone, 2.16, 25.44, 2.15, 0.23)
      box(f, bone, 2.16, 25.17, 2.15, 0.45, 0.44, 0.45)
    })
    lathe(tower, slate, 0, 32, 0, [
      [1.96, 0],
      [1.71, 0.29],
      [1.64, 0.8],
      [1.45, 1.39],
      [1.13, 1.7],
      [0.44, 1.96],
      [0.25, 2.31],
      [0.24, 2.71],
      [0, 2.85],
    ])
    cross(tower, 0, 34.73, 0, 1.64, gold)
  }
  light(g, 0, 13.4, 17.13, 1.93, 4.46, 0.43, bone)
  arch(g, bone, 0, 19.13, 17.34, 8.2, 3.71, 3.59, 0.43)
  arch(g, ivory, 0, 19.12, 17.59, 7.45, 3.32, 3.31)
  statue(g, 19.17, 17.67)
  arch(g, bone, 0, 23.44, 16.41, 4.17, 2.64, 1.89, 1.93)
  arch(g, ivory, 0, 23.47, 17.43, 3.59, 2.29, 1.71)
  for (const s of sides) {
    box(g, bone, s * 1.76, 21.54, 17.32, 0.43, 5.16, 0.31)
    box(g, chalk, s * 1.76, 23.69, 17.39, 0.62, 0.38, 0.47)
  }
  drum(g, bone, 0, 26.32, 16.3, 0.49, 0.67, 0.43, 8)
  lathe(g, slate, 0, 26.61, 16.3, [
    [0.46, 0],
    [0.65, 0.44],
    [0.46, 0.71],
    [0.03, 0.89],
  ])
  cross(g, 0, 27.51, 16.32, 1.44)

  // Entrance stair, balcony, giant order and lantern window.
  box(g, ivory, 0, 5.44, 19.29, 7.98, 10.86, 4.51)
  for (const s of sides) {
    for (const x of [1.63, 4.08]) {
      box(g, stone, s * x, 1.275, 22, 0.97, 2.55, 1.01)
      column(g, s * x, 22.09, 2.51, 6.4, 0.387, bone)
      box(g, bone, s * x, 9.66, 22.11, 1.09, 1.51, 1.27)
    }
    box(g, ivory, s * 4.41, 5.39, 19.24, 1.3, 10.72, 4.3)
    const flank = part(g, s * 5.07, 19.32, (s * pi) / 2)
    light(flank, 0, 5.46, 0, 1.79, 3.67, 0.49)
  }
  for (let j = 0; j < 6; j++)
    box(g, stone, 0, 0.09 + j * 0.18, 22.34 - j * 0.13, 2.87, 0.18, 1.59 - j * 0.26)
  light(g, 0, 1.06, 21.55, 1.94, 3.42, 0.5, bone, oak)
  gable(g, bone, 0, 4.82, 21.99, 3.47, 0.67, 1.01)
  light(g, 0, 5.81, 21.55, 2.14, 3.96, 0.36, bone)
  for (const s of sides) {
    light(g, s * 2.89, 5.85, 21.55, 1.41, 3.52, 0, bone)
    box(g, bone, s * 2.89, 3.83, 21.55, 1.49, 2.85, 0.21)
    box(g, ivory, s * 2.89, 3.83, 21.7, 1.11, 2.41, 0.1)
  }
  box(g, ivory, 0, 10.65, 20.08, 10.72, 1.21, 5.96)
  cornice(g, 0, 11.44, 20.08, 10.75, 5.96, bone, slate)
  rail(g, 10.63, 22.9, 11.54, 1.1, stone)
  for (const x of [-5, -2.47, 0, 2.47, 5]) {
    box(g, bone, x, 12.08, 22.88, 0.48, 1.22, 0.56)
    box(g, chalk, x, 12.71, 22.88, 0.61, 0.12, 0.67)
  }
  box(g, 0x77362c, 0, 12, 21.35, 3, 0.87, 2.89)
  for (const s of sides) {
    rail(part(g, s * 5.34, 20.16, (s * pi) / 2), 5.44, 0, 11.54, 1.1, stone)
    beam(g, 0x77362c, s * 1.41, 12.45, s * 4.51, 11.62, 21.34, 0.21, 2.9)
  }
}

const buildings = {
  hall: [38.91, 25.04, cityHall],
  spirit: [21.37, 32.77, holySpirit],
  mary: [30.78, 46.2, saintMary],
}

export function landmark(id, width, depth) {
  if (!Object.hasOwn(buildings, id)) throw new RangeError('Unknown landmark ' + id)
  const [w, d, build] = buildings[id]
  const group = new T.Group()
  group.name = id
  build(group)
  group.scale.set((width ?? w) / w, 1, (depth ?? d) / d)
  return group
}

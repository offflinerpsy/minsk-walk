import * as T from 'three'

// Metres in the Minsk scene. Reference photos and assumptions in docs/extra.md.
const pi = Math.PI,
  sides = [-1, 1]
const cream = 0xeee9de,
  white = 0xfffbf1,
  shade = 0xb8ada1,
  plaster = 0xded8ca
const zinc = 0x545e60,
  sill = 0x85807a,
  iron = 0x272d30,
  bronze = 0x554637
const glass = 0x38474e,
  frame = 0x8a9998,
  brass = 0xb99760
const materials = new Map(),
  cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 10, 7)
const tube = new T.CylinderGeometry(1, 1, 1, 8)

function frameAt(parent, x, z, yaw = 0, y = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.rotation.y = yaw
  parent.add(g)
  return g
}
function radial(g, a, r) {
  return frameAt(g, Math.sin(a) * r, Math.cos(a) * r, a)
}
function mesh(g, c, geo, x, y, z, w = 1, h = 1, d = 1) {
  if (!materials.has(c))
    materials.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        roughness: c === glass ? 0.22 : 0.78,
        metalness: c === bronze || c === brass ? 0.33 : 0,
      }),
    )
  const m = new T.Mesh(geo, materials.get(c))
  m.scale.set(w, h, d)
  m.position.set(x, y, z)
  g.add(m)
  return m
}
function block(g, c, x, y, z, w, h, d) {
  return mesh(g, c, cube, x, y, z, w, h, d)
}
function oval(g, c, x, y, z, w, h, d) {
  return mesh(g, c, sphere, x, y, z, w, h, d)
}
function cylinder(g, c, x, y, z, rb, rt, h, n = 16) {
  return mesh(g, c, new T.CylinderGeometry(rt, rb, h, n), x, y, z)
}
function rod(g, c, r, ax, ay, az, bx, by, bz) {
  const v = new T.Vector3(bx - ax, by - ay, bz - az)
  const m = mesh(g, c, tube, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, r, v.length(), r)
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
}
function relief(g, c, xy, z, d) {
  const shape = new T.Shape(xy.map((v) => new T.Vector2(...v)))
  const geo = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false })
  geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
  return mesh(g, c, geo, 0, 0, z - d / 2)
}

// Thin window reveals and stone piers cast actual shadows on the drums.
function windowBay(g, x, y, z, w, h, large = false) {
  block(g, shade, x, y, z + 0.035, w + 0.25, h + 0.27, 0.17)
  block(g, glass, x, y, z + 0.13, w, h, 0.06)
  block(g, frame, x, y, z + 0.18, 0.075, h, 0.06)
  const bars = large ? 5 : 2
  for (let j = 1; j <= bars; j++)
    block(g, frame, x, y + h * (j / (bars + 1) - 0.5), z + 0.19, w, 0.065, 0.07)
  block(g, white, x, y - h * 0.5 - 0.08, z + 0.18, w + 0.43, 0.16, 0.41)
  if (large) {
    for (const s of sides) block(g, white, x + s * (w / 2 + 0.18), y, z + 0.18, 0.19, h + 0.4, 0.38)
    block(g, white, x, y + h / 2 + 0.14, z + 0.18, w + 0.56, 0.22, 0.38)
    block(g, plaster, x, y + h / 2 + 0.31, z + 0.11, w + 0.71, 0.12, 0.38)
  }
}
function door(g, x, z) {
  block(g, iron, x, 2.68, z, 2.31, 4.83, 0.26)
  for (const s of sides) {
    block(g, glass, x + s * 0.54, 2.12, z + 0.15, 0.92, 2.85, 0.06)
    block(g, brass, x + s * 0.17, 1.9, z + 0.22, 0.055, 0.79, 0.09)
    block(g, glass, x + s * 0.54, 4.35, z + 0.15, 0.92, 1.04, 0.06)
    block(g, white, x + s * 1.24, 2.7, z + 0.03, 0.18, 5.18, 0.4)
  }
  block(g, plaster, x, 5.31, z + 0.09, 2.8, 0.26, 0.5)
}

// The portico inscription uses an original, narrow monoline alphabet.
const glyph = {
  С: '20000424',
  Н: '0004 0222 2024',
  А: '041024 0222',
  Ц: '00042420 2435',
  Ы: '0004141202 3034',
  Я: '2420000222 2204',
  Л: '04102024',
  Ь: '0004242202',
  К: '0004 200224',
  Д: '05033335 03102023',
  Э: '00202404 1222',
  М: '0400122024',
  І: '1014',
  Ч: '000222 2024',
  В: '0004242202 002022',
  Т: '0020 1014',
  Р: '0400202202',
  О: '0020240400',
  П: '04002024',
  Е: '20000424 0222',
  Б: '200004242202',
}
// Paths are stored as pairs (x,y) on a four-unit grid.
function inscription(g, line, base, z = 56.28) {
  const spacing = 0.395
  for (let i = 0; i < line.length; i++) {
    if (!glyph[line[i]]) continue
    const ox = (i - (line.length - 1) * 0.5) * spacing - 0.105
    for (const path of glyph[line[i]].split(' ')) {
      for (let p = 2; p < path.length; p += 2) {
        const x1 = ox + path[p - 2] * 0.105,
          y1 = base - path[p - 1] * 0.087
        const dx = ox + path[p] * 0.105 - x1,
          dy = base - path[p + 1] * 0.087 - y1
        const bar = block(g, iron, x1 + dx / 2, y1 + dy / 2, z, Math.hypot(dx, dy) + 0.022, 0.045, 0.056)
        bar.rotation.z = Math.atan2(dy, dx)
      }
    }
  }
}

// Sections are [height, half width, half depth, x offset, z offset]. The
// ridges rotate with height so the folds follow the movement of the dress.
function casting(g, c, rings, pleats = 0) {
  const segments = pleats ? pleats * 2 : 10
  const vertices = [],
    faces = []
  rings.forEach(([y, w, d, x = 0, z = 0], j) => {
    for (let i = 0; i < segments; i++) {
      const a = (i * 2 * pi) / segments + (pleats ? j * 0.12 : 0)
      const r = pleats && i % 2 ? 0.72 : 1
      vertices.push(x + r * w * Math.sin(a), y, z + r * d * Math.cos(a))
      if (j === 0) continue
      const b = (j - 1) * segments + i,
        e = (j - 1) * segments + ((i + 1) % segments)
      faces.push(b, e, b + segments, b + segments, e, e + segments)
    }
  })
  const top = (rings.length - 1) * segments
  for (let i = 1; i < segments - 1; i++) faces.push(0, i + 1, i, top, top + i, top + i + 1)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  mesh(g, c, geo, 0, 0, 0)
}
const castPatina = 0x3d443f,
  gilding = 0x766144
function figure(g, x, y, z, pose, side, scale) {
  const f = frameAt(g, x, z, 0, y)
  f.name = 'opera-' + pose
  f.scale.setScalar(scale)
  const apollo = pose === 'apollo',
    herald = pose === 'herald'
  const lean = herald ? 0.83 * side : 0
  if (apollo) {
    // Cloak behind the legs, tied at the waist.
    casting(
      f,
      castPatina,
      [
        [0, 0.59, 0.26, -0.09, -0.31],
        [0.59, 0.85, 0.32, 0.03, -0.32],
        [1.45, 0.72, 0.29, -0.12, -0.3],
        [2.06, 0.92, 0.25, 0, -0.32],
        [2.94, 0.49, 0.26, 0, -0.2],
      ],
      10,
    )
    for (const s of sides) {
      const dz = s * 0.13
      casting(f, bronze, [
        [0.08, 0.1, 0.13, s * 0.19, dz],
        [0.65, 0.155, 0.16, s * 0.195, dz],
        [1, 0.155, 0.19, s * 0.2, dz + 0.05],
        [1.62, 0.235, 0.25, s * 0.235, dz],
        [2.04, 0.205, 0.24, s * 0.2, 0],
      ])
      oval(f, castPatina, s * 0.19, 0.09, dz + 0.1, 0.14, 0.1, 0.28)
    }
  } else {
    casting(
      f,
      castPatina,
      [
        [0, 0.87, 0.49, -lean * 0.67],
        [0.47, 0.73, 0.49, -lean * 0.18],
        [1.17, 0.54, 0.39, lean * 0.39, 0.07],
        [1.69, 0.5, 0.39, lean * 0.75, 0.07],
        [2.23, 0.37, 0.32, lean * 0.92],
      ],
      13,
    )
  }
  casting(
    f,
    bronze,
    [
      [1.89, 0.37, 0.31, lean * 0.8],
      [2.26, 0.34, 0.27, lean * 0.92],
      [2.76, 0.48, 0.34, lean],
      [2.94, 0.51, 0.25, lean],
      [3.12, 0.15, 0.16, lean],
      [3.28, 0.13, 0.17, lean],
    ],
    apollo ? 0 : 10,
  )
  for (const h of [1.92, 2.05]) {
    const belt = mesh(f, castPatina, new T.TorusGeometry(0.39, 0.07, 5, 13), lean * 0.83, h, 0.03)
    belt.rotation.set(pi / 2, 0.32 * side, 0)
    belt.scale.y = 0.84
  }
  const head = frameAt(f, lean, 0.02, side * (apollo ? 0.08 : 0.44), 3.39)
  head.rotation.x = -0.14
  oval(head, bronze, 0, 0, 0, 0.223, 0.31, 0.242)
  oval(head, castPatina, 0, 0.135, -0.08, 0.252, 0.237, 0.253)
  if (!apollo) oval(head, castPatina, 0, 0.03, -0.31, 0.168, 0.185, 0.153)
  for (const s of sides) {
    rod(head, castPatina, 0.026, s * 0.014, 0.058, 0.23, s * 0.154, 0.06, 0.174)
    oval(head, castPatina, s * 0.18, 0.11, 0.07, 0.084, 0.154, 0.083)
  }
  rod(head, gilding, 0.04, 0, 0.064, 0.205, 0, -0.078, 0.276)
  rod(head, castPatina, 0.016, -0.059, -0.13, 0.211, 0.059, -0.13, 0.211)
  for (const s of sides) {
    const dancer = pose === 'dancer',
      high = s === side,
      lift = apollo || high
    const ex = lean + s * (apollo ? 0.99 : lift ? 0.94 : 0.56),
      ey = apollo ? 3.04 : dancer && high ? 3.59 : lift ? 3.21 : 2.32
    const hx = lean + s * (apollo ? 1.49 : dancer ? 0.37 : lift ? 1.18 : 1.08),
      hy = apollo ? 3.56 : lift ? 4.09 : 2.39
    rod(f, bronze, 0.135, lean + s * 0.35, 2.89, 0, ex, ey, 0.09)
    rod(f, bronze, 0.096, ex, ey, 0.09, hx, hy, 0.32)
    oval(f, castPatina, hx, hy, 0.32, 0.128, 0.118, 0.119)
    if (apollo) {
      mesh(f, castPatina, new T.TorusGeometry(0.256, 0.057, 6, 16), hx + s * 0.134, hy + 0.178, 0.32)
    } else if (herald && high) {
      const t = frameAt(f, hx, 0.32, 0, hy)
      t.rotation.z = -s * 0.81
      for (const q of sides) {
        const shaft = frameAt(t, 0, 0)
        shaft.rotation.z = q * 0.051
        rod(shaft, bronze, 0.025, 0, -0.91, 0, 0, 1.16, 0)
        cylinder(shaft, gilding, 0, 1.32, 0, 0.03, 0.064, 0.36, 10)
        cylinder(shaft, iron, 0, 1.501, 0, 0.05, 0.05, 0.014, 10)
      }
    } else if (pose === 'muse' && high) {
      if (side < 0) {
        oval(f, bronze, hx, hy + 0.25, 0.31, 0.25, 0.36, 0.16)
        for (const q of sides) oval(f, iron, hx + q * 0.091, hy + 0.29, 0.456, 0.051, 0.036, 0.025)
      } else {
        for (const q of sides) rod(f, bronze, 0.05, hx, hy, 0.33, hx + q * 0.31, hy + 0.66, 0.33)
        rod(f, gilding, 0.045, hx - 0.28, hy + 0.56, 0.33, hx + 0.28, hy + 0.56, 0.33)
        for (const q of [-0.16, 0, 0.16])
          rod(f, brass, 0.013, hx + q * 0.55, hy + 0.13, 0.33, hx + q, hy + 0.56, 0.33)
      }
    }
  }
}
function score(g, s) {
  const scroll = frameAt(g, s * 4.68, 55.17, 0, 9.93)
  scroll.name = 'opera-score'
  for (let i = -1; i <= 1; i++) {
    const page = frameAt(scroll, i * 0.93, -Math.abs(i) * 0.11, i * 0.23, 0.12 - Math.abs(i) * 0.09)
    block(page, castPatina, 0, 0.38, 0, 0.966, 0.78, 0.24)
    for (let j = 0; j < 5; j++) block(page, gilding, 0, 0.19 + 0.091 * j, 0.127, 0.963, 0.017, 0.013)
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.32,
        y = 0.19 + ((i + 2 + j * 2) % 4) * 0.091
      block(page, brass, x, y, 0.152, 0.096, 0.061, 0.034).rotation.z = 0.28
      block(page, brass, x + 0.039, y + 0.109, 0.152, 0.018, 0.22, 0.034)
    }
  }
}
function tickets(g, s) {
  const b = frameAt(g, 5.84 * s, 42.98)
  b.name = 'opera-box-office'
  block(b, cream, 0, 2.71, 0, 2.27, 4.6, 0.29)
  block(b, shade, 0, 4.37, 0.19, 2.32, 0.11, 0.14)
  inscription(b, 'КАСА', 4.87, 0.19)
  windowBay(b, 0, 3.39, 0.15, 1.22, 1.19)
  block(b, bronze, 0, 1.59, 0.23, 1.67, 2.04, 0.18)
  block(b, glass, 0, 1.84, 0.35, 1.43, 1.29, 0.075)
  block(b, brass, 0, 1.22, 0.43, 1.68, 0.06, 0.48)
  block(b, bronze, 0, 1.18, 0.42, 1.72, 0.05, 0.51)
}
function lantern(g, x) {
  const light = frameAt(g, x, 56.03, 0, 4.1)
  light.name = 'opera-lantern'
  block(light, iron, 0, 0, 0, 0.26, 0.57, 0.09)
  const core = cylinder(light, 0xf9c772, 0, 0, 0.125, 0.096, 0.186, 0.56, 6)
  core.scale.z = 0.7
  for (const h of [-1, 1]) {
    const r = 0.17 + h * 0.061
    cylinder(light, iron, 0, h * 0.29, 0.125, r, r, 0.066, 6).scale.z = 0.77
  }
  for (const s of [-1, 0, 1]) {
    const bar = block(light, iron, s * 0.125, 0, 0.252 - 0.035 * Math.abs(s), 0.038, 0.59, 0.042)
    bar.rotation.z = -s * 0.157
  }
}
function lobby(g) {
  for (let i = -1; i <= 1; i++) {
    const entry = frameAt(g, i * 3, 42.98)
    entry.name = 'opera-main-door'
    door(entry, 0, 0)
    block(entry, bronze, 0, 3.66, 0.192, 2.18, 0.16, 0.144)
    for (const s of sides) {
      const x = s * 0.544
      block(entry, bronze, x, 1.05, 0.195, 0.94, 0.91, 0.09)
      block(entry, iron, x, 1.04, 0.242, 0.75, 0.66, 0.041)
      block(entry, brass, x, 0.738, 0.269, 0.754, 0.031, 0.024)
      for (const h of [1.58, 2.85, 4.31]) block(entry, bronze, x, h, 0.193, 0.94, 0.074, 0.057)
      block(entry, bronze, x, 4.31, 0.195, 0.042, 1.13, 0.07)
      block(entry, bronze, x, 3.19, 0.195, 0.042, 0.65, 0.07)
    }
  }
  for (const s of sides) {
    tickets(g, s)
    lantern(g, s * 4.515)
  }
  // The deep portico has a dark recessed ceiling above each opening.
  for (let i = -2; i <= 2; i++) {
    block(g, sill, i * 3.01, 7.167, 48.74, 2.24, 0.075, 11.7)
    for (const s of sides) block(g, plaster, i * 3.01 + s * 1.18, 7.086, 48.74, 0.144, 0.22, 11.7)
  }
}
function portico(g) {
  // The park drops about a metre toward the fountain. Unexposed steps sit below grade.
  for (let i = -11; i < 3; i++) {
    const reach = Math.max(0, -i) * 0.38
    block(
      g,
      i === 2 ? plaster : shade,
      0,
      0.07 + 0.14 * i,
      49.5 + reach * 0.5,
      26.2 - 0.67 * Math.max(0, i) + reach * 0.42,
      0.14,
      17.6 - 0.92 * Math.max(0, i) + reach,
    )
  }
  block(g, sill, 0, -1.84, 51.59, 27.95, 0.6, 21.77)
  // Sloped stone cheeks flank the central run of steps.
  for (const s of sides) {
    const cheek = frameAt(g, 10.31 * s, 59.54, 0, -0.32)
    cheek.rotation.x = 0.35
    block(cheek, plaster, 0, -0.14, 0, 1.68, 0.94, 6.07)
    block(cheek, cream, 0, 0.365, 0, 1.77, 0.086, 6.13)
    for (const i of [-2, -1, 0, 1, 2]) block(cheek, shade, 0, 0.409, i * 1.07, 1.77, 0.01, 0.022)
  }
  block(g, plaster, 0, 3.93, 42.43, 16.72, 7, 0.98)
  lobby(g)
  for (const s of sides) {
    block(g, cream, s * 7.61, 3.91, 47.83, 1.21, 6.99, 12.3)
    for (let k = 0; k < 3; k++) {
      const side = frameAt(g, s * 8.23, 45.4 + 3.29 * k, (s * pi) / 2)
      windowBay(side, 0, 3.81, 0, 1.76, 4.17)
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 3.01
    block(g, cream, x, 3.85, 55.28, 1.33, 6.89, 1.46)
    for (let j = 1; j < 11; j++) block(g, shade, x, 0.689 + j * 0.566, 55.28, 1.346, 0.014, 1.477)
    block(g, plaster, x, 0.742, 55.28, 1.39, 0.113, 1.51)
    block(g, shade, x, 0.55, 55.28, 1.43, 0.27, 1.55)
    block(g, white, x, 7.1, 55.28, 1.52, 0.36, 1.71)
  }
  block(g, shade, 0, 7.35, 48.55, 16.51, 0.31, 15.14)
  block(g, cream, 0, 8.51, 48.44, 16.69, 2.08, 15.59)
  block(g, white, 0, 7.59, 48.55, 16.86, 0.22, 15.68)
  block(g, white, 0, 9.56, 48.47, 17.12, 0.41, 16.18)
  block(g, zinc, 0, 9.83, 48.47, 17.14, 0.14, 16.2)
  inscription(g, 'НАЦЫЯНАЛЬНЫ АКАДЭМІЧНЫ', 9.16)
  inscription(g, 'ВЯЛІКІ ТЭАТР ОПЕРЫ І БАЛЕТА', 8.53)
  block(g, bronze, 0, 10.09, 54.76, 9.75, 0.4, 1.93)
  figure(g, 0, 10.26, 54.9, 'apollo', 1, 1.33)
  for (const s of sides) {
    figure(g, s * 2.64, 10.25, 54.76, 'herald', s, 1.04)
    score(g, s)
  }
}

function opera(g) {
  // Four setback storeys on the park side of the stage house.
  const half = new T.CylinderGeometry(1, 1, 1, 80, 1, false, -pi / 2, pi)
  function band(c, r, base, h) {
    mesh(g, c, half, 0, base + h / 2, 0, r, h, r)
  }
  for (const [r, base, top] of [
    [42.7, 0, 9],
    [39.6, 9, 20],
    [31.9, 20, 25],
    [24.2, 25, 38],
  ]) {
    band(cream, r, base, top - base - 0.49)
    band(plaster, r + 0.19, top - 1.56, 0.26)
    band(shade, r + 0.24, top - 0.87, 0.19)
    band(white, r + 0.55, top - 0.68, 0.59)
    band(zinc, r + 0.57, top - 0.09, 0.12)
  }
  band(sill, 42.87, -2.1, 2.65)
  block(g, cream, 0, 22.45, -0.2, 63.71, 4.96, 0.4)
  band(white, 42.94, 0.55, 0.23)
  band(white, 24.37, 32.73, 0.32)
  band(white, 24.37, 33.41, 0.12)
  for (let i = -16; i <= 16; i++) {
    const a = (i * pi) / 33,
      fac = radial(g, a, 0)
    if (Math.abs(i) > 2) windowBay(fac, 0, 4.49, 42.69, 1.68, 4.93)
    windowBay(fac, 0, 14.3, 39.58, 1.94, 8.1, true)
    const pier = radial(g, a + pi / 66, 0)
    block(pier, white, 0, 4.24, 42.76, 0.66, 7.27, 0.57)
    block(pier, white, 0, 14.07, 39.73, 0.68, 10.13, 0.74)
    for (const h of [9.48, 18.39]) block(pier, plaster, 0, h, 39.83, 0.91, 0.59, 0.88)
  }
  for (let i = -16; i <= 16; i++) {
    const fin = radial(g, (i * pi) / 33, 0)
    block(fin, white, 0, 22.12, 31.94, 0.59, 4.17, 0.5)
    block(fin, white, 0, 31.19, 24.29, 0.39, 12.41, 0.43)
    block(fin, plaster, 0, 36.85, 24.36, 0.55, 0.68, 0.63)
  }
  for (const s of sides)
    for (const deg of [22, 60]) {
      const bay = radial(g, (s * deg * pi) / 180, 0)
      block(bay, sill, 0, -0.85, 44, 5.1, 2.5, 3.33)
      block(bay, plaster, 0, 4.16, 43.92, 5.02, 8.32, 2.8)
      door(bay, 0, 45.32)
      for (const sign of sides) block(bay, white, sign * 2, 4.34, 45.34, 0.69, 8.68, 0.87)
      block(bay, white, 0, 8.63, 44.39, 5.42, 0.63, 3.53)
      block(bay, cream, 0, 13.88, 40.48, 4.46, 10.04, 2.44)
      block(bay, white, 0, 18.95, 40.54, 4.8, 0.5, 2.72)
      block(bay, white, 0, 9.21, 43.39, 3.95, 0.68, 3.42)
      figure(bay, 0, 9.54, 43.61, deg === 22 ? 'muse' : 'dancer', s, 1.48)
    }
  // Orthogonal workshop wings and stage tower follow OSM building:part heights.
  function mass(x, z, w, d, base, top) {
    if (base === 0) block(g, sill, x, -0.91, z, w + 0.02, 2.36, d + 0.02)
    block(g, cream, x, (top + base) / 2 - 0.2, z, w, top - base - 0.4, d)
    block(g, plaster, x, top - 1.18, z, w + 0.27, 0.24, d + 0.27)
    block(g, white, x, top - 0.41, z, w + 0.67, 0.62, d + 0.67)
    block(g, zinc, x, top - 0.04, z, w + 0.71, 0.12, d + 0.71)
  }
  mass(0, -5.9, 85.5, 11.8, 0, 20)
  mass(0, -18.5, 80, 13.62, 0, 19.94)
  mass(0, -36.86, 51.3, 23.18, 0, 19.9)
  mass(0, -45.57, 38.45, 25.54, 19.4, 25)
  block(g, cream, 0, 9, -53.26, 32, 22, 10.14)
  mass(0, -36.84, 32.9, 8.16, 24.96, 31)
  mass(0, -5.9, 48.4, 11.8, 19.7, 38)
  mass(0, -24.76, 32.93, 26.56, 19.7, 37.94)
  mass(0, -21.68, 23.45, 5.22, 37.76, 42)
  for (const s of sides) {
    mass(21.73 * s, -5.9, 10.06, 5.2, 37.87, 42)
    mass(28 * s, -56.21, 24.31, 15.85, 0, 20)
    mass(s * 49, -5.9, 12.51, 11.73, 0, 9)
    for (const [x, z, ang, n, levels] of [
      [s * 49, -0.03, 0, 3, 2],
      [s * 55.26, -5.9, (s * pi) / 2, 3, 2],
      [s * 49, -11.77, pi, 3, 2],
      [s * 40.01, -18.53, (s * pi) / 2, 3, 4],
      [s * 25.66, -36.84, (s * pi) / 2, 5, 4],
      [s * 28, -64.14, pi, 6, 4],
      [s * 40.16, -56.2, (s * pi) / 2, 4, 4],
      [s * 33, -25.32, pi, 3, 4],
      [s * 33, -48.28, 0, 3, 4],
    ]) {
      const side = frameAt(g, x, z, ang)
      for (let j = 0; j < n; j++)
        for (let k = 0; k < levels; k++)
          windowBay(
            side,
            (j - (n - 1) / 2) * 3.66,
            2.48 + k * (levels === 2 ? 3.52 : 4.56),
            0,
            1.85,
            2.51,
          )
    }
    for (let j = 0; j < 7; j++) block(g, white, s * 16.58, 28.73, -13.37 - j * 3.59, 0.43, 16.99, 0.58)
    for (let j = 0; j < 6; j++) block(g, white, s * 24.27, 28.72, -1 - j * 1.96, 0.46, 16.99, 0.52)
  }
  const rear = frameAt(g, 0, -58.35, pi)
  for (let j = -3; j <= 3; j++)
    for (let k = 0; k < 5; k++) windowBay(rear, j * 4, 2.73 + 4.6 * k, 0, 2, 2.72)
  portico(g)
}

const basalt = 0x413c3e,
  granite = 0x584d4c,
  patina = 0x625f52
function mourner(g, s, tilt) {
  // Drapery hangs to the ground and becomes a relief on the bronze plinth.
  const f = frameAt(g, 0, 0, s * 0.13, 0.13)
  cylinder(f, patina, 0, 1.31, 0, 0.42, 0.31, 2.6, 10).scale.z = 0.76
  oval(f, patina, 0, 2.83, 0, 0.49, 0.84, 0.36)
  for (let i = -2; i <= 2; i++) rod(f, patina, 0.061, i * 0.163, 0, 0.24, i * 0.093, 2.73, 0.28)
  const hood = frameAt(f, 0, 0.087, s * 0.17, 3.67)
  hood.rotation.x = tilt
  oval(hood, patina, 0, 0, 0, 0.325, 0.472, 0.31)
  oval(hood, iron, 0, -0.05, 0.2, 0.214, 0.32, 0.134)
  oval(hood, bronze, 0, -0.06, 0.267, 0.15, 0.259, 0.129)
  oval(hood, bronze, 0, -0.074, 0.388, 0.028, 0.078, 0.031)
  for (const side of sides) {
    rod(hood, bronze, 0.018, side * 0.017, -0.009, 0.392, side * 0.106, 0.02, 0.356)
    rod(hood, patina, 0.046, side * 0.211, -0.039, 0.18, side * 0.203, -0.392, 0.22)
  }
  for (const j of sides) {
    rod(f, patina, 0.132, j * 0.31, 3.12, 0.04, j * 0.375, 2.35, 0.22)
    rod(f, patina, 0.115, j * 0.375, 2.35, 0.22, j * 0.064, 2.21, 0.47)
    oval(f, bronze, j * 0.09, 2.22, 0.46, 0.145, 0.095, 0.121)
  }
}
function chapel(g) {
  cylinder(g, granite, 0, 0.06, 0, 4.37, 4.37, 0.12, 56)
  // Four open arches. The inner and outer curves have separate radii.
  function arch(face, rOuter, rInner, top, z, d, color) {
    const points = [
      [-rOuter, 4],
      [-rOuter, top],
    ]
    for (let i = 1; i <= 20; i++)
      points.push([-rOuter * Math.cos((i * pi) / 20), top + rOuter * Math.sin((i * pi) / 20)])
    points.push([rOuter, 4], [rInner, 4])
    for (let i = 0; i <= 20; i++)
      points.push([rInner * Math.cos((i * pi) / 20), top - 0.27 + rInner * Math.sin((i * pi) / 20)])
    points.push([-rInner, 4])
    relief(face, color, points, z, d)
  }
  // A dark return around each arch is visible between the white faces.
  for (let k = 0; k < 4; k++) {
    const face = radial(g, (k * pi) / 2, 0)
    arch(face, 1.44, 0.68, 9.52, 1.09, 1.2, basalt)
    arch(face, 1.39, 0.676, 9.47, 1.77, 0.105, cream)
    arch(face, 1.12, 0.694, 9.31, 1.83, 0.04, white)
    for (const s of sides) {
      block(face, basalt, 1.42 * s, 6.72, 1.39, 0.21, 5.46, 0.38)
      const bend = radial(face, s * 0.304, 4.107)
      mourner(bend, s, 0.16 + 0.085 * ((k + (s + 1) / 2) % 3))
      // Bronze grilles and suspended rods in the central void.
      block(face, iron, 0.61 * s, 2.09, 2.64, 0.085, 3.95, 0.081)
      for (let i = 1; i <= 3; i++)
        rod(face, iron, 0.018, s * i * 0.172, 0.25, 2.63, s * i * 0.172, 2.12 - i * 0.09, 2.63)
    }
    for (const h of [0.31, 1.49]) block(face, bronze, 0, h, 2.63, 1.25, 0.067, 0.12)
    for (let i = 0; i < 4; i++) {
      const sector = radial(face, pi / 4 + (i - 1.5) * 0.273, 3.28)
      const h = i === 0 || i === 3 ? 4.06 : 4.35
      block(sector, i % 2 === 0 ? basalt : granite, 0, 0.12 + h * 0.5, 0, 1.155, h, 1.64)
      block(sector, basalt, 0, 0.11 + h * 0.5, 0.835, 1.07, h - 0.08, 0.11)
      for (const s of sides) block(sector, granite, s * 0.48, h * 0.5 + 0.12, 0.9, 0.063, h - 0.07, 0.08)
    }
    // The paired dark projections meet under the white arches.
    const shoulder = radial(face, pi / 4, 1.76)
    block(shoulder, basalt, 0, 6.86, 0, 0.95, 5.73, 0.81)
  }
  // Small suspended bell and radial metal links.
  for (let i = 0; i < 12; i++) {
    const chain = radial(g, (i * pi) / 6, 0.45)
    rod(chain, bronze, 0.014, 0, 0.24, 0, 0, 8.12, -0.26)
  }
  cylinder(g, bronze, 0, 8.08, 0, 0.53, 0.24, 0.52, 16)
  cylinder(g, bronze, 0, 7.79, 0, 0.57, 0.54, 0.07, 16)
  oval(g, bronze, 0, 7.65, 0, 0.12, 0.2, 0.12)
  rod(g, iron, 0.052, 0, 8.2, 0, 0, 10.67, 0)
  cylinder(g, plaster, 0, 11.28, 0, 0.97, 0.93, 2.08, 32)
  for (let k = 0; k < 8; k++) {
    const slit = radial(g, (k * pi) / 4, 0.951)
    block(slit, iron, 0, 11.57, 0, 0.147, 0.89, 0.044)
    oval(slit, iron, 0, 12, 0, 0.074, 0.098, 0.022)
  }
  cylinder(g, white, 0, 12.31, 0, 1, 1.03, 0.12, 32)
  cylinder(g, iron, 0, 12.4, 0, 1.09, 1.09, 0.095, 32)
  const profile = [
    [1.09, 12.43],
    [0.94, 12.58],
    [0.71, 12.71],
    [0.36, 12.84],
    [0.12, 12.92],
    [0.04, 13.04],
  ]
  mesh(
    g,
    zinc,
    new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      32,
    ),
    0,
    0,
    0,
  )
  oval(g, bronze, 0, 13.07, 0, 0.15, 0.16, 0.15)
  block(g, bronze, 0, 13.51, 0, 0.085, 0.98, 0.085)
  block(g, bronze, 0, 13.67, 0, 0.66, 0.074, 0.085)
  block(g, bronze, 0, 13.33, 0, 0.39, 0.055, 0.079).rotation.z = -0.32
}

export function extra(id) {
  const g = new T.Group()
  g.name = id
  if (id === 'opera') {
    g.position.set(302.6, 0, -380.7)
    g.rotation.y = -0.556
    opera(g)
  } else if (id === 'island') {
    g.position.set(-151.79, 0, -321.57)
    g.rotation.y = 1.264
    chapel(g)
  } else throw new RangeError('Unknown landmark ' + id)
  return g
}

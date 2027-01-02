import * as T from 'three'

// Dimensions in metres, centre of the footprint at the origin. See docs/maz203.md.
const length = 11.978,
  half = length / 2,
  axle = [-half + 3.38, half - 2.698]
const doors = [-4.33, -0.39, 4.815],
  tyre = 0.47825
const gold = 0xffca24,
  yellow = 0xffd538,
  shade = 0xbc7913,
  black = 0x181d22,
  chrome = 0xc6cacc
const sides = [-1, 1],
  tau = Math.PI * 2

// Aggregate surfaces by material. No textures, external files, DOM or loaders.
export function createBus() {
  const group = new T.Group()
  group.name = 'MAZ-203'
  group.userData = { doors: doors.slice(), axles: axle.slice(), tyreRadius: tyre }
  function layer(name, mat) {
    const pos = [],
      col = [],
      c = new T.Color()
    const quad = (paint, a, b, d, e) => {
      c.set(paint)
      for (const v of e ? [a, b, d, a, d, e] : [a, b, d]) {
        pos.push(...v)
        col.push(c.r, c.g, c.b)
      }
    }
    function box(color, x, y, z, w, h, l) {
      const x0 = x - w / 2,
        x1 = x + w / 2,
        y0 = y - h / 2,
        y1 = y + h / 2,
        z0 = z - l / 2,
        z1 = z + l / 2
      for (const X of [x0, x1]) quad(color, [X, y0, z0], [X, y1, z0], [X, y1, z1], [X, y0, z1])
      for (const Y of [y0, y1]) quad(color, [x0, Y, z0], [x1, Y, z0], [x1, Y, z1], [x0, Y, z1])
      for (const Z of [z0, z1]) quad(color, [x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z])
    }
    function end() {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
      g.computeVertexNormals()
      mat.side = T.DoubleSide
      mat.vertexColors = true
      const mesh = new T.Mesh(g, mat)
      mesh.name = name
      group.add(mesh)
    }
    return { quad, box, end }
  }
  const body = layer('Paintwork', new T.MeshPhongMaterial({ shininess: 32, specular: 0x595749 }))
  const trim = layer('Frames and tyres', new T.MeshLambertMaterial())
  const glass = layer('Windows', new T.MeshPhongMaterial({ shininess: 71, specular: 0xc4cdda }))
  const lamps = layer('Headlights and tail lights', new T.MeshBasicMaterial())
  const sign = layer('Destination display', new T.MeshBasicMaterial())
  const side = (layer, c, x, lo, hi, a, b) =>
    layer.quad(c, [x, lo, a], [x, lo, b], [x, hi, b], [x, hi, a])
  function front(layer, c, z, lo, hi, a, b) {
    layer.quad(c, [a, lo, z], [b, lo, z], [b, hi, z], [a, hi, z])
  }
  const arch = 0.571
  const doorWidth = 1.422
  // The metal skirt follows the two wheel arches. Wheels occupy real recesses.
  body.box(shade, 0, 0.649, 0, 1.53, 0.69, 11.58)
  body.box(gold, 0, 2.049, 0, 2.504, 1.99, 11.685)
  body.box(yellow, 0, 3.037, 0, 2.426, 0.052, 11.6)
  for (const s of sides) {
    for (const z of [-5.844, 5.844]) {
      const a = Math.sign(z)
      body.quad(
        gold,
        [1.252 * s, 0.288, z],
        [1.163 * s, 0.288, a * (half - 0.028)],
        [1.163 * s, 3.012, a * (half - 0.028)],
        [1.252 * s, 3.044, z],
      )
    }
    const x = 1.252 * s
    let prev = -5.844
    for (const [index, z] of axle.entries()) {
      side(body, gold, x, 0.288, 1.054, prev, z - arch)
      prev = z + arch
      const ring = (r, t, dep) => [s * dep, tyre + r * Math.sin(t), z + r * Math.cos(t)]
      for (let i = 0; i < 24; i++) {
        const a = (i * tau) / 24,
          b = ((i + 1) * tau) / 24
        if (i < 12) {
          const p = ring(arch, a, 1.252),
            q = ring(arch, b, 1.252)
          body.quad(gold, p, q, [x, 1.054, q[2]], [x, 1.054, p[2]])
          body.quad(shade, p, q, ring(arch, b, 1.269), ring(arch, a, 1.269))
          trim.quad(
            black,
            ring(arch, a, 1.251),
            ring(arch, b, 1.251),
            ring(arch, b, 0.818),
            ring(arch, a, 0.818),
          )
        }
        const out = index === 1 ? 1.188 : 1.224
        trim.quad(
          0x1a1b1e,
          ring(tyre, a, out - 0.275),
          ring(tyre, b, out - 0.275),
          ring(tyre, b, out),
          ring(tyre, a, out),
        )
        trim.quad(
          0x24272c,
          ring(tyre, a, out),
          ring(tyre, b, out),
          ring(0.321, b, out + 0.012),
          ring(0.321, a, out + 0.012),
        )
        trim.quad(
          0x969ca0,
          ring(0.321, a, out + 0.012),
          ring(0.321, b, out + 0.012),
          ring(0.259, b, out + 0.034),
          ring(0.259, a, out + 0.034),
        )
        trim.quad(
          i % 2 ? 0x5c626b : 0x30363a,
          ring(0.259, a, out + 0.034),
          ring(0.259, b, out + 0.034),
          ring(0.169, b, out + 0.03),
          ring(0.169, a, out + 0.03),
        )
        trim.quad(
          chrome,
          ring(0.169, a, out + 0.03),
          ring(0.169, b, out + 0.03),
          ring(0, 0, out + 0.047),
        )
      }
    }
    side(body, gold, x, 0.288, 1.054, prev, 5.844)
    for (const z of [-5.66, -3.69, -1.54, 1.9, 3.971])
      side(lamps, 0xe4862a, s * 1.258, 0.418, 0.478, z - 0.057, z + 0.057)
    side(trim, black, s * 1.253, 1.125, 2.704, -5.798, 5.814)
    body.box(0xdd9a24, 1.261 * s, 2.964, 0, 0.028, 0.028, 11.58)
    // Glazing and sliding vents. Both panes of each door use lower glass.
    const bays =
      s < 0
        ? [-5.831, -5.041, -3.619, -1.796, -1.101, 0.321, 2.107, 4.104, 5.526, 5.83]
        : [-4.628, -2.85, -0.98, 0.908, 2.739, 4.104, 5.824]
    for (let i = 1; i < bays.length; i++) {
      const a = bays[i - 1] + 0.022,
        b = bays[i] - 0.022
      if (s < 0 && [2, 5, 8].includes(i)) continue
      side(glass, 0x253743, s * 1.257, 1.152, 2.654, a, b)
      side(glass, 0x435460, s * 1.258, 1.154, 1.442, a, b)
      side(glass, 0x3f586b, s * 1.259, 2.296, 2.653, a, b)
      if (b - a > 1) {
        // Low-contrast grab rails and seats behind the reflected sky.
        for (let z = a + 0.295; z < b - 0.155; z += 0.624) {
          side(glass, 0x303f49, s * 1.261, 1.26, 1.603, z - 0.161, z + 0.108)
          side(glass, 0x485463, s * 1.262, 1.551, 1.624, z - 0.154, z + 0.108)
        }
        side(glass, 0x716141, s * 1.263, 1.173, 2.299, a + 0.161, a + 0.185)
        side(glass, 0x6c634b, s * 1.263, 2.133, 2.15, a, b)
        glass.quad(
          0x344553,
          [s * 1.264, 1.21, a + 0.063],
          [s * 1.264, 1.21, a + 0.21],
          [s * 1.264, 2.262, a + 0.799],
          [s * 1.264, 2.262, a + 0.654],
        )

        side(trim, black, s * 1.261, 2.311, 2.353, a, b - 0.264)
        side(trim, black, s * 1.261, 2.313, 2.651, b - 0.297, b - 0.266)
      }
    }
  }
  for (const z of doors) {
    side(trim, black, -1.261, 0.291, 2.686, z - doorWidth / 2, z + doorWidth / 2)
    for (const dir of sides) {
      const center = z + dir * 0.347,
        a = center - 0.308,
        b = center + 0.308
      side(body, yellow, -1.264, 0.369, 2.587, a, b)
      side(glass, 0x303f47, -1.266, 0.721, 2.484, a + 0.036, b - 0.036)
      side(glass, 0x4c6471, -1.268, 2.11, 2.484, a + 0.036, b - 0.036)
      side(trim, black, -1.269, 0.489, 0.609, center - 0.071, center + 0.071)
      const A = z + dir * 0.078,
        B = z + dir * 0.579
      trim.quad(0x171d21, [-1.271, 1.389, A], [-1.271, 1.44, A], [-1.271, 1.942, B], [-1.271, 1.891, B])
    }
    side(trim, chrome, -1.274, 0.303, 0.337, z - 0.666, z + 0.666)
  }
  // Engine grille on the driver's side, behind the final window.
  side(body, shade, 1.262, 1.139, 2.683, -5.714, -4.67)
  for (let i = 0; i < 18; i++)
    side(body, gold, 1.264, 1.164 + i * 0.082, 1.202 + i * 0.082, -5.713, -4.67)
  for (const z of [-2.183, 1.777, 4.952]) body.box(gold, 0.135, 3.116, z, 0.592, 0.105, 0.335)
  for (const z of [-3.547, -0.656, 2.603]) {
    body.box(shade, 0, 3.074, z, 1.08, 0.022, 0.882)
    body.box(yellow, 0, 3.11, z, 1.124, 0.055, 0.912)
  }
  body.box(gold, 0.336, 3.163, -5.028, 1.263, 0.234, 1.216)
  body.box(yellow, -0.774, 3.129, -5.053, 0.96, 0.181, 1.395)
  for (let i = 0; i < 8; i++)
    side(trim, black, -1.255, 3.089, 3.172, -5.714 + i * 0.164, -5.583 + i * 0.164)
  // Front, windscreen, wiper arms and inset destination panel.
  body.box(gold, 0, 0.622, 5.893, 2.328, 0.668, 0.146)
  trim.box(black, 0, 1.984, 5.887, 2.34, 2.108, 0.154)
  front(glass, 0x223444, 5.97, 1.036, 2.51, -1.11, 1.11)
  front(glass, 0x2d434e, 5.971, 1.085, 1.228, -1.108, 1.108)
  front(glass, 0x3e5664, 5.972, 2.31, 2.512, -1.108, 1.108)
  glass.quad(
    0x435f71,
    [-1.076, 1.284, 5.974],
    [-0.944, 1.284, 5.974],
    [0.097, 2.457, 5.974],
    [-0.091, 2.457, 5.974],
  )
  front(glass, 0x575b5c, 5.974, 1.169, 1.306, 0.243, 0.941)
  front(glass, 0x45494a, 5.975, 1.191, 1.264, 0.301, 0.931)
  front(glass, 0x59646c, 5.975, 1.267, 1.312, 0.399, 0.791)
  front(glass, 0x414854, 5.974, 1.246, 1.885, 0.612, 0.944)
  glass.quad(
    0x2c343a,
    [0.426, 1.297, 5.975],
    [0.908, 1.297, 5.975],
    [0.83, 1.633, 5.975],
    [0.541, 1.633, 5.975],
  )
  glass.quad(
    0x2c343a,
    [0.541, 1.633, 5.975],
    [0.83, 1.633, 5.975],
    [0.742, 1.696, 5.975],
    [0.608, 1.696, 5.975],
  )
  front(glass, 0x463f3e, 5.976, 1.677, 1.781, 0.635, 0.729)
  for (let i = 0; i < 12; i++) {
    const point = (a) => [0.679 + 0.102 * Math.cos(a), 1.826 + 0.138 * Math.sin(a), 5.977]
    glass.quad(
      i < 6 && i !== 5 ? 0x302e31 : 0x484444,
      point((i * tau) / 12),
      point(((i + 1) * tau) / 12),
      [0.679, 1.836, 5.977],
    )
  }
  front(trim, 0x323538, 5.972, 2.613, 2.941, -1.066, 1.066)
  front(trim, black, 5.968, 0.462, 0.493, -0.75, 0.75)
  front(body, yellow, half - 0.002, 0.283, 0.45, -0.774, 0.774)
  front(trim, chrome, half, 0.299, 0.421, -0.242, 0.242)
  // Rear engine hatch, vents, destination board and stacked round tail lights.
  body.box(gold, 0, 1.652, -5.903, 2.329, 2.73, 0.142)
  front(trim, black, -5.978, 1.353, 2.645, -1.011, 1.011)
  front(glass, 0x293943, -5.98, 1.405, 2.61, -0.964, 0.731)
  for (let i = 0; i < 4; i++)
    front(trim, 0x39414a, -5.982, 1.425, 2.594, 0.768 + i * 0.054, 0.783 + i * 0.054)
  front(trim, black, -5.977, 0.513, 0.535, -0.814, 0.814)
  front(trim, chrome, -half, 0.328, 0.45, -0.256, 0.256)
  for (const s of sides) {
    trim.box(black, s * 1.147, 0.844, 5.968, 0.046, 0.043, 0.009)
    trim.quad(
      black,
      [s * 1.004, 1.017, 5.977],
      [s * 1.017, 1.047, 5.977],
      [s * 0.328, 1.419, 5.977],
      [s * 0.311, 1.39, 5.977],
    )
    front(trim, black, 5.979, 1.31, 1.338, s * 0.09, s * 0.902)
    trim.quad(
      shade,
      [s * 0.702, 0.289, 5.973],
      [s * 0.73, 0.289, 5.973],
      [s * 0.968, 0.947, 5.973],
      [s * 0.95, 0.947, 5.973],
    )
    // Folded-in mirrors stay within the nominal body envelope.
    trim.box(black, s * 1.155, 2.494, 5.863, 0.22, 0.041, 0.087)
    trim.box(black, s * 1.179, 2.23, 5.911, 0.15, 0.373, 0.124)
    front(glass, 0x344a52, 5.976, 2.099, 2.37, s * 1.133, s * 1.23)
    for (const [x, y, face, col] of [
      [0.898, 0.616, 1, 0xfff3cb],
      [1.072, 0.616, 1, 0xfff1c5],
      [1.037, 0.367, 1, 0xfdebb7],
      [1.042, 1.108, -1, 0xf8341a],
      [1.042, 0.937, -1, 0xffa92b],
      [1.042, 0.767, -1, 0xd51e1e],
    ]) {
      const point = (r, a, z) => [s * x + r * Math.cos(a), y + r * Math.sin(a), face * z]
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10,
          b = ((i + 1) * tau) / 10
        trim.quad(black, point(0.071, a, 5.978), point(0.071, b, 5.978), point(0, 0, 5.978))
        lamps.quad(col, point(0.046, a, 5.981), point(0.046, b, 5.981), point(0, 0, 5.981))
      }
    }
  }
  // Original 5 × 7 light matrix. City name instead of a fictitious route.
  const glyphs = [
    [17, 27, 21, 17, 17, 17, 17],
    [14, 4, 4, 4, 4, 4, 14],
    [17, 17, 17, 31, 17, 17, 17],
    [14, 17, 16, 16, 16, 17, 14],
    [17, 18, 20, 24, 20, 18, 17],
  ]
  front(trim, black, -5.977, 2.698, 2.998, -0.522, 0.522)
  side(trim, black, -1.258, 2.694, 2.982, 2.346, 3.906)
  glyphs.forEach((rows, i) =>
    rows.forEach((bits, j) => {
      for (let k = 0; k < 5; k++)
        if (bits & (16 >> k)) {
          const offset = i * 6 + k - 14
          const X = offset * 0.046,
            Y = 2.89 - j * 0.038
          front(sign, 0xffac36, 5.983, Y, Y + 0.029, X - 0.016, X + 0.016)
          front(sign, 0xffad2b, -5.983, Y, Y + 0.029, -X * 0.683 - 0.012, -X * 0.683 + 0.012)
          side(sign, 0xffac36, -1.261, Y, Y + 0.029, 3.126 + X - 0.017, 3.126 + X + 0.017)
        }
    }),
  )
  for (const l of [body, trim, glass, lamps, sign]) l.end()
  return group
}

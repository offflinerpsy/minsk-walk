// Two street-level studies on the odd side of Independence Avenue. Dimensions
// are in metres along the surveyed OSM edge, +Z points towards the road.
// Photo references, inferred dimensions and limits are in docs/shops.md.
import * as T from 'three'
import { part, surface, line, lettering } from './avenueDetail.js'

const iron = 0x312e2f,
  bronze = 0x765137,
  gilt = 0xf2bf57,
  granite = 0x6f3b34,
  chalk = 0xefe7d5,
  shadow = 0x62564a,
  limestone = 0xdacdb6,
  darkStone = 0xb8a692,
  sides = [-1, 1]
const halfPipe = new T.CylinderGeometry(1, 1, 1, 16, 1, true, -Math.PI / 2, Math.PI).rotateX(
  -Math.PI / 2,
)
const rim = new T.RingGeometry(0.92, 1, 16, 1, 0, Math.PI)
const platter = new T.CylinderGeometry(1, 1, 1, 12, 1, false, -Math.PI / 2, Math.PI)
const rail = new T.CylinderGeometry(1, 1, 1, 12, 1, true, -Math.PI / 2, Math.PI)
const orb = new T.SphereGeometry(1, 7, 4)
const blossom = new T.IcosahedronGeometry(1, 0)
const planter = new T.CylinderGeometry(0.5, 0.33, 0.35, 12)
const shade = new T.CylinderGeometry(0.23, 0.61, 1, 8)
function flowers(g, x, y) {
  part(g, 0x9e9486, x, y + 0.17, 0.64, 1, 1, 1, planter)
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      r = 0.35 * Math.sqrt(i / 12),
      z = 0.64 + r * Math.sin(a),
      u = x + r * Math.cos(a)
    const h = y + 0.56 - 0.13 * r + 0.053 * Math.sin(i * 4)
    surface(
      part(g, i % 2 ? 0x62823d : 0x4b6433, u, h - 0.07, z, 0.195, 0.138, 0.185, blossom),
      'flowers',
    )
    surface(
      part(g, i % 3 ? 0xf3e6c9 : 0xb83f52, u, h + 0.047, z, 0.071, 0.055, 0.08, blossom),
      'flowers',
    )
  }
}

function arch(w, h, round) {
  const p = new T.Shape(),
    r = w / 2
  p.moveTo(-r, 0)
  p.lineTo(r, 0)
  if (round) p.absarc(0, h - r, r, 0, Math.PI, false)
  else p.lineTo(r, h)
  p.lineTo(-r, h - (round ? r : 0))
  p.closePath()
  return p
}
function archFace(g, c, x, y, z, w, h, round = true) {
  return part(g, c, x, y, z, 1, 1, 1, new T.ShapeGeometry(arch(w, h, round), 8))
}
function trim(g, c, x, y, z, r) {
  part(g, c, x, y, z, r, r, 1, rim)
}
function glow(g, c, x, y, z, w, h, d = 0) {
  return surface(part(g, c, x, y, z, w, h, d), 'gilt')
}

const covers = [0x9c302a, 0x326882, 0xcda24e, 0x486c52, 0xeee1bf, 0x754437, 0x525576, 0xd89066]
function books(g, x, w, i) {
  const breadth = w * 0.85
  for (const s of sides) {
    part(g, bronze, x + s * (breadth * 0.5 - 0.019), 1.22, -0.81, 0.045, 1.52, 0.33)
    for (let j = 0; j < 2; j++)
      part(
        g,
        bronze,
        x + s * (breadth * 0.5 - 0.041),
        0.575 + j * 0.25,
        -0.234 - j * 0.25,
        0.036,
        0.35 + j * 0.49,
        0.066,
      )
  }
  // Separate title covers and the spines on the rear rack by half a metre.
  for (let j = 0; j < 3; j++) {
    const y = 0.76 + j * 0.51
    part(g, bronze, x, y, -0.8, breadth, 0.052, 0.27)
    for (let k = 0; k < 17; k++) {
      const h = 0.276 + 0.07 * Math.sin(5 * k + 3 * j + i)
      glow(
        g,
        covers[(k + 2 * i + j * 5) % 8],
        x + ((k - 8) * breadth) / 17,
        y + h / 2 + 0.02,
        -0.71,
        breadth / 18,
        h,
      )
    }
  }
  for (let row = 0; row < 2; row++) {
    const y = 0.75 + row * 0.5,
      z = -0.23 - row * 0.25
    part(g, 0xa58a68, x, y, z, breadth, 0.036, 0.18)
    for (let k = 0; k < 6; k++) {
      const a = x + ((k - 2.5) * breadth) / 6,
        b = breadth * 0.102,
        h = 0.3 + 0.05 * Math.cos(k + row + i)
      const cover = covers[(i + k * 5 + row * 2) % 8]
      glow(g, cover, a, y + h / 2 + 0.016, z, b, h, 0.052)
      const ink = cover === 0xeee1bf ? bronze : chalk
      const variant = (k + i + 3 * row) % 4
      glow(g, ink, a, y + h * 0.83, z + 0.032, b * (variant === 0 ? 0.59 : 0.72), 0.014)
      glow(g, ink, a, y + h * 0.74, z + 0.032, b * 0.41, 0.008)
      if (variant === 1)
        part(g, ink, a, y + h * 0.36, z + 0.036, b * 0.32, b * 0.32, 0.023, blossom)
      else if (variant === 2)
        line(g, ink, a - b * 0.38, y + h * 0.19, a + b * 0.39, y + h * 0.61, z + 0.035, 0.032)
      else {
        part(g, ink, a, y + h * 0.38, z + 0.035, b * 0.68, 0.1)
        part(g, covers[(i + k + 1) % 8], a, y + h * 0.35, z + 0.039, b * 0.66, 0.052)
      }
    }
  }
}
function counter(g, x, w, i) {
  const wood = 0x915a40
  // A back-lit serving cabinet, visible between the street-side seats.
  const width = w * 0.8
  part(g, 0x563529, x, 1.16, -1.089, width, 0.795)
  for (const s of sides) part(g, wood, x + s * (width * 0.5 - 0.025), 1.5, -1.041, 0.051, 1.75)
  for (let row = 0; row < 2; row++) {
    const y = 1.49 + row * 0.394
    part(g, bronze, x, y, -1.041, width, 0.057, 0.114)
    glow(g, 0xb59466, x, y - 0.03, -0.978, width * 0.948, 0.021)
    for (let k = 0; k < 10; k++) {
      const u = x + (k - 4.5) * width * 0.09,
        height = 0.17 + 0.073 * Math.sin(i + k + row)
      const pack = [0x4b372b, 0x78503d, 0x365455, 0xa98b5f, 0x6b382e][(i + k * 3 + row) % 5]
      glow(g, pack, u, y + 0.027 + height / 2, -1.045, width * 0.066, height)
      glow(g, 0xcbb58d, u, y + 0.024 + height * 0.63, -1.039, width * 0.05, 0.034)
    }
  }
  part(g, wood, x, 2.28, -1.04, width, 0.14)
  glow(g, 0xf4d2a2, x, 2.205, -1.02, width * 0.945, 0.022)
  part(g, wood, x, 1.01, -0.54, w - 0.18, 0.08, 0.55)
  for (const s of sides) {
    const a = x + s * w * 0.237
    part(g, iron, a, 0.69, -0.51, 0.07, 0.56, 0.07)
    part(g, wood, a, 0.69, -0.72, 0.44, 0.09, 0.48)
    part(g, wood, a, 0.94, -0.91, 0.42, 0.41, 0.07)
    const glass = a + s * 0.1
    glow(g, 0xe2c397, glass, 1.133, -0.48, 0.105, 0.16, 0.105)
    part(g, 0x5c3324, glass, 1.202, -0.48, 0.112, 0.026, 0.11)
    part(g, chalk, a - s * 0.23, 1.072, -0.44, 0.35, 0.023, 0.23)
    for (let k = 0; k < 2; k++)
      surface(
        part(
          g,
          k ? 0xac6634 : 0xe4a95c,
          a - s * 0.23 + 0.056 * k,
          1.12,
          -0.44,
          0.104,
          0.06,
          0.066,
          orb,
        ),
        'flowers',
      )
  }
  if (i % 2 === 0) {
    part(g, bronze, x, 2.9, -0.57, 0.022, 1.25, 0.024)
    part(g, 0xbb7743, x, 2.29, -0.57, 0.46, 0.22, 0.46, shade)
    glow(g, 0xffcf7d, x, 2.17, -0.57, 0.41, 0.052, 0.42)
  }
}

function doors(g, x, w, y, book) {
  const frame = book ? 0x482825 : 0x88837a,
    width = Math.min(w - 0.1, 2)
  for (const s of sides) {
    const center = x + s * width * 0.25
    part(g, frame, center, y + 1.18, -0.74, width * 0.497, 2.36, 0.11)
    surface(part(g, 0x323d43, center, y + 1.46, -0.678, width * 0.42, 1.55), 'display')
    part(g, shadow, center, y + 0.39, -0.67, width * 0.41, 0.45)
    part(g, frame, center, y + 0.39, -0.654, width * 0.37, 0.39)
    part(g, frame, center, y + 1.7, -0.645, width * 0.425, 0.07, 0.05)
    const handle = x + s * 0.14
    part(g, gilt, handle, y + 1.1, -0.565, 0.038, 0.48, 0.055)
    for (const j of [-0.19, 0.19]) part(g, bronze, handle, y + 1.1 + j, -0.601, 0.05, 0.045, 0.12)
  }
  part(g, frame, x, y + 2.42, -0.69, w, 0.11, 0.14)
  const n = book ? 2 : 3
  for (let j = 0; j < n; j++)
    part(
      g,
      book ? granite : 0xb5ac99,
      x,
      y - 0.09 - j * 0.135,
      -0.28 + j * 0.15,
      w + 0.3,
      0.18,
      1.55 + j * 0.3,
    )
}

// Each aperture is cut through the street wall, with solid reveals, a soffit,
// and a single continuous pane beyond the opaque frame.
function showcase(g, wall, x, y, w, h, kind, i, round = false) {
  const door = kind === 'door',
    book = kind === 'books',
    c = book ? iron : bronze
  const hole = arch(w, h, round)
  const pts = hole.getPoints(8).map((p) => p.add(new T.Vector2(x, y)))
  wall.holes.push(new T.Path(pts))
  const r = w / 2,
    span = h - (round ? r : 0),
    head = y + span
  surface(archFace(g, 0x292b2e, x, y, -1.13, w + 0.03, h + 0.02, round), 'display')
  for (const s of sides) {
    part(g, shadow, x + s * (r + 0.03), y + span / 2, -0.54, 0.06, span, 1.17)
    part(g, c, x + s * (r - 0.048), y + span / 2, -0.065, 0.095, span, 0.11)
    part(g, door ? chalk : darkStone, x + s * (r + 0.092), y + span / 2, 0.044, 0.175, span, 0.12)
  }
  if (round) {
    part(g, shadow, x, head, -0.565, r, r, 1.14, halfPipe)
    trim(g, c, x, head, -0.035, r)
    trim(g, shadow, x, head, 0.039, r + 0.105)
    trim(g, chalk, x, head, 0.063, r + 0.215)
    trim(g, limestone, x, head, 0.093, r + 0.31)
  } else {
    part(g, shadow, x, head + 0.01, -0.55, w, 0.09, 1.19)
    part(g, c, x, head - 0.06, -0.066, w, 0.12, 0.11)
  }
  const sill = book ? granite : 0x89847c
  part(g, sill, x, y - 0.064, -0.375, w + 0.23, 0.133, 1.5)
  part(g, c, x, y + 0.041, -0.063, w, 0.083, 0.1)
  const bar = round ? head - 0.02 : y + h * 0.72
  part(g, c, x, bar, -0.066, w, 0.074, 0.123)
  glow(g, 0xf5d6a1, x, head - 0.11, -0.85, w * 0.83, 0.047, 0.11)
  if (!door) {
    archFace(g, 0xffffff, x, y, -0.121, w, h, round).userData.showcasePane = true
    if (kind === 'other') return
    const props = new T.Group()
    props.position.y = y - 0.44
    g.add(props)
    if (kind === 'books') books(props, x, w, i)
    if (kind === 'cafe') {
      part(g, bronze, x, bar - 0.39, -0.059, w, 0.058, 0.102)
      counter(props, x, w, i)
    }
  }
}

function windows(g, x, y, w, h, lit, arched = false) {
  const tag = lit % 8 === 1 ? 'cool' : lit % 5 <= 1 ? 'lit' : 'dark'
  archFace(g, shadow, x, y - 0.068, 0.037, w + 0.28, h + 0.2, arched)
  surface(archFace(g, 0x464748, x, y, 0.055, w, h, arched), tag)
  part(g, bronze, x, y + h * 0.5, 0.079, 0.051, h)
  part(g, bronze, x, y + h * 0.69, 0.085, w, 0.055)
  part(g, limestone, x, y - 0.077, 0.096, w + 0.37, 0.109, 0.23)
}
function balcony(g, x, y) {
  for (const [c, offset, r, h] of [
    [shadow, -0.13, 0.8, 0.105],
    [darkStone, -0.05, 0.95, 0.12],
    [chalk, 0.035, 1.04, 0.1],
    [iron, 0.74, 1.01, 0.048],
  ])
    part(g, c, x, y + offset, 0.02, r, h, r, c === iron ? rail : platter)
  for (let j = 0; j <= 10; j++) {
    const a = (Math.PI * j) / 10
    part(g, iron, x + Math.cos(a) * 0.97, y + 0.405, 0.02 + 0.97 * Math.sin(a), 0.031, 0.66, 0.031)
  }
}
function bookshop(g, wall, w) {
  const bays = [-16.8, -12.0, -7.25, -2.7, 2.2, 7.45, 12.6, 17.05]
  for (const [i, x] of bays.entries()) {
    const door = i === 5,
      narrow = i === 3,
      width = door || narrow ? 1.85 : 3.14
    showcase(g, wall, x, door ? 1.3 : 1.52, width, door ? 3.43 : 3.21, door ? 'door' : 'books', i)
    if (door) doors(g, x, width, 1.3, true)
    const slim = door || narrow
    windows(g, x, 6.27, slim ? 1.09 : 1.59, 2.2, i, true)
    trim(g, 0x9e8e7d, x, 8.47 - (slim ? 0.545 : 0.795), 0.11, slim ? 0.74 : 1.02)
    for (let j = 0; j < 3; j++) windows(g, x, 9.06 + j * 2.36, slim ? 1.03 : 1.48, 1.58, i + 3 * j)
    if (slim) balcony(g, x, 8.92)
    else if (i % 2 === 0) balcony(g, x, 11.31)
    if (!slim) {
      part(g, iron, x, 5.89, 0.22, 0.035, 0.035, 0.43)
      part(g, shadow, x, 5.87, 0.46, 0.271, 0.094, 0.14)
      glow(g, 0xf9db9d, x, 5.818, 0.46, 0.201, 0.028, 0.103)
    }
  }
  part(g, granite, 0, 0.86, 0.079, w, 0.71, 0.178)
  flowers(g, 5.73, 0.94)
  flowers(g, 9.19, 0.91)
  part(g, 0x8a4539, 0, 1.195, 0.115, w, 0.095, 0.239)
  for (const [label, x, width, h] of [
    ['КНІГАРНЯ', -7.25, 3.43, 0.63],
    ['ЦЭНТРАЛЬНАЯ', 7.45, 12.88, 0.61],
    ['КНІГАРНЯ', 16.52, 4.2, 0.57],
  ]) {
    part(g, 0x473e35, x, 5.325, 0.08, width + 0.1, 0.051, 0.12)
    lettering(g, label, x, 5.34, 0.173, width, h, gilt, 0.65)
  }
  // Open-book monogram and memorial plate on the stone pier.
  for (const s of sides) {
    line(g, 0x2c7150, 7.45, 3.94, 7.45 + s * 0.48, 4.47, -0.27, 0.128, 0.09)
    line(g, 0x2c7150, 7.45, 4.22, 7.45 + s * 0.48, 4.63, -0.27, 0.087, 0.085)
  }
  part(g, 0x564f46, -4.62, 3, 0.084, 0.813, 1.3, 0.137)
  for (let i = 0; i < 6; i++)
    part(g, 0xc1a780, -4.62, 3.21 - 0.08 * i, 0.157, i === 5 ? 0.31 : 0.53, 0.025)
}

function marketPortal(g, x, y) {
  const red = 0xb01529
  for (const s of sides) {
    const a = x + s * 1.91
    surface(part(g, limestone, a, y + 2.62, 0.123, 0.52, 5.15, 0.29), 'sandstone')
    for (let j = -2; j <= 2; j++) part(g, 0xa89a83, a + j * 0.093, y + 2.56, 0.272, 0.031, 4.17)
    for (const [h, w, d] of [
      [0.22, 0.69, 0.38],
      [0.36, 0.57, 0.36],
      [3.45, 0.56, 0.33],
      [4.76, 0.58, 0.35],
      [5.16, 0.73, 0.47],
    ]) {
      part(g, chalk, a, y + h, 0.13, w, 0.085, d)
    }
    for (let j = -1; j <= 1; j++)
      line(g, chalk, a + j * 0.07, y + 4.775, a + j * 0.23, y + 5.13, 0.301, 0.073, 0.092)
    part(g, bronze, x + s * 1.42, y + 3.43, 0.56, 0.046, 0.079, 1.29)
    line(g, bronze, x + s * 1.42, y + 2.91, x + s * 1.42, y + 3.45, 0.082, 0.06, 0.147)
  }
  surface(part(g, limestone, x, y + 5.46, 0.144, 4.55, 0.49, 0.347), 'sandstone')
  for (let j = -1; j <= 1; j++) {
    for (const s of sides)
      line(g, chalk, x + 1.34 * j, y + 5.33, x + 1.34 * j + 0.54 * s, y + 5.54, 0.343, 0.08, 0.091)
    part(g, 0xc0aa86, x + 1.34 * j, y + 5.44, 0.334, 0.087, 0.087, 0.066, orb)
  }
  part(g, chalk, x, y + 5.76, 0.239, 4.79, 0.133, 0.53)
  // Barrel awning on three bowed rails.
  for (let j = -3; j < 3; j++) {
    const a = j * 0.47,
      b = a + 0.47
    for (const depth of [0.18, 0.69, 1.2])
      line(
        g,
        bronze,
        x + a,
        y + 3.81 - a * a * 0.19,
        x + b,
        y + 3.81 - b * b * 0.19,
        depth,
        0.046,
        0.051,
      )
    const top = part(
      g,
      0xffffff,
      x + 0.5 * (a + b),
      y + 3.81 - 0.095 * (a * a + b * b),
      0.69,
      0.47 * Math.hypot(1, 0.19 * (a + b)),
      1.065,
    )
    top.rotation.order = 'ZXY'
    top.rotation.x = Math.PI / 2
    top.rotation.z = Math.atan(-0.19 * (a + b))
    top.userData.showcasePane = true
  }
  part(g, bronze, x, y + 2.935, 0.31, 3.25, 0.923, 0.23)
  glow(g, 0xb99862, x, y + 2.935, 0.432, 3.19, 0.88)
  glow(g, red, x, y + 2.935, 0.451, 3.12, 0.805)
  lettering(g, 'ЦЕНТРАЛЬНЫЙ', x, y + 3.03, 0.523, 2.9, 0.285, chalk, 0.7)
  glow(g, 0x997343, x, y + 2.6, 0.502, 2.18, 0.32, 0.041)
  lettering(g, 'УНИВЕРСАМ', x, y + 2.6, 0.574, 1.97, 0.196, chalk, 0.6)
  glow(g, red, x, y + 3.49, 0.525, 0.47, 0.42, 0.064)
  lettering(g, 'Ц', x, y + 3.515, 0.616, 0.28, 0.25, gilt)
}

function market(g, wall, w) {
  // The two mapped entrances stand 65.9 m apart. The pavement climbs by
  // roughly 1.55 m along this entire elevation. Step the granite at each pier.
  const pitch = 6.59
  for (let i = -4; i <= 10; i++) {
    const x = -20.5 + i * pitch,
      level = 0.61 + 0.0145 * x,
      door = i === 0 || i === 10,
      cafe = i >= 1 && i < 8
    const width = door ? 3.18 : 2.91,
      y = level + (door ? 0.42 : 0.46)
    const head = i === 0 ? 5.68 : 6.07
    showcase(g, wall, x, y, width, head - y, door ? 'door' : cafe ? 'cafe' : 'other', i, true)
    if (door) {
      doors(g, x, width, y, false)
      if (i === 0) marketPortal(g, x, y)
    } else {
      for (const s of sides) {
        const a = x + s * 2.08
        surface(part(g, 0x373632, a, (y + 4.12) / 2, 0.045, 0.69, 4.12 - y), 'curtains')
        for (const j of sides) part(g, bronze, a + j * 0.36, (y + 4.12) / 2, 0.071, 0.057, 4.12 - y)
        part(g, limestone, a, 4.23, 0.093, 0.95, 0.141, 0.214)
      }
      if (cafe) {
        part(g, iron, x, y + 0.28, 0.29, 2.94, 0.04, 0.05)
        part(g, iron, x, y + 0.084, 0.29, 2.94, 0.04, 0.05)
        for (let j = -6; j <= 6; j++)
          part(g, iron, x + 0.217 * j, y + 0.195, 0.291, 0.031, 0.29, 0.043)
      }
    }
    part(g, 0x938a81, x, level - 0.082, 0.116, pitch, 0.79, 0.29)
    part(g, 0xb6ab99, x, level + 0.32, 0.161, pitch, 0.116, 0.38)
    const pier = x + pitch / 2
    part(g, limestone, pier, 4.48, 0.101, 0.52, 8.92, 0.24)
    part(g, chalk, pier, 4.29, 0.135, 0.63, 0.102, 0.27)
    part(g, chalk, pier, 8.88, 0.161, 0.66, 0.19, 0.35)
    for (let k = 0; k < 4; k++) {
      const yy = [6.67, 9.41, 11.58, 13.85][k]
      for (const s of sides) {
        const a = x + s * 1.61
        windows(g, a, yy, 1.17, k === 1 ? 1.23 : 1.53, i + s + 5 * k + 12)
        if (k === 0 || k === 3) part(g, chalk, a, yy + 1.65, 0.127, 1.61, 0.12, 0.28)
      }
    }
    if (i === 1 || i === 6) {
      const board = new T.Group()
      board.position.set(pier, 4.08, 0.85)
      board.rotation.y = Math.PI / 2
      part(board, bronze, 0, 0, 0, 1.17, 2.77, 0.25)
      for (const s of sides) {
        const side = new T.Group()
        side.rotation.y = s < 0 ? Math.PI : 0
        glow(side, 0xb02529, 0, 0, 0.136, 1.102, 2.67)
        for (const [j, c] of Array.from('УНИВЕРСАМ').entries())
          lettering(side, c, 0, 1.09 - j * 0.273, 0.196, 0.289, 0.209, chalk)
        board.add(side)
      }
      g.add(board)
    }
  }
  for (const s of sides) {
    const edge = s < 0 ? -20.5 - pitch * 4.5 : -20.5 + pitch * 10.5
    const x = (edge + (s * w) / 2) * 0.5
    part(g, 0x938a81, x, 0.528 + 0.0145 * x, 0.115, w / 2 - Math.abs(edge), 0.79, 0.29)
    for (let k = 0; k < 4; k++) windows(g, x, [6.67, 9.41, 11.58, 13.85][k], 1.17, 1.3, k)
    windows(g, x, 1.37 + 0.0145 * x, 1.61, 2.46, 2)
  }
  for (const h of [8.98, 10.98]) part(g, chalk, 0, h, 0.127, w, 0.178, 0.34)
}

export function shopElevation(id, w, u, v, h) {
  const book = id === 25434675
  if ((!book && id !== 25432666) || h < 15.7) return null
  const [width, angle] = book ? [39.01, 0.669] : [109.34, 0.682]
  if (Math.abs(w - width) > 0.48 || v * Math.sin(angle) - u * Math.cos(angle) < 0.999) return null
  const g = new T.Group()
  g.name = book ? 'book-shop' : 'central-market'
  const wall = new T.Shape()
  wall.moveTo(-w / 2, -1)
  wall.lineTo(w / 2, -1)
  wall.lineTo(w / 2, h)
  wall.lineTo(-w / 2, h)
  wall.closePath()
  if (book) bookshop(g, wall, w)
  else market(g, wall, w)
  surface(
    part(g, book ? darkStone : 0xe5dac5, 0, 0, 0, 1, 1, 1, new T.ShapeGeometry(wall)),
    book ? 'dressed' : 'sandstone',
  )
  for (const [y, depth, thickness, c] of [
    [h - 0.52, 0.255, 0.179, limestone],
    [h - 0.37, 0.43, 0.111, chalk],
    [h - 0.19, 0.63, 0.132, limestone],
    [h - 0.06, 0.69, 0.124, 0x8c8984],
  ])
    part(g, c, 0, y, depth * 0.46, w, thickness, depth)
  return g
}

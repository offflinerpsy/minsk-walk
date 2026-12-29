import * as T from 'three'
import parts from '../../models/trade-unions.json' with { type: 'json' }
import { ground } from '../geo.js'
import { xy0, angle, span, stepsSpec, support } from './trade-unions-walk.js'

// OSM way 25327558. The short southwest edge looks towards October Square.
// Local +X runs along the front, +Z out to the square, +Y up; metres throughout.
export const way = 25327558
export const origin = xy0
export const yaw = angle
const W = span,
  D = Math.hypot(65.5, 52)
export const dimensions = Object.freeze({
  width: W,
  depth: D,
  outerPitch: 4.06,
  columns: 10,
  columnZ: -1.64,
  arcadeZ: -7.75,
  floor: 1.46,
  shaftRadius: 0.66,
  archRadius: 1.215,
  capitalTop: 13.14,
  pedimentSill: 15.3,
  pedimentRise: 6.15,
  farDistance: 150,
})
export const at = (x, z) => [
  origin[0] + Math.cos(yaw) * x + Math.sin(yaw) * z,
  origin[1] - Math.sin(yaw) * x + Math.cos(yaw) * z,
]
const rounded = (v) => +v.toFixed(4),
  datum = ground(...origin)
export const pose = (x, z, a, b, h) =>
  [...at(x, z), 1.77, ...at(a, b), datum + h - support(...at(a, b),ground)].map(rounded)
const mats = new Map(),
  glbParts = new Map(),
  cube = new T.BoxGeometry()
const mat = (c) => {
  if (!mats.has(c)) mats.set(c, new T.MeshLambertMaterial({ color: c }))
  return mats.get(c)
}
const C = {
  ochre: 0xcdb987,
  cream: 0xeee2bc,
  light: 0xffefd1,
  shade: 0xb19b75,
  side: 0xe1d2ab,
  granite: 0x9e8273,
  riser: 0x785d52,
  glass: 0x38474e,
  frame: 0x403b34,
  brass: 0xa98251,
  roof: 0x8f4f48,
  lining: 0x655b50,
  statue: 0xe6dcce,
}
function group(g, n, x = 0, y = 0, z = 0) {
  const q = new T.Group()
  q.name = n
  q.position.set(x, y, z)
  g.add(q)
  return q
}
function mesh(g, n, c, geo, x, y, z, w = 1, h = 1, d = 1) {
  const o = new T.Mesh(geo, mat(c))
  o.name = n
  o.position.set(x, y, z)
  o.scale.set(w, h, d)
  g.add(o)
  return o
}
const box = (g, n, c, x, y, z, w, h, d) => mesh(g, n, c, cube, x, y, z, w, h, d)
function converted(name) {
  if (glbParts.has(name)) return glbParts.get(name)
  const p = parts[name],
    geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      p.verts.map((t) => t / 1000),
      3,
    ),
  )
  geo.setIndex(p.index)
  const f = geo.toNonIndexed()
  f.computeVertexNormals()
  glbParts.set(name, f)
  return f
}
const compiled = (g, name, c, x, y, z, w = 1, h = 1, d = 1) =>
  mesh(g, name, c, converted(name), x, y, z, w, h, d)
function slab(g, n, c, pts, z, d) {
  const geom = new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), {
    depth: d,
    bevelEnabled: false,
  })
  return mesh(g, n, c, geom, 0, 0, z)
}
function strip(g, n, c, x, y, X, Y, z, th, d) {
  const m = box(g, n, c, (x + X) / 2, (y + Y) / 2, z, Math.hypot(X - x, Y - y), th, d)
  m.rotation.z = Math.atan2(Y - y, X - x)
  return m
}
const tier = (g, n, c, y, z, w, h, d) => box(g, n, c, 0, y, z, w, h, d)
const cylGeo = new Map()
function cyl(g, n, c, x, y, z, r, h, rt = r, segs = 12) {
  const k = [rt / r, segs].join('/')
  if (!cylGeo.has(k)) cylGeo.set(k, new T.CylinderGeometry(rt / r, 1, 1, segs))
  return mesh(g, n, c, cylGeo.get(k), x, y, z, r, h, r)
}
const baseGrid = Array.from({ length: 10 }, (_, i) => (i - 4.5) * dimensions.outerPitch)
export const columnCenters = Object.freeze(baseGrid)
const deck = dimensions.floor,
  zc = dimensions.columnZ,
  back = dimensions.arcadeZ,
  cap = dimensions.capitalTop
function column(g, x, near) {
  const a = group(g, 'colonnade / column', x, deck, zc)
  box(a, 'square plinth', C.cream, 0, 0.08, 0, 1.84, 0.16, 1.84)
  if (!near) {
    cyl(a, 'base', C.cream, 0, 0.26, 0, 0.84, 0.22)
    cyl(a, 'shaft', C.cream, 0, 5.47, 0, 0.67, 10.2, 0.58, 10)
    cyl(a, 'far capital', C.light, 0, 10.87, 0, 0.61, 1.03, 0.89, 8)
    box(a, 'abacus', C.cream, 0, 11.49, 0, 1.95, 0.38, 1.95)
    return
  }
  compiled(a, 'foot', C.cream, 0, 0.16, 0)
  compiled(a, 'shaft', C.cream, 0, 0.59, 0)
  compiled(a, 'bell', C.ochre, 0, 10.28, 0)
  for (let i = 0; i < 12; i++) {
    const az = (i * Math.PI) / 6
    for (const [r, y, angle, scale] of [
      [0.619, 10.34, az, 0.88],
      [0.73, 10.62, az + Math.PI / 12, 0.7],
    ]) {
      const leaf = group(a, 'acanthus', Math.sin(angle) * r, y, Math.cos(angle) * r)
      leaf.rotation.y = angle
      const l = compiled(leaf, 'leaf', C.light, 0, 0, 0, scale, scale, 1)
      l.rotation.x = 0.25
    }
  }
  for (let i = 0; i < 4; i++) {
    const ang = Math.PI / 4 + (i * Math.PI) / 2,
      p = group(a, 'corner volute', Math.sin(ang) * 0.8, 11.13, Math.cos(ang) * 0.8)
    p.rotation.y = ang
    const v = mesh(p, 'scroll', C.light, new T.TorusGeometry(0.135, 0.057, 5, 12), 0, 0, 0)
    v.rotation.z = 0.4
  }
  box(a, 'capital bed', C.shade, 0, 11.35, 0, 1.88, 0.16, 1.88)
  box(a, 'abacus', C.cream, 0, 11.545, 0, 2.0, 0.27, 2.0)
}
function steps(g) {
  // Each lower tread has a ground-return skirt. Do not suspend it off the middle datum on a slope.
  for (let i = 0; i < 8; i++) {
    const {top,front,back:far,width} = stepsSpec[i]
    const floor = -2.25
    box(
      g,
      'continuous step ' + (i + 1),
      i % 2 ? C.granite : 0xa58a79,
      0,
      (top + floor) / 2,
      (front + far) / 2,
      width,
      top - floor,
      front - far,
    )
  }
  tier(g, 'portico floor', C.granite, deck / 2 - 0.53, -(D + 4) / 2, W - 0.45, deck + 1.06, D - 4)
}
function arch(g, x, width = 1, side = false, near = true) {
  const spr = side ? 3.54 : 5.62,
    s = side ? 0.7 : 1
  const bay = group(g, side ? 'lower side light' : 'door and round-headed transom', x, 0, back)
  const edge = 1.215 * s,
    y0 = deck + 0.02,
    b = spr - y0
  // The glazing is behind both the outer stone moulding and the timber frame.
  box(bay, 'recess / opening', C.lining, 0, (spr + y0) / 2, 0.025, 2.78 * s, b, 0.22)
  box(bay, 'pair of doors', side ? C.frame : C.brass, 0, (spr + y0) / 2, 0.16, edge * 2, b, 0.2)
  for (const sg of [-1, 1]) {
    box(
      bay,
      'recessed glazing',
      C.glass,
      sg * edge * 0.49,
      (spr + y0) / 2 + 0.34,
      0.27,
      edge * 0.77,
      b - 0.97,
      0.045,
    )
    box(bay, 'stone jamb', C.cream, sg * (edge + 0.12 * s), (spr + y0) / 2, 0.33, 0.2 * s, b, 0.36)
  }
  if (!side) {
    // The 2019 door-repair photographs show a square-paned transom over a
    // projecting straight door hood, below the curved lunette. Not a tall doorway.
    const hood = 4.30
    box(bay, 'glazed panel over door', C.glass, 0, (hood + spr) / 2, .324, edge * 1.89, spr - hood, .07)
    for (const n of [-1, 0, 1]) box(bay, 'rectangular transom mullion', C.frame, n * edge * .46, (hood + spr) / 2, .369, .064, spr - hood, .055)
    box(bay, 'projecting stone door hood', C.cream, 0, hood - .025, .55, (edge + .30) * 2, .14, .81)
    box(bay, 'door hood moulding', C.cream, 0, hood + .070, .57, (edge + .35) * 2, .07, .92)
  }
  const face = new T.Shape()
  face.moveTo(-edge, 0)
  face.absarc(0, 0, edge, Math.PI, 0, true)
  face.lineTo(-edge, 0)
  mesh(bay, 'lunette glazing', C.glass, new T.ShapeGeometry(face, near ? 22 : 9), 0, spr, 0.16)
  compiled(bay, 'archive', C.cream, 0, spr, 0.28, s, s, s)
  box(bay, 'transom', C.frame, 0, spr, 0.275, edge * 2, 0.11, 0.12)
  if (!near) return
  for (let i = 1; i < 6; i++) {
    const a = (i * Math.PI) / 6
    strip(
      bay,
      'radial glazing bar',
      C.frame,
      0,
      spr,
      Math.cos(a) * edge,
      spr + Math.sin(a) * edge,
      0.25,
      0.048,
      0.065,
    )
  }
}
function windows(g, x, lo, hi, w, z, near) {
  const y = (lo + hi) / 2,
    h = hi - lo
  box(g, 'window recess', C.shade, x, y, z, w + 0.23, h + 0.17, 0.19)
  box(g, 'window', C.glass, x, y, z + 0.115, w, h, 0.09)
  for (const s of [-1, 1]) {
    box(g, 'jamb', C.cream, x + s * (w / 2 + 0.08), y, z + 0.17, 0.13, h + 0.12, 0.16)
  }
  if (near) {
    box(g, 'mullion', C.frame, x, y, z + 0.17, 0.08, h, 0.11)
    box(g, 'crossbar', C.frame, x, lo + h * 0.61, z + 0.17, w, 0.1, 0.11)
  }
  box(g, 'sill', C.cream, x, lo - 0.1, z + 0.2, w + 0.47, 0.2, 0.35)
}
function shell(g, near) {
  const f = back - 0.44,
    rear = -D + 0.35,
    w = W - 0.64
  tier(g, 'body', C.side, 7.98, (f + rear) / 2, w, 17.02, f - rear)
  tier(g, 'rear stone course', C.granite, 0.53, (f + rear) / 2, w + 0.16, 2.45, f - rear + 0.1)
  tier(g, 'eaves / side', C.ochre, 16.44, (f + rear) / 2, w + 0.29, 0.43, f - rear + 0.11)
  slab(
    g,
    'gable roof',
    C.roof,
    [
      [-w / 2, 16.63],
      [0, 19.35],
      [w / 2, 16.63],
    ],
    rear,
    f - rear,
  )
  // On the rear plane three high central openings; narrow lower lights beside them.
  for (const x of [-4.06, 0, 4.06]) {
    arch(g, x, 1, false, near)
    windows(g, x, 8.85, 12.8, 2.16, back - 0.22, near)
  }
  for (const x of [-16.24, -12.18, -8.12, 8.12, 12.18, 16.24]) {
    arch(g, x, 1, true, near)
    windows(g, x, 5.75, 7.76, 0.92, back - 0.23, near)
    windows(g, x, 9.87, 11.6, 1.18, back - 0.23, near)
  }
  for (const h of [8.5, 8.76, 13.66]) tier(g, 'back course', C.cream, h, back - 0.1, w, 0.12, 0.43)
  for (const x of baseGrid) {
    box(g, 'attached pilaster', C.cream, x, 7.36, back - 0.04, 1.26, 11.73, 0.43)
    box(g, 'pilaster capital', C.ochre, x, 12.61, back + 0.04, 1.53, 0.73, 0.55)
    if (near)
      for (const j of [-2, -1, 0, 1, 2])
        box(g, 'pilaster fluting', C.side, x + j * 0.18, 6.87, back + 0.195, 0.065, 10.13, 0.035)
  }
  for (const s of [-1, 1]) {
    const flank = group(g, 'flank', s * (w / 2 + 0.005), 0, 0)
    flank.rotation.y = (s * Math.PI) / 2
    // Three smaller gables repeat along the avenue (C1); their positions are estimates.
    // The side façade isn't a plain rectangular slab: pilasters and transom lights
    // articulate three bays; observed on the long avenue side, rear is generalized.
    for (const depth of [20, 44, 68]) {
      const u = s * depth,
        y = 16.68,
        hw = 7.65
      slab(
        flank,
        'side pediment',
        C.cream,
        [
          [u - hw, y],
          [u, y + 2.42],
          [u + hw, y],
        ],
        0.28,
        0.34,
      )
      slab(
        flank,
        'side pitched roof',
        C.roof,
        [
          [u - hw, y + 0.03],
          [u, y + 2.6],
          [u + hw, y + 0.03],
        ],
        -3.0,
        3.33,
      )
      for (const sign of [-1, 1])
        strip(
          flank,
          'side pediment border',
          C.light,
          u + sign * hw,
          y + 0.1,
          u,
          y + 2.51,
          0.67,
          0.2,
          0.33,
        )
      if (s === 1) {
        // F5, the avenue side: each little gable has one circular eye and
        // rectangular lights below its lower cornice. Relief depth is estimated.
        mesh(flank,'side oculus glazing',C.glass,new T.CircleGeometry(.42,near?24:12),u,17.63,.644)
        mesh(flank,'side oculus ring',C.cream,new T.RingGeometry(.42,.54,near?24:12),u,17.63,.652)
        for(const du of [-4.2,0,4.2])box(flank,'small attic light',C.glass,u+du,15.72,.55,.71,.77,.08)
      }
      box(flank, 'side entablature', C.cream, u, 16.41, 0.28, 2 * hw + 0.5, 0.49, 0.82)
    }
    for (let i = 0; i < 14; i++) {
      const depth = 10.9 + i * 4.98,
        u = s * depth
      box(flank, 'side attached pilaster', C.cream, u, 8.6, 0.19, 0.69, 13.9, 0.33)
      box(flank, 'side capital', C.ochre, u, 15.6, 0.23, 1.01, 0.49, 0.49)
      for (const [lo, hi] of [
        [2.0, 4.5],
        [6.6, 9.0],
        [11.0, 14.0],
      ]) {
        if (near) windows(flank, u + s * 2.42, lo, hi, 1.63, 0.1, near)
        else
          box(
            flank,
            'far side light',
            C.glass,
            u + s * 2.42,
            (lo + hi) / 2,
            0.1,
            1.6,
            hi - lo,
            0.08,
          )
      }
    }
  }
}
function statues(g, near) {
  // Silhouettes only (no unlicensed scan). The three roof groups are separate
  // from the figures under the arched tympanum. Shapes follow the clear skyline.
  const oval = new T.SphereGeometry(1, near ? 8 : 5, near ? 6 : 3)
  const figure = (x, y, z, s, turn = 0, seat = false) => {
    const a = group(g, 'stylised relief figure', x, y, z)
    a.rotation.z = turn
    a.scale.setScalar(s)
    const h = seat ? 1.27 : 1.88
    mesh(a, 'draped body', C.statue, oval, 0, 0.54 * h, 0, 0.28, 0.44 * h, 0.18)
    cyl(a, 'folded lower dress', C.statue, 0, 0.23 * h, 0, 0.34, 0.46 * h, 0.23, 7)
    mesh(a, 'head profile', C.light, oval, 0, h * 0.92, 0, 0.158, 0.21, 0.15)
    for (const sign of [-1, 1]) {
      const limb = mesh(a, 'arm', C.statue, oval, 0.26 * sign, 0.6 * h, 0.025, 0.08, 0.3, 0.09)
      limb.rotation.z = sign * 0.19
    }
  }
  for (const x of [-18.5, 0, 18.5]) {
    const y = x === 0 ? 21.56 : 16.03
    box(g, 'rooftop plinth', C.ochre, x, y + 0.17, -2.1, x === 0 ? 1.3 : 2.55, 0.34, 0.88)
    if (x === 0) {
      figure(-0.22, y + 0.34, -2.0, 1.26, -0.08)
      figure(0.22, y + 0.34, -2.17, 1.23, 0.09)
    } else {
      figure(x + Math.sign(x) * 0.43, y + 0.35, -2.08, 1.33)
      figure(x - Math.sign(x) * 0.42, y + 0.35, -2.1, 1.12, 0, true)
    }
  }
  for (const [x, s, lean, seat] of [
    [-6, 0.53, -0.28, true],
    [-4.4, 0.94, 0.08, true],
    [-2.5, 1.3, -0.07, false],
    [-1.38, 1.36, 0.05, false],
    [1.38, 1.35, -0.04, false],
    [2.52, 1.29, 0.08, false],
    [4.42, 0.95, -0.12, true],
    [6.0, 0.55, 0.27, true],
  ])
    figure(x, 15.42, -1.49, s, lean, seat)
  mesh(g, 'wreath silhouette', C.statue, new T.TorusGeometry(0.57, 0.12, 5, 19), 0, 18.02, -1.74)
  tier(g, 'central plinth', C.cream, 16.25, -1.77, 1.43, 1.65, 0.52)
}
// Small inscription in original vector strokes; no runtime font/canvas dependency.
const glyphs = {
  П: '00084840',
  А: '002840 1333',
  Л: '0011284840',
  Ц: '08004048 4050',
  К: '0008 480440',
  У: '0824 482400',
  Ь: '08000434423100',
  Т: '0848 2820',
  Р: '00083847453404',
  Ы: '08000424322100 4048',
  Ф: '001808 2800 284837342414070828',
  С: '483808013040',
  З: '083847353443423100',
  Ю: '0008 0444 4147382837202141',
  Ў: '0824 482400 1838',
  І: '2820',
}
function lettering(g) {
  const text = 'ПАЛАЦ КУЛЬТУРЫ ПРАФСАЮЗАЎ',
    step = 0.72
  for (let i = 0; i < text.length; i++)
    for (const path of (glyphs[text[i]] ?? '').split(' ')) {
      const x = (i - (text.length - 1) / 2) * step
      for (let j = 2; j < path.length; j += 2) {
        let a = +path[j - 2],
          b = +path[j - 1],
          c = +path[j],
          d = +path[j + 1]
        if (a !== c || b !== d)
          strip(
            g,
            'façade lettering',
            C.shade,
            x + (a - 2) * 0.098,
            13.64 + b * 0.062,
            x + (c - 2) * 0.098,
            13.64 + d * 0.062,
            -0.605,
            0.057,
            0.055,
          )
      }
    }
}
function top(g, near) {
  const sill = dimensions.pedimentSill
  for (const [y, h, w, z, d, c] of [
    [13.28, 0.28, W - 0.12, -4.66, 7.84, C.shade],
    [13.93, 1.04, W + 0.02, -4.45, 7.65, C.cream],
    [14.59, 0.24, W + 0.36, -4.4, 7.94, C.shade],
    [14.85, 0.27, W + 0.74, -4.28, 8.13, C.light],
    [15.1, 0.24, W + 0.55, -4.27, 8.04, C.cream],
  ])
    tier(g, 'straight entablature', c, y, z, w, h, d)
  const xh = 19.8,
    rise = 6.15
  slab(
    g,
    'gable roof over portico',
    C.ochre,
    [
      [-xh, 0],
      [0, rise],
      [xh, 0],
    ],
    -8.23,
    5.91,
  ).position.y = sill
  for (const s of [-1, 1]) {
    compiled(g, 'tympanum', C.cream, 0, sill, -1.01, s, 1, 1)
    strip(g, 'raking cornice', C.ochre, s * xh, sill, 0, sill + rise, -1.2, 0.43, 1.05)
    strip(
      g,
      'raking drip edge',
      C.light,
      s * (xh + 0.14),
      sill + 0.17,
      0,
      sill + rise + 0.23,
      -1.14,
      0.17,
      1.26,
    )
  }
  if (near) {
    for (let i = -41; i <= 41; i++) {
      const x = i * 0.46
      box(g, 'dentil', C.light, x, sill - 0.21, -0.32, 0.2, 0.14, 0.21)
      box(
        g,
        'pediment dentil',
        C.shade,
        x,
        sill + rise * (1 - Math.abs(x) / xh) - 0.23,
        -0.75,
        0.19,
        0.15,
        0.13,
      )
    }
    // Roof soffit coffers run from free colonnade toward the pilasters.
    for (const x of baseGrid) box(g, 'coffer rib', C.cream, x, 13.08, -4.65, 0.19, 0.16, 5.9)
    for (const z of [-3.18, -5.06, -6.91])
      tier(g, 'coffer cross rib', C.cream, 13.075, z, 39.6, 0.14, 0.14)
  }
  if (near) lettering(g)
  statues(g, near)
}
export function createTradeUnions({ detail = 'near' } = {}) {
  const near = detail === 'near'
  if (!near && detail !== 'far') throw Error('Unknown trade-unions LOD')
  const g = new T.Group()
  g.name = 'trade-unions-' + detail
  g.position.set(...[origin[0], 0, origin[1]])
  g.rotation.y = yaw
  steps(g)
  shell(g, near)
  for (const x of baseGrid) column(g, x, near)
  top(g, near)
  return g
}
export const tradeUnions = {
  id: 'trade-unions',
  skip: [way],
  make: createTradeUnions,
  view: [...at(23, 62), 33, ...at(0, -3), 10, ...at(4, 46), 9.2],
}
export const triangleCount = (g) => {
  let n = 0
  g.traverse((m) => {
    if (m.isMesh) n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3
  })
  return n
}
tradeUnions.makeFar = () => createTradeUnions({ detail: 'far' })
tradeUnions.switchDistance = dimensions.farDistance
const pin = (x, z, h) => [...at(x, z), datum + h - support(...at(x, z),ground)].map(rounded)
export const tradeUnionsSpots = {
  1:[{label:'К площади',to:2,at:pin(-10.15,-1.64,8.2)}],
  2:[{label:'К ступеням',to:3,at:pin(10.15,-1.64,2.0)}],
  3:[{label:'За колонны',to:4,at:pin(6.09,-1.64,2.1)}],
  4:[{label:'К капители',to:5,at:pin(0,-7.5,6.19)}],
  5:[{label:'К скульптурам',to:6,at:pin(10.15,-1.64,12.45)}],
  6:[{label:'Вдоль портика',to:7,at:pin(2.5,-1.5,17.2)}],
  7:[{label:'За угол',to:8,at:pin(-4.0,-7.25,5.20)}],
  8:[{label:'К проспекту',to:1,at:pin(20.24,-20,17.63)}]
}

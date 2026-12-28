// Saint Joseph: measured OSM plan, photograph-proportioned exterior only.
// Local axes: +X right in the frontal photograph, +Z outwards to the street.
import * as T from 'three'
export const churchWay = 25327537
export const josephOrigin = [-16.2, 249.45]
export const josephBearing = Math.atan2(-22.5, -5.8)
export function josephPoint(x, z) {
  const c = Math.cos(josephBearing),
    s = Math.sin(josephBearing)
  return [josephOrigin[0] + c * x + s * z, josephOrigin[1] - s * x + c * z]
}
export function makeJoseph() {
  const g = new T.Group(),
    mats = new Map(),
    cube = new T.BoxGeometry()
  const chalk = 0xf5edda,
    light = 0xfffaec,
    shadow = 0xc8bda4,
    recess = 0xd6c8aa,
    glass = 0x34424a,
    timber = 0x5b3e31,
    metal = 0x554e42,
    roof = 0x913c27
  g.position.set(josephOrigin[0], 0, josephOrigin[1])
  g.rotation.y = josephBearing
  function mesh(geo, c, x = 0, y = 0, z = 0, parent = g) {
    if (!mats.has(c)) mats.set(c, new T.MeshLambertMaterial({ color: c }))
    const m = new T.Mesh(geo, mats.get(c))
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  function box(c, x, y, z, w, h, d, parent = g) {
    const m = mesh(cube, c, x, y, z, parent)
    m.scale.set(w, h, d)
    return m
  }
  function polygon(points) {
    const p = new T.Shape()
    points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
    p.closePath()
    return p
  }
  function extrude(s, c, d, z, parent = g) {
    return mesh(
      new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 20 }),
      c,
      0,
      0,
      z,
      parent,
    )
  }
  function arch(x, b, w, h, r) {
    const p = new T.Shape()
    r = Math.min(r, h)
    p.moveTo(x - w / 2, b)
    p.lineTo(x + w / 2, b)
    p.lineTo(x + w / 2, b + h - r)
    p.absellipse(x, b + h - r, w / 2, r, 0, Math.PI, false, 0)
    p.closePath()
    return p
  }
  function ribbon(points, width, depth, z, c, parent = g) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        dx = b.x - a.x,
        dy = b.y - a.y
      if (Math.hypot(dx, dy) < 0.001) continue
      box(
        c,
        (a.x + b.x) / 2,
        (a.y + b.y) / 2,
        z,
        Math.hypot(dx, dy) + 0.025,
        width,
        depth,
        parent,
      ).rotation.z = Math.atan2(dy, dx)
    }
  }
  function bez(x, y) {
    const p = new T.Path()
    p.moveTo(x, y)
    return p
  }
  function gableRoof(w, eave, rise, length, z, c = roof) {
    extrude(
      polygon([
        [-w / 2, eave],
        [0, eave + rise],
        [w / 2, eave],
        [w / 2, eave - 0.18],
        [0, eave + rise - 0.18],
        [-w / 2, eave - 0.18],
      ]),
      c,
      length,
      z,
    )
  }
  // Three separate volumes; the side aisles stop where the narrower polygonal choir begins.
  box(chalk, 0, 7.25, -14.65, 13.45, 16.1, 28.1)
  gableRoof(13.95, 15.3, 5.32, 36.3, -37.05)
  for (const sign of [-1, 1]) {
    box(chalk, sign * 9.08, 3.52, -14.55, 5.02, 8.9, 28.58)
    const a = 6.63 * sign,
      b = 11.86 * sign
    extrude(
      polygon([
        [a, 11.03],
        [b, 8.05],
        [b, 7.76],
        [a, 10.74],
      ]),
      roof,
      28.73,
      -28.78,
    )
  }
  // Short eastern choir is polygonal in map way 25327537. No entrance or interior inferred.
  const end = polygon([
    [-6.73, 28.55],
    [-6.73, 36.8],
    [-3.3, 43.3],
    [3.4, 43.3],
    [6.77, 36.8],
    [6.77, 28.55],
  ])
  const choir = extrude(end, chalk, 15.9, 0)
  choir.rotation.x = -Math.PI / 2
  choir.position.y = -0.6
  const endRoofPoints = [
    [-6.94, -36.8],
    [-3.5, -43.48],
    [3.58, -43.48],
    [6.96, -36.8],
  ]
  for (let i = 1; i < endRoofPoints.length; i++) {
    const [a, b] = endRoofPoints.slice(i - 1, i + 1),
      v = [a[0], 15.27, a[1], 0, 20.63, -36.75, b[0], 15.27, b[1]]
    const geo = new T.BufferGeometry()
    geo.setAttribute(
      'position',
      new T.Float32BufferAttribute([...v, ...v.slice(6), ...v.slice(3, 6), ...v.slice(0, 3)], 3),
    )
    geo.computeVertexNormals()
    mesh(geo, roof)
  }
  // Clerestory and lower bay rhythm. Windows are placed in side planes, never on the roof.
  for (const side of [-1, 1]) {
    for (const [z, high] of [
      [-4.3, true],
      [-10.8, true],
      [-17.3, true],
      [-23.8, true],
      [-33.1, true],
      [-4.25, false],
      [-11, false],
      [-17.75, false],
      [-24.5, false],
    ]) {
      const p = new T.Group()
      p.position.set(side * (high ? 6.735 : 11.6), 0, z)
      p.rotation.y = (side * Math.PI) / 2
      g.add(p)
      const y = high ? 11.55 : 2.94,
        h = high ? 3.14 : 3.44,
        w = high ? 1.62 : 1.48
      extrude(arch(0, y - 0.13, w + 0.35, h + 0.28, 0.78), light, 0.14, 0, p)
      extrude(arch(0, y, w, h, 0.63), glass, 0.045, 0.15, p)
      box(timber, 0, y + h * 0.49, 0.22, 0.065, h * 0.93, 0.039, p)
      for (let k = 1; k < 4; k++)
        box(timber, 0, y + (h * k) / 4, 0.22, w * (k === 3 ? 0.94 : 1), 0.058, 0.04, p)
      box(light, 0, y - 0.13, 0.15, w + 0.47, 0.14, 0.35, p)
    }
  }
  // Read the façade as successive planes: actual holes expose recessed backing,
  // and the forward pilasters cast shadows across the recessed blind arches.
  const central = polygon([
    [-6.89, -1.45],
    [6.89, -1.45],
    [6.89, 16.86],
    [-6.89, 16.86],
  ])
  const openings = [
    [0, 0.52, 3.08, 4.94, 0.89],
    [0, 8.01, 2.38, 5.39, 0.57],
    [-4.37, 9.15, 1.04, 3.19, 0.48],
    [4.37, 9.15, 1.04, 3.19, 0.48],
  ]
  for (const args of openings) central.holes.push(arch(...args))
  extrude(central, chalk, 0.59, -0.26)
  // Building core begins behind this front screen; its front end must not fill these reveals.
  for (const [i, [x, b, w, h, r]] of openings.entries()) {
    const c = i === 1 ? glass : i === 0 ? shadow : recess
    extrude(arch(x, b - 0.023, w + 0.08, h + 0.075, r), c, 0.09, -0.36)
    if (i === 1) {
      for (let k = -2; k <= 2; k++) box(timber, x + k * 0.397, b + h * 0.48, -0.221, 0.064, h * 0.94, 0.053)
      for (let k = 1; k <= 8; k++)
        box(timber, x, b + k * 0.571, -0.207, w * (k === 8 ? 0.94 : 1), 0.063, 0.055)
      box(shadow, x, b - 0.095, 0.16, w + 0.2, 0.19, 0.46)
    }
    if (i === 0) {
      box(timber, 0, 1.57, -0.21, 1.57, 2.05, 0.14)
      for (const dx of [-0.39, 0.39]) {
        box(0x6a4936, dx, 1.58, -0.12, 0.69, 1.87, 0.065)
        for (const yy of [1.21, 1.99]) box(0x503627, dx, yy, -0.073, 0.45, 0.55, 0.035)
      }
    }
  }
  for (const s of [-1, 1]) {
    const wing = polygon([
      [s * 6.66, -1.38],
      [s * 11.61, -1.38],
      [s * 11.61, 7.99],
      [s * 6.66, 11.02],
    ])
    wing.holes.push(arch(s * 9.55, 5.04, 1.3, 2.43, 0.57))
    extrude(wing, chalk, 0.46, -0.19)
    extrude(arch(s * 9.55, 5.02, 1.37, 2.48, 0.59), recess, 0.08, -0.28)
    for (const x of [3.12, 6.1]) {
      box(chalk, x * s, 8.22, 0.405, 0.98, 15.68, 0.59)
      box(light, x * s, 1.49, 0.48, 1.19, 0.25, 0.72)
      for (const [y, w, h, d] of [
        [15.02, 1.13, 0.25, 0.72],
        [15.33, 1.43, 0.18, 0.84],
        [15.54, 1.57, 0.14, 0.91],
      ])
        box(light, x * s, y, 0.47, w, h, d)
    }
    box(recess, s * 4.62, 0.67, 0.24, 3.73, 1.85, 0.37)
    box(light, s * 4.62, 1.63, 0.34, 3.77, 0.14, 0.47)
    // Projecting jambs surround a recessed portal rather than a free-standing porch.
    box(light, s * 1.87, 3.23, 0.57, 0.43, 5.52, 0.93)
    box(shadow, s * 1.87, 0.78, 0.59, 0.55, 0.51, 1)
    box(light, s * 1.87, 5.89, 0.62, 0.68, 0.35, 1.06)
  }
  for (const [z, y, w, h, d, c] of [
    [0.45, 6.26, 4.81, 0.34, 1.46, light],
    [0.48, 6.56, 5.13, 0.23, 1.65, light],
    [0.51, 6.77, 5.22, 0.17, 1.77, 0x70797b],
    [0.36, 15.84, 14.1, 0.46, 0.88, shadow],
    [0.44, 16.16, 14.34, 0.22, 1.16, light],
    [0.31, 16.52, 13.93, 0.34, 0.77, chalk],
    [0.41, 16.82, 14.13, 0.17, 0.98, light],
  ])
    box(c, 0, y, z, w, h, d)
  // The scroll shoulders and rounded crown are a continuous outline, not a triangle or towers.
  const face = new T.Shape()
  face.moveTo(-6.58, 16.8)
  face.lineTo(6.58, 16.8)
  face.lineTo(6.58, 18.0)
  function shoulder(path, side, reverse = false) {
    if (!reverse) {
      path.bezierCurveTo(6.93 * side, 18.6, 6.12 * side, 19.33, 5.7 * side, 19.37)
      path.bezierCurveTo(4.26 * side, 18.75, 4.36 * side, 20.77, 4.35 * side, 21.44)
      path.lineTo(4.35 * side, 23.79)
    } else {
      path.lineTo(4.35 * side, 21.44)
      path.bezierCurveTo(4.36 * side, 20.77, 4.26 * side, 18.75, 5.7 * side, 19.37)
      path.bezierCurveTo(6.12 * side, 19.33, 6.93 * side, 18.6, 6.58 * side, 18)
    }
  }
  shoulder(face, 1)
  face.bezierCurveTo(3.24, 23.87, 2.4, 23.92, 1.83, 24.77)
  face.bezierCurveTo(1.22, 26.58, -1.22, 26.58, -1.83, 24.77)
  face.bezierCurveTo(-2.4, 23.92, -3.24, 23.87, -4.35, 23.79)
  shoulder(face, -1, true)
  face.closePath()
  face.holes.push(arch(0, 19.07, 1.11, 2.09, 0.56))
  extrude(face, chalk, 0.69, -0.46)
  extrude(arch(0, 19.02, 1.2, 2.21, 0.6), 0x443b32, 0.1, -0.55)
  for (let y = 19.23; y < 20.92; y += 0.17)
    box(metal, 0, y, -0.31, 1.01 - (y > 20.7 ? 0.13 : 0), 0.067, 0.1)
  for (const s of [-1, 1]) {
    const p = bez(4.48 * s, 23.78)
    p.bezierCurveTo(3.24 * s, 23.87, 2.4 * s, 23.92, 1.83 * s, 24.77)
    p.bezierCurveTo(1.58 * s, 25.55, 0.87 * s, 26.11, 0, 26.13)
    ribbon(p.getPoints(20), 0.25, 0.75, 0.14, light)
    box(light, s * 3.68, 21.13, 0.265, 0.57, 5.11, 0.44)
    const curl = bez(s * 4.34, 20.91)
    curl.bezierCurveTo(s * 4.27, 19.52, s * 4.64, 18.96, s * 5.58, 19.27)
    curl.bezierCurveTo(s * 6.18, 19.45, s * 6.63, 18.48, s * 6.11, 18.26)
    curl.bezierCurveTo(s * 5.65, 18.04, s * 5.51, 18.54, s * 5.76, 18.64)
    ribbon(curl.getPoints(13), 0.092, 0.16, 0.29, light)
  }
  // Upper blind cusp of the reveal, confirmed above the timber door in photo 1642.
  const hood = new T.Shape()
  hood.moveTo(-1.49, 3.69)
  hood.lineTo(-1.49, 4.17)
  hood.quadraticCurveTo(-0.89, 4.0, -0.7, 4.42)
  hood.quadraticCurveTo(0, 5.25, 0.7, 4.42)
  hood.quadraticCurveTo(0.89, 4, 1.49, 4.17)
  hood.lineTo(1.49, 3.69)
  hood.quadraticCurveTo(0.92, 3.53, 0.69, 3.98)
  hood.quadraticCurveTo(0, 4.74, -0.69, 3.98)
  hood.quadraticCurveTo(-0.92, 3.53, -1.49, 3.69)
  hood.closePath()
  extrude(hood, light, 0.18, -0.04)
  for (const [x, y, w, h] of [
    [-0.76, 3.31, 0.48, 0.24],
    [0.72, 3.3, 0.5, 0.29],
  ])
    box(metal, x, y, -0.097, w, h, 0.07)
  for (let i = 0; i < 4; i++)
    box(0xa89c89, 0, 0.1 * i + 0.004, 1.84 - i * 0.32, 4.26, 0.22 + 0.07 * i, 0.78)
  box(metal, 0, 26.69, 0, 0.08, 1.12, 0.09)
  mesh(new T.TorusGeometry(0.36, 0.037, 5, 24), metal, 0, 27.32, 0.02)
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5
    box(metal, 0.42 * Math.sin(a), 27.32 + 0.42 * Math.cos(a), 0.02, 0.026, 0.24, 0.045).rotation.z = -a
  }
  return g
}

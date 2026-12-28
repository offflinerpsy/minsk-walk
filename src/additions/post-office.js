import * as T from 'three'
import { city, ground } from '../geo.js'
import { apronHeight, postFrame, postSill, postFront, postRear, postFlat } from '../postOfficeGround.js'
import parts from '../../models/post-office.json' with { type: 'json' }

// Entrance corners from the OSM way. The centre and bearing belong to the
// projecting portico, not to the centroid of the rear circular hall.
export const postOfficeWay = 25387549
const { x:cx,z:cz,yaw }=postFrame
export const postOfficeView = [-409.67, 1149.28, 30, cx, cz, 11.7, -396.75, 1135.45, 11.15]

const cream = 0xf4e5d1,
  white = 0xfff5e5,
  sand = 0xc4aa8f,
  sienna = 0xb38d72,
  wall = 0xe2c9ac,
  grey = 0x69645f,
  metal = 0x524742,
  wood = 0x332927,
  bronze = 0x9f7f55,
  gold = 0xe6c783,
  shadow = 0x645548,
  glass = 0x405360,
  dark = 0x34424a,
  blue = 0x566778,
  pi = Math.PI,
  signs = [-1, 1]
const cube = new T.BoxGeometry(),
  flat = new T.PlaneGeometry(),
  disc = new T.CircleGeometry(1, 20)
const tube = new T.CylinderGeometry(1, 1, 1, 14),
  shaft = new T.CylinderGeometry(0.89, 1, 1, 18)
const palette = new Map()
function child(g, x, y, z, a = 0) {
  const h = new T.Group()
  h.position.set(x, y, z)
  h.rotation.y = a
  g.add(h)
  return h
}
function mesh(g, c, geo, x, y, z, w = 1, h = 1, d = 1) {
  if (!palette.has(c)) palette.set(c, new T.MeshLambertMaterial({ color: c }))
  const obj = new T.Mesh(geo, palette.get(c))
  obj.position.set(x, y, z)
  obj.scale.set(w, h, d)
  g.add(obj)
  return obj
}
function box(g, c, x, y, z, w, h, d) {
  return mesh(g, c, cube, x, y, z, w, h, d)
}
function panel(g, c, x, y, z, w, h) {
  return mesh(g, c, flat, x, y, z, w, h)
}
function circle(g, c, x, y, z, r) {
  return mesh(g, c, disc, x, y, z, r, r)
}
function stroke(g, c, x, y, u, v, z, w, d) {
  const l = Math.hypot(u - x, v - y)
  const m = d
    ? box(g, c, (x + u) / 2, (y + v) / 2, z, l, w, d)
    : panel(g, c, (x + u) / 2, (y + v) / 2, z, l, w)
  m.rotation.z = Math.atan2(v - y, u - x)
}
function extrude(g, c, points, z, d) {
  const path = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  mesh(g, c, new T.ExtrudeGeometry(path, { depth: d, bevelEnabled: false }), 0, 0, z)
}

function column(g, x, y, z, h, r, rich) {
  const t = child(g, x, y, z)
  mesh(t, cream, shaft, 0, h * 0.49, 0, r, h - 0.88, r)
  for (const [y, w, b, c] of [
    [0.12, 1.36, 0.24, sand],
    [0.3, 1.24, 0.15, white],
    [0.43, 1.17, 0.11, cream],
    [0.54, 1.07, 0.13, sand],
    [h - 0.98, 1, 0.12, sand],
    [h - 0.87, 1.1, 0.14, white],
    [h - 0.52, 1.13, 0.56, cream],
  ])
    mesh(t, c, tube, 0, y, 0, r * w, b, r * w)
  box(t, sand, 0, h - 0.15, 0, r * 2.86, 0.3, r * 2.86)
  box(t, white, 0, h + 0.035, 0, r * 3.09, 0.09, r * 3.09)
  for (let k = -2; k <= 2; k++) {
    const p = child(t, 0, h - 0.88, 0, k * 0.6)
    const s = rich ? 0.93 : 0.66
    box(p, sand, 0, 0.3, r * 1.12, r * 0.37, 0.55, r * 0.23).rotation.x = 0.41
    stroke(p, white, 0, 0.19, s * r * 0.46, 0.59, r * 1.32, r * 0.17)
    if (rich) {
      circle(p, shadow, 0, 0.56, r * 1.42, r * 0.205)
      circle(p, cream, 0, 0.56, r * 1.43, r * 0.14)
    }
  }
}

function windowPair(g, x, y, w, h, k, d = 0) {
  const z = d + 0.03
  panel(g, shadow, x, y, z, w + 0.19, h + 0.22)
  const s = w / 2
  for (const sign of signs) {
    const u = x + sign * (w * 0.254)
    panel(g, wood, u, y, z + 0.016, s - 0.088, h + 0.05)
    panel(
      g,
      [blue, glass, dark, glass][(k + (sign > 0 ? 1 : 0)) % 4],
      u,
      y,
      z + 0.038,
      s - 0.247,
      h - 0.14,
    )
    panel(g, wood, u, y + h * 0.18, z + 0.056, s - 0.13, 0.086)
    if (k % 4 === 1) panel(g, grey, u + sign * w * 0.103, y - 0.11, z + 0.047, 0.11, h - 0.54)
    if (k % 3 === 0 && sign === -1) panel(g, 0x81766a, u, y + 0.298 * h, z + 0.046, s - 0.252, 0.17 * h)
  }
  box(g, cream, x, y, z + 0.08, 0.188, h + 0.1, 0.21)
  box(g, sand, x, y - h / 2 - 0.11, z + 0.11, w + 0.39, 0.156, 0.35)
  box(g, cream, x, y + h / 2 + 0.12, z + 0.08, w + 0.36, 0.114, 0.29)
}

function leafPanel(g, x, y, w, z) {
  panel(g, sand, x, y, z, w, 1.35)
  panel(g, wall, x, y, z + 0.012, w - 0.23, 1.17)
  for (const s of signs) {
    for (let j = 0; j < 5; j++) {
      const L = j / 5,
        R = (j + 1) / 5
      stroke(
        g,
        sand,
        x + s * L * w * 0.46,
        y + 0.22 - 0.44 * Math.sin(pi * L),
        x + s * R * w * 0.46,
        y + 0.22 - 0.44 * Math.sin(pi * R),
        z + 0.054,
        0.155,
      )
    }
  }
  circle(g, cream, x, y + 0.2, z + 0.078, 0.22)
}

function wing(g, sign, w) {
  // The two outermost piers follow slightly different setbacks on the map.
  const start = 10.75,
    dx = w / 7
  box(g, wall, sign * (w / 2 + start), 10.82, -3.53, w, 23.64, 1.19)
  box(g, grey, sign * (w / 2 + start), -0.58, -3.12, w, 3.14, 0.85)
  for (const [h, b, d, c] of [
    [1, 0.168, 0.61, metal],
    [13.78, 0.24, 0.42, cream],
    [16.85, 0.22, 0.56, sand],
    [17.12, 0.19, 0.63, cream],
    [18.21, 0.54, 0.58, cream],
    [18.54, 0.13, 0.88, shadow],
    [18.77, 0.31, 1.02, white],
    [22.64, 0.2, 0.73, sand],
    [22.84, 0.17, 0.98, metal],
  ])
    box(g, c, sign * (w / 2 + start), h, -2.99, w + 0.25, b, d)
  for (let j = 0; j < 7; j++) {
    const x = sign * (start + dx * (j + 0.5))
    for (let k = 0; k < 4; k++)
      windowPair(g, x, [2.73, 6.72, 10.72, 15.42][k], 3.18, k === 3 ? 1.95 : 2.45, j + k, -2.919)
    leafPanel(g, x, 12.96, dx - 0.86, -2.846)
    panel(g, sand, x, 20.68, -2.849, 4.04, 2.16)
    panel(g, wall, x, 20.68, -2.802, 3.77, 1.94)
    circle(g, white, x, 20.68, -2.756, 0.868)
    circle(g, j % 2 === 0 ? grey : sand, x, 20.68, -2.704, 0.648)
    if (j % 2 === 0)
      for (let i = 0; i < 6; i++)
        stroke(
          g,
          sand,
          x + 0.61 * Math.sin((i * pi) / 6),
          20.68 + 0.61 * Math.cos((i * pi) / 6),
          x - 0.61 * Math.sin((i * pi) / 6),
          20.68 - 0.61 * Math.cos((i * pi) / 6),
          -2.66,
          0.061,
        )
    for (let i = -3; i <= 3; i++) box(g, cream, x + (i * dx) / 7, 18, -2.61, 0.29, 0.41, 0.43)
    const u = sign * (start + dx * (j + 0.91))
    column(g, u, 1, -2.49, 12.61, 0.575, false)
    box(g, wall, u, 15.76, -2.68, 1.63, 4.18, 0.88)
    for (const y of [13.81, 14.14, 17.38, 17.72, 18.97, 22.73])
      box(g, cream, u, y, -2.55, 1.97, 0.206, 1.22)
    box(g, cream, u, 20.75, -2.84, 1.37, 3.61, 0.55)
  }
}

function transom(g) {
  const spring = 10.64
  for (const [name, { index, verts }] of Object.entries(parts)) {
    const geo = new T.BufferGeometry()
    geo.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        verts.map((x) => x / 1000),
        3,
      ),
    )
    geo.setIndex(index)
    const shape = geo.toNonIndexed()
    shape.computeVertexNormals()
    mesh(
      g,
      { keystone: white, inner: cream, outer: cream, reveal: sand, transom: wood }[name],
      shape,
      0,
      spring,
      0,
    )
  }
  const arch = Array.from({ length: 29 }, (_, i) => [
    5.7 * Math.cos((i * pi) / 28),
    spring + 5.7 * Math.sin((i * pi) / 28),
  ])
  extrude(g, wall, [[-5.7, 16.93], [5.7, 16.93], ...arch], -3.01, 2.56)
  // Glazing is set behind the cut-out mullions. The surrounding arch is solid.
  mesh(g, glass, new T.CircleGeometry(4.63, 28, 0, pi), 0, spring, -3.012)
  for (let i = 0; i <= 28; i++) {
    const a = (i * pi) / 28
    stroke(
      g,
      shadow,
      4.665 * Math.cos(a),
      spring + 4.665 * Math.sin(a),
      5.569 * Math.cos(a),
      spring + 5.569 * Math.sin(a),
      -0.145,
      0.023,
    )
  }
  // The central artwork is represented by a framed geometric rosette.
  box(g, bronze, 0, 11.828, -2.71, 2.31, 2.304, 0.21)
  panel(g, cream, 0, 11.828, -2.59, 2.113, 2.09)
  circle(g, glass, 0, 11.828, -2.57, 0.825)
  circle(g, sand, 0, 11.828, -2.54, 0.67)
  for (let k = 0; k < 8; k++) {
    const a = (k * pi) / 4
    stroke(g, grey, 0, 11.828, 0.62 * Math.cos(a), 11.828 + 0.62 * Math.sin(a), -2.53, 0.06)
  }
}

function signBoard(g) {
  box(g, sand, 0, 9.74, -0.91, 9.53, 1.81, 1.32)
  box(g, cream, 0, 10.54, -0.98, 9.97, 0.19, 1.59)
  box(g, cream, 0, 8.94, -0.98, 9.97, 0.17, 1.59)
  const alphabet = {
    П: ['0006', '0040', '4046'],
    А: ['0620', '2046', '1434'],
    Ш: ['0006', '2026', '4046', '0646'],
    Т: ['0040', '2026'],
    М: ['0006', '0023', '2340', '4046'],
  }
  for (const [i, l] of [...'ПАШТАМТ'].entries())
    for (const [a, b, c, d] of alphabet[l]) {
      const x = (i - 3) * 0.838
      stroke(
        g,
        shadow,
        x + 0.096 * (a - 2) + 0.024,
        9.731 + 0.107 * (3 - b),
        x + 0.096 * (c - 2) + 0.024,
        9.731 + 0.107 * (3 - d),
        -0.192,
        0.139,
        0.073,
      )
      stroke(
        g,
        0xf7d380,
        x + 0.096 * (a - 2),
        9.758 + 0.107 * (3 - b),
        x + 0.096 * (c - 2),
        9.758 + 0.107 * (3 - d),
        -0.122,
        0.091,
        0.088,
      )
    }
}

function entrance(g) {
  box(g, sienna, 0, 8.67, -3.43, 22.1, 19.94, 0.77)
  box(g, dark, 0, 4.83, -3.002, 9.61, 9.48, 0.14)
  for (let j = -3; j <= 3; j++) {
    box(g, wood, j * 1.393, 4.81, -2.774, 0.141, 8.53, 0.23)
    for (let k = 0; k < 5; k++)
      panel(g, k % 2 ? glass : dark, j * 1.362, 1.53 + k * 1.45, -2.849, 1.203, 1.326)
  }
  for (const y of [1, 3.76, 4.36, 8.63]) box(g, wood, 0, y, -2.72, 9.38, 0.176, 0.4)
  // The July 2024 close-up shows the kick plates meeting a paved apron with
  // three mats, not five freestanding stairs. Stitch its street edge to the
  // local terrain and its rear edge to the common door sill, across the width.
  const C=Math.cos(yaw), S=Math.sin(yaw), sill=postSill, rear=postRear, front=postFront
  const grade=(x,z)=>ground(cx+x*C+z*S,cz-x*S+z*C) - ground(cx,cz)
  const apronY=(x,z)=>apronHeight(x,z,grade)
  const plinth=(x,z,w,d,top)=>{
    const base=Math.min(...[-w/2,w/2].flatMap(dx=>[-d/2,d/2].map(dz=>grade(x+dx,z+dz))))-.08
    return box(g,grey,x,(base+top)/2,z,w,top-base,d)
  }
  const positions=[], faces=[], nx=80, nz=5
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=-5.16+i*10.32/nx,z=[rear,postFlat,-1.05,-.25,.55,front][j]
    positions.push(x,apronY(x,z),z)
    if(i<nx && j<nz){const a=j*(nx+1)+i;
      faces.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2)}
  }
  const paving=new T.BufferGeometry()
  paving.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  paving.setIndex(faces);paving.computeVertexNormals()
  mesh(g,0x817d79,paving,0,0,0).name='entry-paving'
  for (const s of signs) {
    const x = s * 8.39
    box(g, wall, x, 8.35, -2.067, 5.14, 19.25, 1.8)
    box(g, grey, x, -0.31, -1.08, 5.26, 2.34, 0.38)
    for (let j = 0; j < 21; j++) panel(g, sand, x, 1.29 + 0.66 * j, -1.115, 5.11, 0.027)
    panel(g, wood, x, 11.98, -1.032, 1.65, 2.52)
    panel(g, glass, x, 11.98, -1.012, 1.4, 2.36)
    panel(g, wood, x, 12.43, -0.971, 1.55, 0.114)
    circle(g, sand, x, 4.47, -1.043, 0.841)
    panel(g, sand, x, 2.77, -1.025, 1.682, 3.48)
    circle(g, shadow, x, 4.44, -1.014, 0.47)
    panel(g, bronze, x, 2.86, -1.01, 1.36, 2.19)
    panel(g, glass, x, 2.86, -0.974, 1.18, 1.96)
    box(g, cream, s * 5.14, 5.33, -1.69, 1.02, 10.66, 2.82)
    for (let i = 0; i < 15; i++) panel(g, sand, s * 5.14, 0.85 + i * 0.654, -0.263, 1.02, 0.031)
    plinth(x,-.73,6.36,2.45,.87).name='column-plinth-'+s
    for (const q of signs) column(g, x + q * 2.12, 0.87, -0.56, 13.98, 0.742, true)
    // The piers of the upper glazing are separate from the two square
    // piers between the three equally wide ground-floor doorways.
    for (const q of [2.17, 4.32]) {
      box(g, sand, s*q, 6.48, -1.34, .806, 4.12, .944)
      box(g, cream, s*q, 8.408, -1.34, 1.109, .507, 1.231)
      box(g, shadow, s*q, 8.08, -1.34, .969, .101, 1.026)
    }
    for(const q of [1.61,4.83]){
      const x=s*q
      box(g,wall,x,(sill+4.42)/2,-1.94,.76,4.42-sill,.89)
      box(g,grey,x,sill+.075,-1.92,.82,.15,.96)
      box(g,cream,x,4.23,-1.90,.86,.35,1.02)
      for(const u of signs) circle(g,sand,x+u*.28,4.27,-1.376,.115)
    }
  }
  // The common stone head carries the upper piers above all three transoms.
  // Its back overlaps the facade; no upper jamb terminates freely in the air.
  box(g,wall,0,4.35,-1.94,10.48,.32,2.36).name='entry-lintel'
  box(g,cream,0,4.17,-2.02,10.44,.10,1.92)
  for(const k of [-1,0,1]){
    const x=k*3.22,w=2.46,h=3.02,z=-2.52
    const d=box(g,wood,x,sill+h/2,z,w,h,.232);d.name='door-set-'+(k+2)
    panel(g,bronze,x,sill+.115,z+.122,w-.08,.23)
    for(const sign of signs){
      const u=x+sign*w/4
      box(g,0x523b32,u,sill+1.62,z+.125,w/2-.045,h-.31,.017)
      for(let n=0;n<3;n++){
        const pane=panel(g,[glass,blue,dark][n],u,sill+1.2+n*.60,z+.147,.68,.40)
        pane.name='door-pane-'+(k+2)+'-'+sign+'-'+n
      }
      panel(g,wood,u,sill+.48,z+.148,.72,.35)
      stroke(g,bronze,x+sign*.15,sill+1.55,x+sign*.29,sill+.91,z+.182,.053,.07)
      circle(g,bronze,x+sign*.15,sill+1.55,z+.21,.061)
    }
    box(g,wood,x,3.64,z,w,1.0,.23)
    panel(g,glass,x,3.71,z+.124,w-.34,.52)
    box(g,0x614b3e,x,sill+h+.078,z+.045,w,.155,.245)
    for(let n=-2;n<=2;n++)circle(g,wood,x+n*.42,sill+h+.078,z+.175,.05)
    const mat=box(g,grey,x,sill+.003,-2.13,1.77,.006,.34)
    mat.name='entry-mat-'+(k+2)
    for(let n=-8;n<=8;n++)box(g,metal,x+n*.095,sill+.007,-2.13,.016,.003,.32)
  }
  transom(g)
  signBoard(g)
}

function parapet(g) {
  box(g, wall, 0, 19.99, -2.3, 22.36, 6.92, 3.71)
  for (let i = 0; i < 3; i++)
    box(g, i === 1 ? sand : cream, 0, 16.93 + i * 0.267, -1.26, 15.56, 0.244, 2.12 + i * 0.26)
  box(g, wall, 0, 23.56, -2.51, 7.27, 1.39, 4.19)
  box(g, metal, 0, 24.32, -2.53, 7.63, 0.157, 4.59)
  box(g, cream, 0, 24.209, -2.53, 7.56, 0.126, 4.52)
  for (const s of signs) {
    const x = 8.39 * s
    box(g, wall, x, 16.55, -1.46, 5.89, 3.17, 3.98)
    for (const [y, w, d, c] of [
      [15.06, 6.32, 4.19, cream],
      [15.35, 6.16, 4.11, sand],
      [15.57, 6.19, 4.16, cream],
      [17.54, 6.44, 4.28, white],
      [17.76, 6.59, 4.4, sand],
      [18.03, 6.82, 4.67, cream],
      [18.74, 7.33, 5.08, cream],
      [18.96, 7.47, 5.18, metal],
      [19.21, 6.58, 4.68, white],
      [22.79, 5.85, 4.48, cream],
      [23.01, 6, 4.55, metal],
    ])
      box(g, c, x, y, -1.5, w, 0.206, d)
    for (let j = -4; j <= 4; j++) box(g, sand, x + j * 0.762, 18.42, 0.151, 0.42, 0.648, 1.49)
    box(g, wall, x, 21, -1.61, 5.49, 3.66, 4.05)
    panel(g, sienna, x, 21, 0.469, 4.52, 2.8)
    panel(g, cream, x, 21, 0.477, 4.29, 2.543)
    for (let i = -2; i <= 2; i++)
      stroke(g, sand, x + i * 0.36, 19.95, x + i * 0.91, 22.12, 0.543, 0.25, 0.08)
    circle(g, sand, x, 20.98, 0.616, 1.01)
    const star = []
    for (let j = 0; j < 10; j++) {
      const r = j % 2 ? 0.429 : 1.05
      star.push([x + Math.sin((pi * j) / 5) * r, 20.98 + Math.cos((pi * j) / 5) * r])
    }
    extrude(g, cream, star, 0.611, 0.13)
    circle(g, sand, s * 4.95, 15.06, -0.395, 0.78)
    circle(g, cream, s * 4.95, 15.06, -0.356, 0.683)
    circle(g, wall, s * 4.95, 15.06, -0.337, 0.589)
    for (let j = 0; j < 3; j++) {
      const r = s * (1.46 + 0.69 * j),
        u = s * (3.06 + 0.92 * j)
      stroke(g, cream, r, 17.94, u, 22.25 - 0.4 * j, -0.2, 0.439, 0.416)
      stroke(g, sand, r - 0.16 * s, 17.89, u - 0.29 * s, 22.18 - 0.4 * j, -0.089, 0.123, 0.208)
      stroke(g, cream, u, 22.18 - 0.4 * j, u + 0.56 * s, 22.51 - 0.4 * j, -0.134, 0.179, 0.25)
    }
  }
  circle(g, cream, 0, 20.77, -0.373, 1.887)
  circle(g, shadow, 0, 20.77, -0.326, 1.421)
  circle(g, sand, 0, 20.77, -0.275, 1.302)
  for (let j = 0; j < 24; j++) {
    const a = (j * pi) / 12
    stroke(
      g,
      cream,
      0.994 * Math.cos(a),
      20.77 + 0.994 * Math.sin(a),
      1.27 * Math.cos(a + 0.14),
      20.77 + 1.27 * Math.sin(a + 0.14),
      -0.139,
      0.132,
      0.13,
    )
  }
  circle(g, bronze, 0, 20.77, -0.185, 0.869)
  for (let i = 0; i < 12; i++) {
    const a = -2.48 + i * 0.374,
      b = a + 0.374
    stroke(
      g,
      cream,
      0.579 * Math.cos(a),
      20.77 + 0.605 * Math.sin(a),
      0.579 * Math.cos(b),
      20.77 + 0.605 * Math.sin(b),
      -0.06,
      0.093,
      0.124,
    )
  }
  stroke(g, cream, -0.5, 20.33, 0.3, 21.189, -0.094, 0.111, 0.147)
  stroke(g, cream, -0.01, 21.31, 0.498, 20.87, -0.05, 0.199, 0.147)
}

// Trace the service wings and the circular hall behind the avenue facade.
// The portico in the mapped outline is reconstructed separately in front.
const roofHeight = 22.051
function body(g) {
  const ring = city.buildings.find((b) => b[0] === postOfficeWay)[1][0]
  const contour = []
  for (let i = 0; i < ring.length - 2; i += 2) {
    const dx = ring[i] - cx,
      dz = ring[i + 1] - cz
    const x = dx * Math.cos(yaw) - dz * Math.sin(yaw),
      z = dx * Math.sin(yaw) + dz * Math.cos(yaw)
    if (z < -2) contour.push([x, z])
  }
  const plan = new T.Shape(contour.map(([x, z]) => new T.Vector2(x, -z)))
  const geo = new T.ExtrudeGeometry(plan, { depth: 23.88, bevelEnabled: false })
  mesh(g, 0xd4bda5, geo, 0, -1.85, 0).rotation.x = -pi / 2
  const roof = mesh(g, 0x757573, new T.ShapeGeometry(plan), 0, roofHeight, 0)
  roof.name = 'main-roof-deck'
  roof.rotation.x = -pi / 2
  // Rear and end elevations. Outside normals correspond to +Z in each frame.
  for (let i = 0; i < contour.length; i++) {
    const [x, z] = contour[i],
      [u, v] = contour[(i + 1) % contour.length]
    const dx = u - x,
      dz = v - z,
      len = Math.hypot(dx, dz)
    if (z > -4 && v > -4) continue
    const face = child(g, (x + u) / 2, 0, (z + v) / 2, -Math.atan2(dz, dx) + pi)
    box(face, grey, 0, -0.27, 0.026, len, 2.16, 0.09)
    box(face, white, 0, 17.92, 0.07, len, 0.21, 0.28)
    box(face, metal, 0, 22.03, 0.03, len, 0.21, 0.36)
    if (len < 2.2) continue
    const n = Math.max(1, Math.round(len / 3.8))
    for (let j = 0; j < n; j++) {
      const x = ((j + 0.5) / n - 0.5) * len
      for (let k = 0; k < 4; k++) {
        const y = 2.74 + 4.09 * k
        panel(face, sand, x, y, 0.085, 1.72, 2.586)
        panel(face, glass, x, y, 0.11, 1.446, 2.36)
        panel(face, wood, x, y + 0.415, 0.13, 1.453, 0.086)
        panel(face, wood, x, y, 0.136, 0.091, 2.4)
      }
    }
  }
}
export function createPostOffice() {
  const g = new T.Group()
  g.name = 'Галоўпаштамт'
  g.position.set(cx, 0, cz)
  g.rotation.y = yaw
  body(g)
  // Open 2018/2019 square-side photographs show blue rooftop lettering on
  // the SHORT return, distinct from the inscription above the entrance.
  // Actual edge (OSM #25387549): (52.86,-3.71) to (54.43,-35.16).
  // Run parallel to it, 0.76 m inboard. The previous rotation diverged
  // from that edge and put three feet outside the building. Ludvig14's
  // photo shows lattice rails behind the letters; their section is estimated.
  const end = child(g, 52.89, roofHeight, -19.45, Math.PI/2 - Math.atan2(1.57,31.45))
  end.name = 'end-sign'
  for(const y of [.88,1.94])box(end,0x6d6860,0,y,.013,17.5,.064,.085)
  const postHeight = 2.02
  const strokes = {П:['0006','0040','4046'],А:['0620','2046','1434'],Ш:['0006','2026','4046','0646'],
    Т:['0040','2026'],М:['0006','0023','2340','4046']}
  for(let i=-3;i<=3;i++){
    const upright=box(end,0x6d6860,i*2.62,postHeight/2,0,.085,postHeight,.085)
    upright.name='roof-sign-post-'+(i+4)
    // Short back-stay to the inboard side, based on the visible frame.
    const beam=box(end,0x6d6860,i*2.62,.465,-.25,.052,Math.hypot(.93,.5),.052)
    beam.rotation.x=Math.atan2(.5,.93)
    for(const [a,b,c,d] of strokes['ПАШТАМТ'[i+3]])
      stroke(end,0x39668e, i*2.62+(Number(a)-2)*.39, 1.56+(3-Number(b))*.24,
        i*2.62+(Number(c)-2)*.39, 1.56+(3-Number(d))*.24, .08,.16,.09)
  }
  wing(g, -1, 45.62)
  wing(g, 1, 42.12)
  entrance(g)
  parapet(g)
  return g
}
export const postOffice = {
  id: 'post-office',
  make: createPostOffice,
  view: postOfficeView,
  skip: [postOfficeWay],
}

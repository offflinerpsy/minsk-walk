// Only the surveyed street edges get custom elevations. Keep the original
// footprints, side walls, courtyards, collision data and roof triangles.
import * as T from 'three'
import { shopElevation } from './avenueShops.js'
import { part, line, surface, lettering } from './avenueDetail.js'
const hotel = 25387608,
  cinema = 25434674
const facades = new Map([
  [
    hotel,
    [
      [96.1, 0.698, 'hotel'],
      [13.2, 0.737, 'corner'],
      [49.6, -0.904, 'square'],
      [64.7, -0.914, 'west'],
    ],
  ],
  [
    cinema,
    [
      [74.8, 0.69, 'theatre'],
      [43.1, 0.705, 'shops'],
    ],
  ],
])
export function avenueElevation(id, length, u, v, height) {
  const edge = facades
    .get(id)
    ?.find(([w, a]) => Math.abs(length - w) < 0.5 && v * Math.sin(a) - u * Math.cos(a) > 0.999)
  if (!edge) return shopElevation(id, length, u, v, height)
  const g = new T.Group()
  g.name = 'avenue-' + edge[2]
  if (id === hotel) hotelFacade(g, edge[2], length, height)
  else cinemaFacade(g, edge[2], length, height)
  return g
}
const cream = 0xf1eadf,
  putty = 0xd7cbbb,
  recess = 0x635e59,
  granite = 0x734d44,
  bronze = 0x6d4231,
  iron = 0x383638,
  signs = 0xf7bc3a,
  sides = [-1, 1]
function opening(g, x, y, z, w, h, c, d = 0) {
  // A half circle above the spring line, with straight jambs down to y.
  const shape = new T.Shape()
  shape.moveTo(-w / 2, 0)
  shape.lineTo(w / 2, 0)
  shape.absarc(0, h - w / 2, w / 2, 0, Math.PI, false)
  shape.closePath()
  const geo = d
    ? new T.ExtrudeGeometry(shape, { depth: d, curveSegments: 8, bevelEnabled: false })
    : new T.ShapeGeometry(shape, 8)
  return part(g, c, x, y, z, 1, 1, 1, geo)
}
function windowBay(g, x, y, w, h, order, z = 0.09, wide = false) {
  // Assign a single lamp colour to each whole window, including bay windows.
  const tag = order % 9 === 0 ? 'cool' : order % 5 < 2 ? 'lit' : 'dark'
  part(g, recess, x, y, z, w + 0.22, h + 0.19)
  surface(part(g, 0x3f4c54, x, y, z + 0.022, w, h), tag)
  for (const f of wide ? [-0.25, 0, 0.25] : [0]) part(g, iron, x + f * w, y, z + 0.044, 0.052, h)
  part(g, 0xb1a99a, x, y - h / 2 - 0.077, z + 0.054, w + 0.27, 0.109, 0.21)
}
function balcony(g, x, y, w, stone) {
  part(g, stone, x, y, 0.49, w, 0.155, 1)
  part(g, iron, x, y + 0.68, 0.98, w, 0.06, 0.064)
  part(g, iron, x, y + 0.18, 0.98, w, 0.057, 0.058)
  for (const s of sides) {
    part(g, iron, x + s * (w / 2 - 0.03), y + 0.68, 0.56, 0.062, 0.06, 0.84)
    part(g, iron, x + s * (w / 2 - 0.03), y + 0.38, 0.97, 0.062, 0.64, 0.064)
    part(g, putty, x + s * w * 0.32, y - 0.215, 0.38, 0.2, 0.32, 0.74)
  }
  for (let i = 1; i < 11; i++) part(g, iron, x + w * (i / 11 - 0.5), y + 0.415, 0.993, 0.035, 0.51)
}
function entablature(g, w, h) {
  part(g, recess, 0, h - 0.37, 0.15, w + 0.18, 0.18, 0.41)
  part(g, cream, 0, h - 0.16, 0.32, w + 0.47, 0.22, 0.79)
  part(g, iron, 0, h - 0.021, 0.35, w + 0.55, 0.066, 0.82)
  for (let x = 0.45 - w / 2; x < w / 2; x += 0.85)
    part(g, putty, x, h - 0.5, 0.23, 0.19, 0.32, 0.61)
}
function hotelDoor(g, x, main, offset = 0) {
  const y = main ? 0.49 : 0.13,
    h = main ? 7.05 : 5.38,
    w = main ? 4.9 : 4.19
  opening(g, x, y, offset + 0.11, w + 0.35, h + 0.17, granite, 0.12)
  surface(opening(g, x, y, offset + 0.25, w, h, 0x324047), 'dark')
  const axis = y + h - w / 2
  for (let i = 1; i <= 7; i++) {
    const a = (Math.PI * i) / 8
    line(
      g,
      bronze,
      x,
      axis,
      x + w * 0.49 * Math.cos(a),
      axis + w * 0.49 * Math.sin(a),
      offset + 0.31,
      0.089,
      0.1,
    )
  }
  part(g, bronze, x, axis, offset + 0.32, w, 0.17, 0.11)
  for (let i = -2; i <= 2; i++)
    part(g, bronze, x + i * w * 0.19, (axis + y) / 2, offset + 0.32, 0.118, axis - y, 0.13)
  for (const s of sides) {
    part(g, brass, x + s * 0.132, y + 1.3, offset + 0.44, 0.075, 0.84, 0.11)
    part(g, 0xf9c772, x + s * w * 0.576, 2.67, offset + 0.37, 0.144, 0.62, 0.22)
  }
  if (!main) return
  // Glazed barrel canopy and three arch ribs over the entrance stairs.
  for (let i = 0; i < 10; i++) {
    const p = (i - 5) * 0.226,
      q = p + 0.226
    const a = x + Math.sin(p) * 3.47,
      b = 1.97 + Math.cos(p) * 1.92
    const u = x + Math.sin(q) * 3.47,
      v = 1.97 + Math.cos(q) * 1.92
    line(g, 0x859293, a, b, u, v, 1.96, 0.084, 3.46)
    for (const z of [0.45, 2.06, 3.72]) line(g, bronze, a, b, u, v, z, 0.152, 0.117)
  }
  for (const s of sides) part(g, bronze, x + s * 3.11, 1.62, 3.26, 0.21, 2.44, 0.22)
  for (let i = 0; i < 4; i++)
    part(g, granite, x, 0.46 - i * 0.103, 2 + i * 0.16, 7.34 + i * 0.24, 0.104, 3.6 + i * 0.32)
  lettering(g, 'HOTEL', x + 5.28, 5.03, 0.35, 3.52, 0.49, 0xb78f53)
  lettering(g, 'ГАСЦІНІЦА', x - 5.57, 5.03, 0.41, 5.09, 0.49, 0xb78f53)
  for (const s of sides) {
    part(g, brass, x + s * 2.95, 3.45, 0.43, 0.41, 0.072, 0.38)
    part(g, 0xf9c772, x + s * 2.95, 3.18, 0.56, 0.15, 0.48, 0.15)
  }
}
const brass = 0xa07b45
// Hand-drawn single-stroke cursive on the two rooftop signs.
function hotelSign(g, x, h) {
  for (const y of [0.2, 0.83, 1.46]) part(g, iron, x, h + y, 0.19, 17.22, 0.052, 0.05)
  for (const s of [-8, -4, 0, 4, 8]) part(g, iron, x + s, h + 0.77, 0.18, 0.092, 1.63, 0.074)
  const paths = [
    [
      [-7, 0.3],
      [-7.3, 0.53],
      [-6.9, 0.61],
      [-6, 0.35],
      [-5.1, 0.41],
      [-4.5, 0.84],
      [-3.03, 2.18],
      [-2.65, 2.18],
      [-3.63, 0.3],
      [-3.32, 0.26],
      [-1, 2.25],
      [-0.79, 2.1],
      [-1.98, 0.4],
      [-1.79, 0.25],
      [-1.3, 0.46],
    ],
    [
      [-1.3, 0.46],
      [-0.58, 1.27],
      [-1.03, 0.45],
      [-0.9, 0.29],
      [-0.42, 0.53],
      [0.29, 1.22],
      [-0.11, 0.43],
      [0.16, 0.3],
      [0.77, 0.62],
      [1.24, 1.28],
      [0.65, 0.3],
    ],
    [
      [1, 0.72],
      [2, 0.75],
    ],
    [
      [2.33, 1.23],
      [1.81, 0.42],
      [2, 0.29],
      [2.61, 0.57],
      [3.1, 1.17],
      [3.61, 1.2],
      [3.44, 0.92],
    ],
    [
      [3.1, 1.17],
      [2.57, 0.49],
      [2.84, 0.3],
      [3.55, 0.47],
      [4.26, 1.29],
      [3.68, 0.33],
      [4.16, 0.81],
      [5.1, 1.31],
    ],
    [
      [4.16, 0.81],
      [4.62, 0.29],
      [5.19, 0.47],
      [5.89, 0.83],
      [7.35, 0.9],
    ],
  ]
  for (const path of paths)
    for (let i = 1; i < path.length; i++) {
      const [u, v] = path[i - 1],
        [a, b] = path[i]
      surface(line(g, signs, x + u, h + v, x + a, h + b, 0.31, 0.149, 0.119), 'sign')
    }
}
function hotelGlobe(g, x, h) {
  const pivot = new T.Group()
  pivot.position.set(x, h + 1.69, 0.18)
  g.add(pivot)
  const circle = new T.TorusGeometry(1.46, 0.032, 4, 22)
  for (let i = 0; i < 4; i++)
    part(pivot, putty, 0, 0, 0, 1, 1, 1, circle).rotation.y = (i * Math.PI) / 4
  for (let i = -1; i <= 1; i++) {
    const scale = i === 0 ? 1 : 0.857
    part(pivot, putty, 0, i * 0.74, 0, scale, scale, 1, circle).rotation.x = Math.PI / 2
  }
  part(g, iron, x, h + 0.21, 0.19, 0.6, 0.49, 0.59)
  for (let i = 0; i < 4; i++) {
    const cx = x + 2.65 + i * 0.73
    for (let j = 0; j < 3; j++) {
      const a = (j * Math.PI) / 3
      const dx = 0.26 * Math.cos(a),
        dy = 0.26 * Math.sin(a),
        cy = h + 1.47
      surface(line(g, signs, cx - dx, cy - dy, cx + dx, cy + dy, 0.29, 0.083, 0.075), 'sign')
    }
  }
  for (const y of [0.2, 0.83, 1.46]) part(g, iron, x + 3.28, h + y, 0.19, 6.56, 0.052, 0.05)
}
function hotelFacade(g, kind, w, h) {
  const main = kind === 'hotel',
    corner = kind === 'corner',
    square = kind === 'square'
  const bottom = 0xd8b9a5,
    middle = 0xe9d7cc
  surface(part(g, bottom, 0, 3.45, 0.014, w, 9.9), 'sandstone')
  surface(part(g, middle, 0, 9.22, 0.014, w, 2.76), 'sandstone')
  part(g, cream, 0, (h + 10.47) / 2, 0.011, w, h - 10.47)
  part(g, granite, 0, -0.51, 0.043, w, 2.99, 0.13)
  for (const y of [1, 7.86, 10.55]) part(g, y > 1 ? cream : bronze, 0, y, 0.148, w, 0.118, 0.31)
  entablature(g, w, h)
  const count = corner ? 3 : main ? 27 : square ? 14 : 18
  for (let i = 0; i < count; i++) {
    const x = w * ((i + 0.5) / count - 0.5),
      bay = (main && i < 3) || (corner && i > 0) || (square && i === 11) || (main && i % 9 === 6)
    const portal = (main && i === 0) || (square && i === 11)
    const high = main && i >= 4
    if (!portal) {
      if (high && i % 2) {
        surface(part(g, 0x30404b, x, 2.59, 0.093, 2.06, 3.82), 'display')
        part(g, bronze, x, 3.81, 0.153, 2.18, 0.14, 0.14)
        part(g, iron, x, 2.63, 0.16, 0.091, 3.91, 0.11)
      } else {
        windowBay(g, x, high ? 2.03 : 2.77, high ? 1.08 : 1.5, high ? 1.84 : 3.49, i)
        if (high) part(g, bronze, x, 3.94, 0.17, 0.63, 0.62, 0.17, new T.CircleGeometry(0.5, 10))
      }
    }
    if (!main || i !== 0) windowBay(g, x, 6.45, 1.37, 1.48, i + 5)
    windowBay(g, x, 9.17, 1.36, 1.65, i + 11)
    if (bay) part(g, middle, x, 14.75, 0.37, 3.23, 8.23, 0.81)
    for (let f = 0; f < 3; f++) {
      const y = 11.97 + f * 2.69,
        order = i * 17 + f * 13
      const terrace = !bay && i % 5 === 0 && f < 2
      windowBay(
        g,
        x,
        terrace ? y - 0.18 : y,
        bay ? 2.94 : 1.38,
        terrace ? 2.12 : 1.66,
        order,
        bay ? 0.824 : 0.098,
        bay,
      )
      if (terrace) balcony(g, x, y - 1.3, 2.53, putty)
      if (bay) part(g, cream, x, y + 1, 0.47, 3.38, 0.18, 0.91)
    }
  }
  for (let j = 0; j < 3; j++) {
    // Set backs, glazing bars and relief keep the projecting bays legible.
    const y = 2 + j * 2.16
    for (const s of sides) part(g, putty, s * (w / 2 - 0.21), y, 0.126, 0.13, 2.17, 0.13)
  }
  if (corner) hotelGlobe(g, -w / 2 + 0.31, h)
  if (main) {
    hotelDoor(g, -w / 2 + 1.78, true, 0.12)
    hotelSign(g, -w / 2 + 1.76, h)
  }
  if (square) {
    hotelDoor(g, w * (11.5 / count - 0.5), false)
    hotelSign(g, w / 2 - 10.9, h)
  }
}
function foyer(g, x, i) {
  const r = 2.37,
    spring = 3.44
  // The pale green inner wall sits behind the front arch. Model the soffit
  // and both jambs so the depth remains apparent when walking along the row.
  opening(g, x, 0.08, 0.088, 2 * r, spring + r - 0.08, 0x70908e)
  for (const s of sides) {
    part(g, putty, x + s * (r + 0.115), spring / 2, 0.533, 0.23, spring, 1.03)
    part(g, cream, x + s * (r + 0.226), spring / 2, 1.038, 0.15, spring, 0.14)
  }
  for (let j = 0; j < 18; j++) {
    const a = (j * Math.PI) / 18,
      b = ((j + 1) * Math.PI) / 18
    const arc = (radius, c, z, h, d) =>
      line(
        g,
        c,
        x + radius * Math.cos(a),
        spring + radius * Math.sin(a),
        x + radius * Math.cos(b),
        spring + radius * Math.sin(b),
        z,
        h,
        d,
      )
    arc(r + 0.1, putty, 0.553, 0.23, 1.01)
    arc(r + 0.24, cream, 1.031, 0.135, 0.179)
    const t = r + 0.56
    line(
      g,
      recess,
      x + (r + 0.34) * Math.cos(a),
      spring + (r + 0.34) * Math.sin(a),
      x + t * Math.cos(a),
      spring + t * Math.sin(a),
      1.025,
      0.043,
    )
  }
  part(g, granite, x, 0.083, 0.72, 2 * r, 0.124, 1.32)
  part(g, 0xf9c772, x, 5.37, 0.63, 0.54, 0.059, 0.27)
  for (const s of sides) {
    const u = x + s * 1.78
    part(g, bronze, u, 0.64, 0.68, 0.075, 1.01, 0.075)
    for (let j = 0; j < 3; j++) {
      part(g, 0x3c5445, u, 0.44 + j * 0.295, 0.68, 0.46, 0.14, 0.41)
      surface(part(g, 0x875344, u, 0.524 + j * 0.295, 0.68, 0.35, 0.081, 0.33), 'flowers')
    }
  }
  part(g, putty, x, 3.15, 0.15, 2 * r, 0.161, 0.18)
  surface(opening(g, x, 0.178, 0.18, 2.2, 3.69, 0x44636a), 'dark')
  if (i === 1 || i === 2) {
    for (const s of sides) {
      surface(part(g, 0x3e494d, x + s * 0.508, 1.49, 0.208, 0.97, 2.48), 'display')
      part(g, bronze, x + s * 0.108, 1.48, 0.264, 0.053, 0.59, 0.07)
    }
    part(g, cream, x, 2.78, 0.207, 2.36, 0.148, 0.19)
  } else poster(g, x, 1.52, 0.223, i)
}
function poster(g, x, y, z, i) {
  // Original abstract posters, no externally loaded artwork.
  part(g, cream, x, y, z, 1.34, 2.08, 0.16)
  part(g, i % 2 ? 0x293244 : 0x813834, x, y, z + 0.098, 1.19, 1.91)
  surface(
    part(g, 0xf0ba71, x, y + 0.245, z + 0.126, 0.758, 0.758, 0.05, new T.CircleGeometry(0.5, 18)),
    'flowers',
  )
  for (let j = 0; j < 3; j++)
    part(g, cream, x, y - 0.42 - j * 0.13, z + 0.149, 0.88 - j * 0.146, 0.051)
}
function cinemaFacade(g, kind, w, h) {
  const theatre = kind === 'theatre',
    bays = theatre ? 24 : 14,
    width = w / bays
  const lower = 0xb2aaa0,
    stone = 0xe0d9cb
  const split = theatre ? 12 : bays,
    start = split * width - w / 2
  const trim = 6.98
  surface(part(g, lower, 0, (trim - 1.9) / 2, 0.025, w, trim + 1.9), 'dressed')
  surface(part(g, stone, 0, (h + trim) / 2, 0.025, w, h - trim), 'sandstone')
  part(g, granite, 0, -0.61, 0.065, w, 1.72, 0.12)
  part(g, cream, 0, trim, 0.24, w, 0.177, 0.561)
  part(g, recess, 0, trim - 0.172, 0.162, w, 0.122, 0.386)
  part(g, cream, 0, 9.73, 0.15, w, 0.143, 0.37)
  entablature(g, w, h)
  for (let i = 0; i < bays; i++) {
    const x = width * (i + 0.5) - w / 2,
      ornate = i % 6 === 4
    for (let j = 0; j < 3; j++) {
      const terrace = j === 1 && (ornate || i % 6 === 1)
      const y = 8.31 + j * 2.73 - (terrace ? 0.175 : 0)
      windowBay(g, x, y, 1.23, terrace ? 2.08 : 1.57, i * 7 + j * 11)
      if (terrace) {
        balcony(g, x, y - 1.05, 2.67, putty)
        part(g, cream, x, y + 1.17, 0.236, 2.02, 0.149, 0.436)
        if (ornate) {
          for (const s of sides) {
            part(g, cream, x + s * 1.01, y, 0.242, 0.346, 2.28, 0.45)
            part(g, putty, x + s * 1.01, y, 0.48, 0.189, 1.8)
            for (const dy of [-0.62, 0.06, 0.74])
              part(
                g,
                cream,
                x + s * 1.01,
                y + dy,
                0.493,
                0.263,
                0.263,
                0.067,
                new T.CircleGeometry(0.5, 9),
              )
            opening(g, x + s * 1.01, y + 1.11, 0.261, 0.972, 0.632, putty, 0.124)
            opening(g, x + s * 1.01, y + 1.17, 0.389, 0.738, 0.481, recess)
            opening(g, x + s * 1.01, y + 1.17, 0.404, 0.555, 0.371, stone)
          }
        }
      }
    }
    if (i >= split) continue
    if (i % 2 === 0) {
      const sx = x + width * 0.5
      surface(part(g, 0x3d4850, sx, 1.95, 0.162, 4.73, 3.21), 'display')
      part(g, iron, sx, 2.97, 0.227, 4.79, 0.16, 0.131)
      part(g, putty, sx, 3.73, 0.163, 5.05, 0.17, 0.301)
      for (const s of sides) {
        part(g, iron, sx + s * 0.773, 1.88, 0.238, 0.083, 3.14, 0.112)
        part(g, brass, sx + s * 2.27, 1.93, 0.232, 0.066, 3.26, 0.087)
      }
      part(g, 0xf9c772, sx, 2.85, 0.194, 4.52, 0.056, 0.06)
    }
    if (i % 4 < 2) {
      opening(g, x, 4.41, 0.117, 1.48, 1.92, recess)
      surface(opening(g, x, 4.53, 0.157, 1.24, 1.67, 0x404952), 'dark')
      part(g, iron, x, 5.23, 0.196, 0.062, 1.49)
    } else windowBay(g, x, 5.37, 1.26, 1.57, i * 3)
  }
  if (!theatre) return
  const step = (w / 2 - start) / 5
  // Four cinema arches beside the gated courtyard bay.
  for (let i = 0; i < 5; i++) {
    const x = start + step * (i + 0.5)
    const lowerWall = new T.Shape()
    lowerWall.moveTo(-step / 2, -0.62)
    lowerWall.lineTo(-2.38, -0.62)
    lowerWall.absarc(0, 3.44, 2.38, Math.PI, 0, true)
    lowerWall.lineTo(2.38, -0.62)
    lowerWall.lineTo(step / 2, -0.62)
    lowerWall.lineTo(step / 2, trim)
    lowerWall.lineTo(-step / 2, trim)
    lowerWall.closePath()
    const geo = new T.ExtrudeGeometry(lowerWall, {
      depth: 0.959,
      bevelEnabled: false,
      curveSegments: 9,
    })
    surface(part(g, lower, x, 0, 0.038, 1, 1, 1, geo), 'dressed')
    if (!i) {
      opening(g, x, -0.56, 0.117, 4.79, 6.4, 0x574f4a)
      opening(g, x, 0.33, 0.128, 3.21, 4.12, 0x8c857b)
      opening(g, x, 0.33, 0.139, 2.77, 3.83, 0xb9b19f)
      for (let j = -1; j <= 1; j++) {
        surface(part(g, 0x51636a, x + j * 0.78, 2.11, 0.15, 0.48, 0.94), 'dark')
        part(g, 0x696056, x + j * 0.78, 1.58, 0.16, 0.56, 0.059)
      }
      for (let j = 0; j < 12; j++)
        part(g, iron, x + (j - 5.5) * 0.374, 1.76, 0.48, 0.047, 3.68, 0.05)
      part(g, iron, x, 3.45, 0.48, 4.69, 0.105, 0.081)
    } else foyer(g, x, i - 1)
    const pier = x - step * 0.5
    if (i > 0) {
      poster(g, pier, 1.51, 1.02, i)
      part(g, granite, pier, 0.02, 0.89, step - 4.62, 0.359, 0.56)
      part(g, putty, pier, 4.71, 1.024, 0.87, 0.87, 0.084, new T.CircleGeometry(0.5, 16))
    }
  }
  part(g, cream, start + 2.5 * step, trim, 0.611, 5 * step, 0.163, 1.195)
  lettering(g, 'КІНАТЭАТР', start + 1.5 * step, 6.39, 1.064, 6.23, 0.52, 0x63564d, 0.69)
  lettering(g, 'ЦЭНТРАЛЬНЫ', start + 2.5 * step, 6.39, 1.067, 6.71, 0.56, 0xc3292f, 0.69)
  lettering(g, 'КИНОТЕАТР', start + 3.5 * step, 6.39, 1.064, 6.23, 0.52, 0x63564d, 0.69)
}

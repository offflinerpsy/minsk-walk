import { architecturalLight } from './lighting.js'
import { independenceLight } from './independenceLight.js'
import { stationHallLight } from './stationHall.js'
import { shopGlassMesh } from './avenueGlass.js'
import { avenueElevation } from './avenueBuildings.js'
import { avenueLight, avenueWash } from './avenueDetail.js'
import { prospect } from './prospect.js'
import * as T from 'three'
import { city, rand, ground } from './geo.js'
import { bay, facadeMaterial } from './facades.js'
import { landmark } from './landmarks.js'
import { extra } from './extra.js'
import { front } from './fronts.js'
import { neighbourElevation, neighbourRoofFaces } from './bogdanovichDetails.js'
import { elevation, makeElevation, museumID, riverHouseID } from './oldfront.js'
const fronts = new Map([
  [25387321, [-110.75, 312.75, -1.073]],
  [25327537, [-16.3, 249.23, -1.832]],
  [25327517, [205.5, 222.6, 0.806]],
  [25327511, [168.7, 207.6, 0.684]],
])
const unique = new Map([
  [25387231, ['hall', 38.91, 25.04, -58.54, 382.75, -2.66965]],
  [538208752, ['spirit', 21.37, 32.77, -52.27, 220.69, -1.87368]],
  [482601336, ['mary', 30.78, 46.2, -153.85, 431.99, 2.23322]],
  [25327478, ['opera']],
  [56144897, ['island']],
])
const pastels = [
  0xead9bb, 0xf3ead7, 0xefecdf, 0xdec49e, 0xdbbeaa, 0xdddbbe, 0xc8d4cc, 0xe6daa9, 0xf1ddd1,
]
const limestone = [0xd9c5a9, 0xe1ceaf, 0xe8d9c3, 0xd2bfa3, 0xe7d6bd, 0xdacdb9]
const ash = [0xd8d0c2, 0xc3bcae, 0xcebda8, 0xd5c9bc, 0xb6afa7, 0xc0c6c5, 0xded9cf, 0xdbd2be]
const slate = [0x83463c, 0xa65336, 0x924635, 0x853f30, 0x675e57, 0x79645a, 0x53605d, 0x56665f]
const steel = [0x65635e, 0x766f6b, 0x7b7771, 0x76605b, 0x777f81, 0x50605d]
const color = new T.Color()
const palette = {
  red: 0xa34533,
  black: 0x434042,
  green: 0x476a5f,
  yellow: 0xeacd88,
  blue: 0x475e7b,
  orange: 0xeea764,
  brown: 0x785041,
  серый: 0x8d8982,
  maroon: 0x783532,
  firebrick: 0x923f33,
  silver: 0xa7aaae,
}
function tint(raw, fallback) {
  if (!raw) return fallback
  const a = raw.split(';')[0].toLowerCase().trim()
  if (/^#?[0-9a-f]{6}$/.test(a)) return parseInt(a.replace('#', ''), 16)
  return palette[a] ?? T.Color.NAMES[a] ?? fallback
}

// Indexed faces, with flat normals and linear colours packed into bytes.
// Build and release one tile at a time to limit peak heap usage.
class Batch {
  p = []
  uv = []
  c = []
  n = []
  style = []
  index = []
  face(a, b, c, d, tint, style, u0, v0, u1, v1, u2, v2) {
    let ax = b[0] - a[0],
      ay = b[1] - a[1],
      az = b[2] - a[2]
    let bx = c[0] - a[0],
      by = c[1] - a[1],
      bz = c[2] - a[2]
    const x = ay * bz - az * by,
      y = az * bx - ax * bz,
      z = ax * by - ay * bx
    const k = 127 / (Math.hypot(x, y, z) || 1)
    color.setHex(tint)
    const i = this.style.length
    this.index.push(i, i + 1, i + 2)
    this.p.push(...a, ...b, ...c)
    this.uv.push(u0, v0, u1, v1, u2, v2)
    if (d) {
      this.index.push(i, i + 2, i + 3)
      this.p.push(...d)
      this.uv.push(u2, v0)
    }
    for (let j = 0; j < (d ? 4 : 3); ++j) {
      this.c.push(Math.round(color.r * 255), Math.round(color.g * 255), Math.round(color.b * 255))
      this.n.push(Math.round(k * x), Math.round(k * y), Math.round(k * z))
      this.style.push(style)
    }
  }
  quad(a, b, c, d, col, panel = -1, u = 0, v = 0) {
    this.face(a, b, c, d, col, panel, 0, 0, 0, v, u, v)
  }
  roof(vertices, face, y, slope, col, style) {
    // The first edge of each hip face is the eave. Align seams to it.
    const [x, z] = vertices[face[0]],
      [X, Z] = vertices[face[1]]
    const len = Math.hypot(X - x, Z - z) || 1,
      u = (X - x) / len,
      v = (Z - z) / len
    const poly = face.map((i) => new T.Vector2(vertices[i][0], vertices[i][1]))
    const verts = face.map((i) => {
      const [a, b, h] = vertices[i]
      return [
        [a, y + h * slope, b],
        ((a - x) * u + (b - z) * v) / 3.2,
        (((b - z) * u - (a - x) * v) * Math.hypot(1, slope)) / 3.2,
      ]
    })
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(poly, [])) {
      const [a, b, c] = [verts[k], verts[j], verts[i]]
      this.face(a[0], b[0], c[0], null, col, style, a[1], a[2], b[1], b[2], c[1], c[2])
    }
  }
  finish(scene, material, near = false) {
    if (!this.index.length) return
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('panel', new T.Float32BufferAttribute(this.style, 1))
    geo.setAttribute('normal', new T.Int8BufferAttribute(this.n, 3, true))
    geo.setAttribute('color', new T.Uint8BufferAttribute(this.c, 3, true))
    geo.setIndex(this.index)
    geo.computeBoundingSphere()
    const mesh = new T.Mesh(geo, material)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.name = near ? 'Street details' : 'Building shells'
    if (!near) return scene.add(mesh)
    const group = new T.LOD()
    group.position.copy(geo.boundingSphere.center)
    mesh.position.copy(group.position).negate()
    group.addLevel(mesh, 0)
    group.addLevel(new T.Group(), geo.boundingSphere.radius + 170, 0.04)
    scene.add(group)
  }
}
const avenueName = /незалежнасц|независимост/i
const avenue = city.roads.filter(([k, , , p, name]) => k >= 3 && avenueName.test(name))
function facesAvenue(x, z, nx, nz) {
  for (const [, , , p] of avenue) {
    for (let i = 2; i < p.length; i += 2) {
      const u = p[i] - p[i - 2],
        v = p[i + 1] - p[i - 1]
      const a = x - p[i - 2],
        b = z - p[i - 1],
        t = Math.max(0, Math.min(1, (a * u + b * v) / (u * u + v * v || 1)))
      const dx = u * t - a,
        dz = v * t - b
      if (dx * dx + dz * dz < 48 * 48 && nx * dx + nz * dz > 13) return true
    }
  }
  return false
}
function styleFor(b, r) {
  const [id, , height, levels, old, hip, addr = '', tags = {}] = b
  const type = tags.kind,
    pick = (a) => a[Math.floor(r() * a.length)]
  const utility = /^(garage|garages|service|shed|warehouse|parking|guardhouse)$/.test(type)
  const residential = /^(apartments|residential|dormitory)$/.test(type)
  const historic = !!old && !utility
  const prospect = avenueName.test(addr) && levels > 1 && levels <= 7 && !utility
  const classical =
    prospect ||
    (!old &&
      levels > 2 &&
      levels < 7 &&
      !utility &&
      /Маркса|Энгельса|Леніна|Камсамольская|Камуністычная|Кісялёва|Захарава|Незалежнасці|Валадарскага/i.test(
        addr,
      ))
  const ribbon =
    tags.material === 'glass' ||
    (!old &&
      !classical &&
      (type === 'office' || type === 'commercial') &&
      (!hip || levels > 7) &&
      r() < 0.68)
  const brick =
    tags.material === 'brick' ||
    (!historic &&
      !classical &&
      !ribbon &&
      (type === 'industrial' || (residential && levels < 8 && r() < 0.22)))
  const ornamental = classical || historic
  const panel = utility
    ? bay.stucco
    : ribbon
      ? bay.office
      : prospect
        ? bay.avenue
        : classical
          ? bay.classical
          : historic
            ? bay.townhouse
            : brick
              ? bay.brick
              : bay.panel
  const plainRoof = hip
    ? pick(historic ? slate : steel)
    : pick([0x888581, 0x918e85, 0x7a7671, 0x827e77])
  const plainWall = pick(
    classical
      ? limestone
      : historic
        ? pastels
        : brick
          ? [0xc18e74, 0xe2ceae, 0xd9c0ac, 0xc9a287]
          : ash,
  )
  let roof = tint(tags.roof, plainRoof),
    wall = tint(tags.paint, plainWall)
  if (id === 25327515) wall = 0xe6bd76
  if (id === museumID) {
    wall = 0xe4d6c3
    roof = 0x7d4235
  }
  if (id === riverHouseID) {
    wall = 0xf1cea2
    roof = 0x7b5546
  }
  if (id === 25327537) {
    roof = 0x874337
    wall = 0xfff9eb
  }
  if (id === 25327560) {
    roof = 0xa6a4a1
    wall = 0xcac7c1
  }
  if (id === 25327517) {
    roof = 0x834436
    wall = 0xd3d9c0
  }
  const redRoof = hip && roof >> 16 > 1.35 * ((roof >> 8) & 255)
  const shops =
    type === 'retail' ||
    type === 'commercial' ||
    (historic &&
      /Зыбіцкая|Інтэрнацыянальная|Рэвалюцыйная|Багдановіча|Герцэна/i.test(addr) &&
      type !== 'church')
  return {
    wall,
    roof,
    panel,
    ornamental,
    residential,
    historic,
    prospect,
    utility,
    shops: shops && id !== museumID && id !== riverHouseID,
    roofKind: hip ? (redRoof ? bay.tile : bay.zinc) : bay.gravel,
    trim: historic ? 0xf9f4e7 : classical ? 0xe9dfcb : 0xc6c2b9,
    arcade: prospect && [25387473, 25434675, 35995661, 35995662, 27422412].includes(id),
    balcony: residential && levels > 2 && !historic && levels <= 16 && height > 9 && r() < 0.8,
    stride: historic ? 3.1 : prospect ? 3.52 : ribbon ? 3.1 : 3.8,
  }
}
// Local axes run along the façade, up, and out toward the street.
function block(b, shell, trim, facades) {
  let [id, rings, height, levels, old, hip, , tags = {}] = b
  const r = rand(id),
    s = styleFor(b, r)
  if (id === 25327517) {
    height = 5.4
    levels = 1
  }
  if (id === museumID) height = 9.2
  const base = ground(b.cx, b.cz) + (id === museumID ? 0.46 : 0),
    top = base + height
  const loops = rings.map((p) => {
    let loop = []
    for (let i = 0; i < p.length - 2; i += 2) loop.push(new T.Vector2(p[i], p[i + 1]))
    return loop
  })
  if (!loops[0].length) return
  let longest = 0
  const outline = loops[0]
  for (let i = 1; i < outline.length; i++)
    if (
      outline[i].distanceTo(outline[(i + 1) % outline.length]) >
      outline[longest].distanceTo(outline[(longest + 1) % outline.length])
    )
      longest = i
  for (const loop of loops) {
    for (let i = 0; i < loop.length; i++) {
      const { x, y: z } = loop[i],
        { x: X, y: Z } = loop[(i + 1) % loop.length]
      const length = Math.hypot(X - x, Z - z)
      if (length < 0.01) continue
      const u = (X - x) / length,
        v = (Z - z) / length,
        mx = (x + X) / 2,
        mz = (z + Z) / 2
      const study = loop === outline && elevation(id, length, u, v)
      const model = study
        ? makeElevation(study, length)
        : loop === outline && (neighbourElevation(id, length, u, v) || avenueElevation(id, length, u, v, height))
      if (model) {
        model.position.set(mx, base, mz)
        model.rotation.y = Math.atan2(v, -u)
        facades.add(model)
        continue
      }
      const p = (a, h, d = 0) => [x + u * a + v * d, h, z + v * a - u * d]
      const panel = (a, b, y, Y, col, style = -1, n = 1, m = 1) => {
        if (b - a < 0.02 || Y - y < 0.01) return
        shell.quad(
          p(a, y),
          p(a, Y),
          p(b, Y),
          p(b, y),
          col,
          style < 0 ? -1 : style + 0.01 + r() * 0.98,
          n,
          m,
        )
      }
      const strip = (y, Y, d, D, col, batch = trim) => {
        batch.quad(p(0, y, d), p(0, Y, D), p(length, Y, D), p(length, y, d), col)
      }
      // A projecting block whose rear lies against the wall.
      function projection(a, w, y, h, d, col, closed = false) {
        const l = a - w / 2,
          j = a + w / 2,
          Y = y + h
        const A = p(l, y, d),
          B = p(l, Y, d),
          C = p(j, Y, d),
          D = p(j, y, d)
        const E = p(l, y),
          F = p(l, Y),
          G = p(j, Y),
          H = p(j, y)
        trim.quad(A, B, C, D, col)
        trim.quad(B, F, G, C, col)
        trim.quad(E, F, B, A, col)
        trim.quad(D, C, G, H, col)
        if (closed) trim.quad(A, D, H, E, col)
      }
      const main = i === longest && loop === outline
      const front = s.prospect && loop === outline && facesAvenue(mx, mz, v, -u)
      const foyer =
        !fronts.has(id) &&
        id !== museumID &&
        id !== riverHouseID &&
        length >= 6.8 &&
        !s.utility &&
        (main || (front && length > 17) || (s.historic && length > 17 && r() > 0.58))
      const shop =
        length > 4.4 &&
        loop === outline &&
        ((front && !/government|public|university/.test(tags.kind)) || s.shops)
      const columns = Math.max(1, Math.round(length / s.stride)),
        width = length / columns
      const wide = width >= 2.25,
        detail = length > 5 && !fronts.has(id) && !s.utility
      const plinth = Math.min(top - 0.5, base + (s.ornamental ? 0.45 : 0.36))
      const floor = Math.min(base, ground(x, z), ground(X, Z), ground(mx, mz)) - 1.3
      const ceiling =
        levels > 1
          ? plinth + ((top - plinth) / (levels + (shop ? 0.21 : 0))) * (shop ? 1.21 : 1)
          : top
      const upper = wide ? s.panel : bay.stucco
      const lower = shop ? (s.arcade ? bay.arcade : s.ornamental ? bay.shop : bay.retail) : upper
      const foundation = s.ornamental ? 0xa69883 : 0x928b84
      const first = foyer || shop || s.utility
      if (!first) {
        panel(0, length, floor, plinth, foundation, bay.stone, length / 3, 1)
        panel(0, length, plinth, top, s.wall, upper, columns, levels)
      } else {
        const entry = foyer ? Math.floor(columns / 2) : -1,
          from = width * entry,
          to = from + width
        const bays = (a, b, n) => {
          if (n <= 0) return
          panel(a, b, floor, plinth, foundation, bay.stone, n, 1)
          panel(a, b, plinth, ceiling, s.wall, lower, n, 1)
        }
        if (entry >= 0) {
          const sill = Math.min(
            ceiling - 2.3,
            ground(x + u * (from + width / 2), z + v * (from + width / 2)) + 0.07,
          )
          bays(0, from, entry)
          panel(from, to, floor, sill, foundation, bay.stone)
          panel(from, to, sill, ceiling, s.wall, s.ornamental ? bay.oak : bay.entry)
          bays(to, length, columns - entry - 1)
          if (detail) {
            const a = from + width / 2
            projection(a, width * 0.72, sill - 0.11, 0.13, 0.45, foundation)
            const y = sill + (ceiling - sill) * 0.85
            if (!s.ornamental) projection(a, width * 0.79, y, 0.14, 0.94, 0xa19d96, true)
            else {
              projection(a, width * 0.72, y, 0.13, 0.32, s.trim, true)
              for (let d of [-1, 1])
                projection(a + width * 0.31 * d, 0.12, sill, y - sill, 0.12, s.trim)
            }
          }
        } else bays(0, length, columns)
        if (levels > 1) panel(0, length, ceiling, top, s.wall, upper, columns, levels - 1)
      }
      if (s.ornamental) {
        strip(top - 0.42, top - 0.26, 0, 0.19, 0xb6aa94, shell)
        strip(top - 0.26, top - 0.08, 0.19, 0.31, s.trim, shell)
        strip(top - 0.08, top, 0.31, 0, s.roof, shell)
        if (detail) {
          strip(top - 0.53, top - 0.43, 0.05, 0.09, s.trim)
          if (!foyer) strip(plinth - 0.13, plinth + 0.025, 0.08, 0.07, s.trim)
          if (levels > 1) {
            strip(ceiling - 0.19, ceiling - 0.06, 0, 0.16, 0xb6ab98)
            strip(ceiling - 0.06, ceiling + 0.06, 0.16, 0.16, s.trim)
            strip(ceiling + 0.06, ceiling + 0.1, 0.16, 0, s.trim)
          }
          const floorH = (top - ceiling) / (levels - 1 || 1)
          if (front && levels > 3) {
            const frieze = top - floorH
            strip(frieze - 0.04, frieze + 0.11, 0.29, 0.29, s.trim)
            strip(frieze - 0.21, frieze - 0.04, 0.04, 0.29, 0xb6aa97)
            strip(frieze + 0.11, frieze + 0.17, 0.29, 0, 0xc9bea8)
            for (let j = 0; j <= columns; j++) {
              const a = Math.max(0.24, Math.min(length - 0.24, j * width))
              projection(a, 0.41, ceiling + 0.07, frieze - ceiling - 0.19, 0.23, s.trim)
              projection(a, 0.57, frieze - 0.42, 0.19, 0.32, s.trim)
              projection(a, 0.56, ceiling + 0.08, 0.25, 0.31, s.trim)
            }
          }
          if ((s.historic || front) && wide) {
            for (let j = 0; j < columns; j++) {
              const a = width * (j + 0.5)
              for (let k = 0; k < levels; k++) {
                if (!k && (shop || (foyer && j === Math.floor(columns / 2)))) continue
                const y = k ? ceiling + floorH * (k - 1) : plinth
                const h = k ? floorH : ceiling - plinth
                projection(a, width * 0.5, y + h * 0.225, 0.095, 0.16, s.trim)
              }
            }
            if (s.historic && length > 8) {
              const a = 0.26
              projection(a, 0.09, plinth, top - plinth - 0.25, 0.1, 0x6a6159)
              for (let h = plinth + 0.55; h < top - 0.5; h += 3)
                projection(a, 0.14, h, 0.06, 0.13, 0x4b4742)
            }
          }
        }
      } else if (length > 2 && height > 5) {
        strip(top - 0.22, top, 0.09, 0.09, s.trim, shell)
        strip(top, top + 0.04, 0.09, -0.19, 0x88827a, shell)
      }
      if (
        s.balcony &&
        detail &&
        !front &&
        width > 2.75 &&
        columns >= 5 &&
        loop === outline &&
        (main || r() < 0.36)
      ) {
        const h = (top - ceiling) / (levels - 1)
        const rail = 0x525960,
          concrete = r() < 0.52 ? 0xb1a99d : 0x9faeac
        for (let j = 1; j < columns - 1; j += 5) {
          const a = width * (j + 0.5),
            w = Math.min(3.2, width * 0.87),
            l = a - w / 2,
            b = a + w / 2
          for (let k = 0; k < levels - 1; k++) {
            const floor = ceiling + k * h
            projection(a, w, floor - 0.08, 0.16, 0.91, 0xcecbc1, true)
            for (let side of [l, b])
              trim.quad(
                p(side, floor),
                p(side, floor + 0.93),
                p(side, floor + 0.93, 0.9),
                p(side, floor, 0.9),
                concrete,
              )
            trim.quad(
              p(l, floor + 0.12, 0.91),
              p(l, floor + 0.93, 0.91),
              p(b, floor + 0.93, 0.91),
              p(b, floor + 0.12, 0.91),
              concrete,
            )
            trim.quad(
              p(l, floor + 0.92, 0.91),
              p(l, floor + 1, 0.91),
              p(b, floor + 1, 0.91),
              p(b, floor + 0.92, 0.91),
              rail,
            )
          }
        }
      }
    }
  }
  const xy = loops.flat()
  let anchor = null,
    area = 0
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(loops[0], loops.slice(1))) {
    const a = xy[k],
      c = xy[i],
      b = xy[j]
    const A = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))
    if (A > area) {
      area = A
      anchor = [a, b, c]
    }
    shell.face(
      [a.x, top, a.y],
      [b.x, top, b.y],
      [c.x, top, c.y],
      null,
      s.roof,
      hip ? -1 : s.roofKind + 0.3,
      a.x / 4,
      a.y / 4,
      b.x / 4,
      b.y / 4,
      c.x / 4,
      c.y / 4,
    )
  }
  const slope = [25431428, 25431445].includes(id) ? 0.12 : old ? 0.54 : 0.39
  if (hip) {
    const [vertices, faces] = neighbourRoofFaces(id, hip)
    for (const face of faces) shell.roof(vertices, face, top, slope, s.roof, s.roofKind + 0.4)
  }
  if (!anchor || s.utility || fronts.has(id) || height < 5) return
  const edge = outline[longest],
    next = outline[(longest + 1) % outline.length]
  const len = edge.distanceTo(next)
  if (len < 8) return
  const u = (next.x - edge.x) / len,
    v = (next.y - edge.y) / len
  function stack(x, z, base, w, d, h, col, cap) {
    const pts = [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ].map(([a, b]) => [x + (u * a * w - v * b * d) / 2, base, z + (v * a * w + u * b * d) / 2])
    const upper = pts.map(([x, y, z]) => [x, y + h, z])
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      trim.quad(pts[i], upper[i], upper[j], pts[j], col)
    }
    trim.quad(...upper, cap)
  }
  if (hip) {
    if (!s.historic && r() < 0.43) return
    const [x, z, h] = hip[0].reduce((a, b) => (a[2] > b[2] ? a : b))
    if (h < 1.4) return
    let y = top + slope * h
    stack(x, z, y - 0.6, 1, 0.62, 1.68, 0xc5b6a3, 0x766e67)
    stack(x, z, y + 1.06, 1.17, 0.76, 0.15, 0x8f857b, 0x605954)
  } else if (area > 120 && levels >= 3) {
    // The centroid of a triangulated face stays outside courtyard holes.
    const [a, b, c] = anchor,
      x = (a.x + b.x + c.x) / 3,
      z = (a.y + b.y + c.y) / 3
    const margin = area / (3 * Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)))
    if (margin > 2.4) {
      stack(x, z, top, 3.5, 2.6, 1.71, 0xbab6ac, 0x726d65)
      stack(x, z, top + 1.7, 3.76, 2.81, 0.17, 0x6d6762, 0x94928d)
    } else if (margin > 0.85) stack(x, z, top, 1.3, 0.85, 0.81, 0xaaa59f, 0x6f7170)
  }
}
// Use the same sky for window reflections as for the background. Tag panes at
// bake time, keeping the architectural models renderable as ordinary meshes.
const glazing = new Set([
  0x38474e, 0x334855, 0x434147, 0x504944, 0x48525a, 0x544d48, 0x363e45, 0x45474a, 0x4e5554,
  0x405360, 0x34424a, 0x465263, 0x566778, 0x617987, 0x71909f, 0x80a1b4, 0x8ab1c8, 0x786252,
  0x79594a, 0x90756a, 0xae9590, 0xb3b7c8, 0xc6d3d9, 0xa9b5c5, 0x868899,
])
// 0–255 already belong to wall, glazing (5…254) and Avenue details (246…255).
// Only a batch containing this panel needs a wider integer attribute.
export const museumMatteFinish = 256
export function landmarkMaterial(sky, phase, clock) {
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shadowSide: T.DoubleSide,
  })
  material.userData.museumLamps = [new T.Vector3(), new T.Vector3()]
  material.onBeforeCompile = (s) => {
    s.uniforms.museumLamps = { value:material.userData.museumLamps }
    s.uniforms.churchBase = { value: ground(-619.6, 1168.4) }
    s.uniforms.postBase = { value: ground(-371.3, 1166.8) }
    s.uniforms.gateBase = { value: ground(-360.68, 1672.8) }
    s.uniforms.panorama = sky
    s.uniforms.phase = phase
    s.uniforms.basinTime = clock
    s.vertexShader =
      'attribute float finishType; varying float surfaceType; varying float liteSeed; varying vec3 metre;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    surfaceType=finishType>${museumMatteFinish-.5} ? 0. : (finishType>4.5 ? 1. : finishType);
    liteSeed=finishType;
    metre=position;
  `,
      )
    s.fragmentShader =
      `
  varying float surfaceType; varying float liteSeed;varying vec3 metre;
  uniform float phase,basinTime; uniform vec3 museumLamps[2];
  uniform sampler2D panorama; uniform float gateBase,churchBase,postBase;
  float grain(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  ` +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
  vec3 n=inverseTransformDirection(normal,viewMatrix);
  vec2 wall=vec2(dot(metre.xz,vec2(n.z,-n.x)),metre.y);
  float nearFactor=1.-smoothstep(25.,135.,length(vViewPosition));
  vec2 p=abs(n.y)>.75?metre.xz:wall;
  diffuseColor.rgb*=.988+nearFactor*(grain(floor(p*65.))-.5)*.116;
  // Painted metal under the two actual portal lamps: ordinary diffuse pigment,
  // never an emitting pane. Distance and incidence vary over the sign face.
  // Tolerance matters: a constant perspective-interpolated 256 can land at
  // 255.99998 even though all three stored vertex values are exactly 256.
  if(liteSeed>${museumMatteFinish-.5}) {
    float wash=0.;
    for(int i=0;i<2;i++){
      vec3 d=museumLamps[i]-metre;
      wash+=max(dot(n,normalize(d)),0.)/(.45+dot(d,d));
    }
    reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.0,.79,.50)*wash*2.8*smoothstep(.35,1.6,phase);
  }
  else {
  ${architecturalLight}
  ${avenueWash}
  ${independenceLight}
  else ${stationHallLight}
  else ${avenueLight}
  else if(surfaceType>.5 && surfaceType<1.5){
   vec3 ray=reflect(normalize(metre-cameraPosition),n);
   float a=phase>0.?2.5:1.3;
   ray.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*ray.xz;
   ray.y=max(.015,ray.y);
   vec3 glow=texture2D(panorama,equirectUv(normalize(ray))).rgb;
   float skyAmount=smoothstep(-.4,.32,dot(normalize(metre-cameraPosition),vec3(0.,1.,0.)));
   // Historic panes use a stable, per-pane light mask, not a world grid
   // that can cut through an arched window halfway up the frame.
   float paneRand=fract(liteSeed*.61803);
   float light=liteSeed>4.5?step(.64,paneRand):step(.59,grain(floor(p/vec2(2.7,3.4))));
   if(liteSeed>4.5){
     float grazing=1.-abs(dot(n,normalize(metre-cameraPosition)));
     totalEmissiveRadiance+=glow*(.036+.245*grazing*grazing)*(phase>1.?.1:1.)*(.67+.56*paneRand);
   }
   totalEmissiveRadiance+=glow*(.04+.18*skyAmount)*(phase>1.?.14:1.);
   totalEmissiveRadiance+=mix(vec3(.67,.37,.14),vec3(.42,.33,.23),grain(floor(p*.28)))*min(phase,1.)*light;
  }else if(surfaceType>3.5){totalEmissiveRadiance+=vec3(1.,.55,.17)*min(1.,phase);
  }else if(surfaceType>2.5){totalEmissiveRadiance+=vec3(1.15,.045,.06)*min(1.,phase);
  }else if(surfaceType>1.5){
   vec2 b=p*vec2(3.85,11.8);
   b.x+=.5*mod(floor(b.y),2.);
   float edge=min(fract(b.x)*3.,fract(b.y));
   float seam=1.-smoothstep(.025,.115,edge);
   diffuseColor.rgb*=.92+nearFactor*(.21*(grain(floor(b))-.5)+.38*seam);
  }
  }
  `,
      )
  }
  return material
}
export function bakeLandmark(scene, g, stonework, panes) {
  const finish = []
  let hasMuseumSign = false
  g.updateMatrixWorld(true)
  let p = [],
    n = [],
    c = [],
    v = new T.Vector3(),
    w = new T.Vector3(),
    mat = new T.Matrix3()
  g.traverse((o) => {
    if (!o.isMesh) return
    let geo = o.geometry,
      { position, normal } = geo.attributes
    mat.getNormalMatrix(o.matrixWorld)
    let tint = o.material.color || new T.Color(0xffffff)
    const paint = tint.getHex(),
      type =
        paint === 0xf9c772
          ? 4
          : paint === 0xbb2630
            ? 3
            : glazing.has(paint)
              ? 1
              : [0xad4932, 0xc36548, 0x913c27].includes(paint)
                ? 2
                : 0
    if (o.userData.museumSignWash) hasMuseumSign = true
    if (o.userData.museumLantern && paint === 0xf9c772)
      stonework.userData.museumLamps[o.userData.museumLantern<0?0:1].setFromMatrixPosition(o.matrixWorld)
    const oldPane =
      type === 1 &&
      [0x38474e, 0x334855, 0x34424a].includes(paint) &&
      Math.abs(o.matrixWorld.elements[14]) < 500
    const code = oldPane
      ? 5 +
        (Math.abs(
          Math.round(
            701 * o.matrixWorld.elements[12] +
              137 * o.matrixWorld.elements[13] +
              199 * o.matrixWorld.elements[14],
          ),
        ) %
          250)
      : type
    for (let i = 0; i < (geo.index?.count || position.count); i++) {
      let j = geo.index ? geo.index.getX(i) : i
      v.fromBufferAttribute(position, j).applyMatrix4(o.matrixWorld)
      w.fromBufferAttribute(normal, j).applyNormalMatrix(mat)
      if (panes && o.userData.showcasePane) {
        panes.positions.push(v.x, v.y, v.z)
        panes.normals.push(w.x, w.y, w.z)
        continue
      }
      p.push(v.x, v.y, v.z)
      n.push(w.x, w.y, w.z)
      c.push(tint.r, tint.g, tint.b)
      finish.push(o.userData.museumSignWash ? museumMatteFinish : (o.userData.avenueFinish ?? code))
    }
  })
  let geometry = new T.BufferGeometry()
  for (let [k, v] of [
    ['position', p],
    ['normal', n],
    ['color', c],
  ])
    geometry.setAttribute(k, new T.Float32BufferAttribute(v, 3))
  const FinishAttribute = hasMuseumSign ? T.Uint16BufferAttribute : T.Uint8BufferAttribute
  geometry.setAttribute('finishType', new FinishAttribute(finish, 1))
  const mesh = new T.Mesh(geometry, stonework)
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
}
export function blocks(scene, skies, clock = { value: 0 }) {
  const sky = { value: skies[0] },
    phase = { value: 0 },
    stonework = landmarkMaterial(sky, phase, clock)
  const replaced = new Set(prospect.flatMap((m) => m.skip))
  for (const model of prospect) {
    const g = model.make()
    g.position.y = ground(g.position.x, g.position.z)
    bakeLandmark(scene, g, stonework)
  }
  const { material, sunset } = facadeMaterial()
  const sets = new Map(),
    studies = new T.Group()
  for (const b of city.buildings) {
    if (replaced.has(b[0])) continue
    const id = b[0],
      cx = b.cx,
      cz = b.cz
    if (unique.has(id)) {
      const [type, w, d, x, z, a] = unique.get(id)
      let g
      if (w) {
        g = landmark(type, w, d)
        g.position.set(x, ground(x, z), z)
        g.rotation.y = a
      } else {
        g = extra(type)
        g.position.y = ground(g.position.x, g.position.z)
      }
      bakeLandmark(scene, g, stonework)
      continue
    }
    if (fronts.has(id)) {
      let [x, z, a] = fronts.get(id),
        model = front(id)
      model.position.set(x, ground(cx, cz), z)
      model.rotation.y = a
      bakeLandmark(scene, model, stonework)
    }
    const tile = Math.floor(cx / 480) * 100 + Math.floor(cz / 480)
    if (!sets.has(tile)) sets.set(tile, [])
    sets.get(tile).push(b)
  }
  for (const buildings of sets.values()) {
    const shell = new Batch(),
      trim = new Batch()
    for (const b of buildings) block(b, shell, trim, studies)
    shell.finish(scene, material)
    trim.finish(scene, material, true)
  }
  if (studies.children.length) {
    const panes = { positions: [], normals: [] }
    bakeLandmark(scene, studies, stonework, panes)
    if (panes.positions.length) scene.add(shopGlassMesh(panes, sky, phase))
  }
  return (mode) => {
    sky.value = skies[+!!mode]
    phase.value = mode
    sunset(!!mode)
  }
}

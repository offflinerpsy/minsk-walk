import {createHallSkylight} from "./hallSkylight17.js"
import { installGateHands } from './gateHands12.js'
import { seatHall22 } from './additions/hall22.js'
import { installHallHands } from './hallHands12.js'
import { masonryGLSL, mineralField, landmarkFinish, finishDetail, detailAttribute } from './masonry.js'
import { cx as museumX, cz as museumZ } from './kupalaThreshold.js'
import { bindWalls } from './minskMaterials.js'
import { kupalaMuseum } from './additions/kupala-museum.js'
import { architecturalLight } from './lighting.js'
import { independenceLight } from './independenceLight.js'
import { stationWalkers, squareUniforms } from './stationReflections19.js'
import { stationHallLight } from './stationHall.js'
import { shopBay } from './circusShops.js'
import { shopGlassMesh } from './avenueGlass.js'
import { avenueElevation } from './avenueBuildings.js'
import { avenueLight, avenueWash } from './avenueDetail.js'
import { prospectScenery as prospect } from './prospect.js'
import * as T from 'three'
import { city, rand, ground } from './geo.js'
import { bay, facadeMaterial } from './facades.js'
import { landmark } from './landmarks.js'
import { extra } from './extra.js'
import { front } from './fronts.js'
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
  // These eight-storey wings are outside the seven-storey avenue heuristic.
  // The ranges are the street edges of the current outer OSM rings, inclusive.
  const circus = id === 25431870 ? [0, 4, 0xf1cfc7, 0x655655, 3.22] :
    id === 25432607 ? [1, 7, 0xf1d8c7, 0x675c56, 3.34] :
    id === 25432613 ? [0, 0, 0xf3ddbd, 0x765f52, 3.13] : null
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
    circus,
    wall: circus ? circus[2] : wall,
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
    stride: circus ? circus[4] : historic ? 3.1 : prospect ? 3.52 : ribbon ? 3.1 : 3.8,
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
        : loop === outline && avenueElevation(id, length, u, v, height)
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
      // Both rectified returns in evidence/r7/photos/credits.json have nine
      // axes. Limit the override to the photographed outer edge of each way.
      const photoReturn = loop === outline && i === 3 && (id === 25431870 || id === 25432607)
      const nominal = Math.max(1, Math.round(length / s.stride)),
        columns = photoReturn ? 9 : nominal,
        width = length / columns
      const wide = width >= 2.25,
        detail = length > 5 && !fronts.has(id) && !s.utility
      const plinth = Math.min(top - 0.5, base + (s.ornamental ? 0.45 : 0.36))
      const floor = Math.min(base, ground(x, z), ground(X, Z), ground(mx, mz)) - 1.3
      if (s.circus && loop === outline && i >= s.circus[0] && i <= s.circus[1] &&
          levels === 8 && height >= 24 && wide) {
        // Continuous architectural datums over sloping pavements. The display
        // plinth follows each bay independently, never placing a step in the path.
        const stone = s.circus[3], granite = 0x403c3d, bronze = 0x3b3430
        const cream = 0xffedda, shade = 0x997e71, cap = 0x775f59
        const belt = base + 7.55, span = top - belt
        // On both photo planes the two upper string courses lie about
        // 36% and 50% of the way down from the eaves to the plinth.
        const frieze = top - (photoReturn ? .36 * span : 2 * (span / 6))
        const story = photoReturn ? (frieze - belt) / 4 : span / 6
        const upperStory = photoReturn ? (top - frieze) / 2 : story
        const head = Math.min(belt - 2.14,
          Math.max(base + 4.24, ground(x, z) + 3.05, ground(X, Z) + 3.05))
        panel(0, length, head, belt, stone, bay.classical, columns, 1)
        panel(0, length, belt, frieze, s.wall, bay.classical, columns, 4)
        panel(0, length, frieze, top, s.wall, bay.townhouse, columns, 2)
        // Keep the major silhouette and cornice shadows even beyond the trim LOD.
        function moulding(y, depth, trimColor) {
          strip(y - .29, y - .18, 0, depth * .53, cap, shell)
          strip(y - .18, y - .12, depth * .53, depth, shade, shell)
          strip(y - .12, y + .045, depth, depth, trimColor, shell)
          strip(y + .045, y + .10, depth, 0, 0x74645c, shell)
        }
        moulding(head, .26, 0xad917d)
        moulding(belt, .42, cream)
        moulding(frieze, .54, cream)
        if (photoReturn) moulding(belt + 3 * story, .32, cream)
        moulding(top - .13, .63, cream)
        strip(frieze - .51, frieze - .29, .045, .045, 0xb79182, shell)
        strip(top - .62, top - .42, .04, .04, 0xbc988a, shell)
        strip(top - .04, top + .10, .16, .16, cap, shell)
        strip(top + .10, top, .16, -.08, s.roof, shell)
        // Small independent LOD for fittings, sharing the existing facade
        // material and the avenue's reflection pass.
        shell.fittings ??= new Batch()
        shell.panes ??= { positions: [], normals: [] }
        // The long canopy is on Kupaly 17. The inner returns of both
        // buildings have low windows instead of continuous retail frontage.
        // See docs/circus-R7-photos.md.
        const terrace = id === 25431870 && i === 4
        const low = id === 25431870 ? i > 0 && i < 4 : id === 25432607 && i >= 2 && i <= 6
        if (terrace) {
          const l = width, end = width * 14
          const y = Math.max(ground(x,z),ground(X,Z)) + 2.86
          trim.quad(p(l,y+.44),p(l,y,1.18),p(end,y,1.18),p(end,y+.44),0x504443)
          trim.quad(p(l,y,1.18),p(l,y-.13,1.18),p(end,y-.13,1.18),p(end,y,1.18),bronze)
          for (const a of [l,end])
            trim.face(p(a,y+.44),p(a,y,1.18),p(a,y),null,bronze,-1,0,0,0,0,0,0)
        }
        for (let j = 0; j < columns; j++) {
          const a = width * (j + .5), left = width * j, right = left + width
          const grade = ground(x + u * a, z + v * a)
          const sill = grade + .08
          const arched = terrace && (j === 0 || j === 14)
          const door = terrace ? arched : low ? id === 25432607 && i === 3 && j === 1 :
            columns > 3 && j === Math.floor(columns / 2)
          const cellar = low && !door
          const lintel = Math.min(head, sill + (cellar ? 2.48 : 4.35))
          const glass = door ? bay.oak : bay.shop
          panel(left, right, floor, sill, granite, bay.stone)
          if (cellar) {
            // Recess a sash in the stone with solid reveals at its atlas boundaries.
            const sy = sill + .26, ph = lintel - sy
            const l = a-width*54/256, b = a+width*54/256
            const Y = sy + ph*68/256, H = sy + ph*216/256
            const recessed = (u,v) => p(a+(u-.5)*width,sy+ph*v,-.19)
            shell.quad(recessed(0,0),recessed(0,1),recessed(1,1),recessed(1,0),stone,bay.classical+.01+r()*.98,1,1)
            for (const [start,stop,B,T] of [[left,l,sill,lintel],[b,right,sill,lintel],[l,b,sill,Y],[l,b,H,lintel]])
              shell.quad(p(start,B),p(start,T),p(stop,T),p(stop,B),stone,-2)
            for (const side of [l,b])
              shell.quad(p(side,Y),p(side,H),p(side,H,-.19),p(side,Y,-.19),0x493f3b,-2)
            for (const level of [Y,H])
              shell.quad(p(l,level),p(l,level,-.19),p(b,level,-.19),p(b,level),0x7f6e63,-2)
            projection(a,b-l+.16,Y-.085,.085,.105,0x917b6b,true)
          } else {
            shopBay({ shell, trim, p, a, width, sill, lintel, arched, door, head, belt,
              style: glass + .01 + r() * .98, seed: (id % 97) * 4 + i * 11 + j + 1, stone })
          }
          panel(left, right, lintel, head, stone, bay.stone)
          if (lintel < head - .25)
            projection(a, width * .83, lintel - .03, .14, .15, 0x947a66, true)
          // Projecting sills and staggered pairs of shallow iron guard rails.
          for (let k = 0; k < 6; k++) {
            const y = photoReturn && k >= 4 ? frieze + (k - 4) * upperStory : belt + k * story
            // A sloped stone sill sheds water beyond the plaster. The
            // triangular ends need one face each instead of a full box.
            const lo = a - width * .27, hi = a + width * .27
            const sy = y + (k >= 4 ? upperStory : story) * .218
            trim.quad(p(lo,sy,.21),p(lo,sy+.098),p(hi,sy+.098),p(hi,sy,.21),cream)
            trim.quad(p(lo,sy),p(lo,sy,.21),p(hi,sy,.21),p(hi,sy),cream)
            for (const x of [lo,hi])
              trim.face(p(x,sy),p(x,sy+.098),p(x,sy,.21),null,cream,-1,0,0,0,0,0,0)
            const pediment = photoReturn ? j === 2 || j === 6 : columns <= 2 ? j === 0 : j%4===1
            if (low && k === 0 && pediment) {
              // Paired pilasters, a raking cornice and low stone balusters.
              const y0 = belt + .18, y1 = belt + 2*story - .23
              for (const dir of [-1,1]) {
                const tx = a+dir*width*.337, tip = a+dir*width*.43
                projection(tx,.235,y0,y1-y0,.305,cream)
                projection(tx,.366,y1-.19,.19,.365,cream,true)
                trim.face(p(a,y1+.64,.28),p(tip,y1,.28),p(a,y1,.28),null,0xc6ad92,-1,0,0,0,0,0,0)
                trim.quad(p(a,y1+.64,.4),p(a,y1+.76,.4),p(tip,y1+.12,.4),p(tip,y1,.4),cream)
                trim.quad(p(a,y1+.76),p(a,y1+.76,.4),p(tip,y1+.12,.4),p(tip,y1+.12),cream)
              }
              projection(a,width*.86,y1-.085,.135,.4,cream,true)
              projection(a,width*.65,y0+.55,.09,.36,cream,true)
              for (let n=-3;n<=3;n++) projection(a+width*.075*n,.094,y0,.55,.29,cream)
            }
            const balcony = photoReturn ? pediment || j === 4 : j%4===1
            if ((!low && k < 4 && (j+i)%4 === 1 && k%2 === 0) || (low && k===4 && balcony)) {
              if (photoReturn && pediment)
                projection(a, width * .85, y + upperStory * .93, .14, .32, cream, true)
              projection(a, width * .67, y + .46, .14, .55, shade, true)
              const l = a - width * .31, end = a + width * .31
              trim.quad(p(l,y+1.23,.51),p(l,y+1.31,.51),p(end,y+1.31,.51),p(end,y+1.23,.51),bronze)
              for (let b = 0; b <= 8; b++) {
                const post = l + (end-l)*b/8
                trim.quad(p(post,y+.58,.51),p(post,y+1.25,.51),
                  p(post+.04,y+1.25,.51),p(post+.04,y+.58,.51),bronze)
              }
            }
          }
          for (const y of [frieze, top-.13])
            for (const offset of [-.32, 0, .32])
              projection(a + width * offset, .29, y - .44, .21, .26, cream, true)
        }
        for (let j = 0; j <= columns; j++) {
          const a = Math.max(.31, Math.min(length - .31, j * width))
          projection(a, .38, floor, belt - floor - .30, .19, stone)
          projection(a, .58, head - .49, .18, .25, 0x947d6c, true)
          projection(a, .58, belt - .56, .24, .29, 0xb29680, true)
          if (photoReturn) {
            // The broad pilasters bracket each group of three bays and
            // terminate at the lower course. The two upper floors are flat.
            if ([1, 4, 5, 8].includes(j)) {
              projection(a, .54, belt + .13, 3 * story - .47, .24, cream)
              projection(a, .70, belt + 3 * story - .54, .24, .34, cream, true)
            }
            continue
          }
          projection(a, .40, belt + .13, frieze - belt - .65, .24, 0xf2dfcb)
          projection(a, .60, belt + .11, .31, .33, cream, true)
          projection(a, .60, frieze - .66, .25, .34, cream, true)
          projection(a, .27, frieze + .13, top - frieze - .70, .13, 0xead3c4)
        }
        // Preserve the existing material choices on every subsequent edge.
        // Each omitted cellar bay used one draw each for base, sash and lintel.
        if (photoReturn) for (let n = columns; n < nominal; n++) { r(); r(); r() }
        continue
      }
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
  if (hip) for (const face of hip[1]) shell.roof(hip[0], face, top, slope, s.roof, s.roofKind + 0.4)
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
function landmarkMaterial(sky, phase, clock, scene) {
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shadowSide: T.DoubleSide,
  })
  material.onBeforeCompile = (s) => {
    s.uniforms.mineral = { value: mineralField() }
    s.uniforms.museumBase = { value: ground(museumX, museumZ) }
    s.uniforms.churchBase = { value: ground(-619.6, 1168.4) }
    s.uniforms.postBase = { value: ground(-371.3, 1166.8) }
    Object.assign(s.uniforms, stationWalkers(scene).uniforms)
    s.uniforms.gateBase = { value: ground(-360.68, 1672.8) }
    s.uniforms.panorama = sky
    s.uniforms.phase = phase
    s.uniforms.basinTime = clock
    s.vertexShader =
      'attribute vec4 finishDetail; varying vec4 detailUV; attribute float finishType; varying float surfaceType; varying float liteSeed; varying vec3 metre;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    surfaceType=finishType>4.5 ? 1. : finishType;
    liteSeed=finishType;
    detailUV=finishDetail;
    metre=position;
  `,
      )
    s.fragmentShader =
      `
  ${masonryGLSL}
  varying vec4 detailUV;
  ${squareUniforms}
  uniform float museumBase;
  varying float surfaceType; varying float liteSeed;varying vec3 metre;
  uniform float phase,basinTime;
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
  ${landmarkFinish}
  ${architecturalLight}
  ${avenueWash}
  ${independenceLight}
  else ${stationHallLight}
  else ${avenueLight}
  else if(surfaceType>.5 && surfaceType<1.5){
   vec3 incident=normalize(metre-cameraPosition);
   vec3 ray=reflect(incident,n);
   float a=phase>0.?2.5:1.3;
   ray.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*ray.xz;
   ray.y=max(.015,ray.y);
   vec3 glow=texture2D(panorama,equirectUv(normalize(ray))).rgb;
   float skyAmount=smoothstep(-.4,.32,dot(normalize(metre-cameraPosition),vec3(0.,1.,0.)));
   // Historic panes use a stable, per-pane light mask, not a world grid
   // that can cut through an arched window halfway up the frame.
   float paneRand=fract(liteSeed*.61803);
   float light=liteSeed>4.5?step(.64,paneRand):step(.59,grain(floor(p/vec2(2.7,3.4))));
   if(streetPane){
     glow*=vec3(.18,.25,.21);
     diffuseColor.rgb*=vec3(.46,.68,.55);
   }
   if(craft==1.){
     paneRand=detailUV.w;
     light=step(.47,paneRand);
     float border=min(min(detailUV.x,1.-detailUV.x),min(detailUV.y,1.-detailUV.y));
     float transmission=smoothstep(.0,.085,border);
     float sheen=1.-abs(dot(n,incident));
     glow*=.53+.53*transmission+.79*sheen*sheen;
     diffuseColor.rgb*=.54+.47*transmission;
     totalEmissiveRadiance+=(streetPane?.16:1.)*innerLight(detailUV.xy,incident,n,paneRand,min(phase,1.),light);
   }
   if(liteSeed>4.5){
     float grazing=1.-abs(dot(n,normalize(metre-cameraPosition)));
     totalEmissiveRadiance+=glow*(.036+.245*grazing*grazing)*(phase>1.?.1:1.)*(.67+.56*paneRand);
   }
   totalEmissiveRadiance+=glow*(.04+.18*skyAmount)*(phase>1.?.14:1.);
   if(craft!=1.)totalEmissiveRadiance+=mix(vec3(.67,.37,.14),vec3(.42,.33,.23),grain(floor(p*.28)))*min(phase,1.)*light;
  }else if(surfaceType>3.5){totalEmissiveRadiance+=vec3(1.,.55,.17)*min(1.,phase);
  }else if(surfaceType>2.5){totalEmissiveRadiance+=vec3(1.15,.045,.06)*min(1.,phase);
  }
  `,
      )
    bindWalls(s)
  }
  return material
}
function bake(scene, g, stonework, panes) {
  const details = []
  const finish = [], instanceMatrix = new T.Matrix4(), instanceTint = new T.Color()
  g.updateMatrixWorld(true)
  let p = [],
    n = [],
    c = [],
    v = new T.Vector3(),
    w = new T.Vector3(),
    mat = new T.Matrix3()
  g.traverse((o) => {
    if (!o.isMesh) return
    // The photographic relief and flag need their original UVs. Keep each
    // one small mesh separate from the colour-only masonry batch.
    if (o.userData.gateMedallion || o.userData.keepUV) {
      const relief = new T.Mesh(o.geometry, o.material)
      relief.name = o.name
      relief.applyMatrix4(o.matrixWorld)
      relief.receiveShadow = true
      scene.add(relief)
      return
    }
    let geo = o.geometry,
      { position, normal } = geo.attributes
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
    const finishCode = o.userData.avenueFinish ?? code
    const craft = finishDetail(o, paint, finishCode, oldPane)
    // Static landmarks end up in one world-space draw. Expand instance
    // transforms here too, including non-uniform scale and linear RGB tint.
    const count = o.isInstancedMesh ? o.count : 1
    for (let instance = 0; instance < count; instance++) {
      let matrix = o.matrixWorld, color = tint
      if (o.isInstancedMesh) {
        o.getMatrixAt(instance, instanceMatrix)
        matrix = instanceMatrix.premultiply(o.matrixWorld)
        if (o.instanceColor) {
          o.getColorAt(instance, instanceTint)
          color = instanceTint.multiply(tint)
        }
      }
      mat.getNormalMatrix(matrix)
      if (craft && !o.userData.showcasePane) {
        const m = matrix.elements
        const seed = Math.abs(Math.round(m[12]*453 + m[13]*313 + m[14]*173)) % 256
        details.push([finish.length, geo, craft, seed])
      }
      for (let i = 0; i < (geo.index?.count || position.count); i++) {
        let j = geo.index ? geo.index.getX(i) : i
        v.fromBufferAttribute(position, j).applyMatrix4(matrix)
        w.fromBufferAttribute(normal, j).applyNormalMatrix(mat)
        if (panes && o.userData.showcasePane) {
          panes.positions.push(v.x, v.y, v.z)
          panes.normals.push(w.x, w.y, w.z)
          continue
        }
        p.push(v.x, v.y, v.z)
        n.push(w.x, w.y, w.z)
        c.push(color.r, color.g, color.b)
        finish.push(finishCode)
      }
    }
  })
  let geometry = new T.BufferGeometry()
  for (let [k, v] of [
    ['position', p],
    ['normal', n],
    ['color', c],
  ])
    geometry.setAttribute(k, new T.Float32BufferAttribute(v, 3))
  geometry.setAttribute('finishDetail', detailAttribute(finish.length, details))
  geometry.setAttribute('finishType', new T.Uint8BufferAttribute(finish, 1))
  const mesh = new T.Mesh(geometry, stonework)
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
}
export function blocks(scene, skies, clock = { value: 0 }) {
  const sky = { value: skies[0] },
    phase = { value: 0 },
    stonework = landmarkMaterial(sky, phase, clock, scene)
  const replaced = new Set(prospect.flatMap((m) => m.skip))
  // The shared #76/#78 junction must show the actual two-storey building even
  // in this park-only branch. If the museum visit is installed, it owns this OSM
  // footprint and its normal model loop below; never render it twice.
  if (!replaced.has(kupalaMuseum.skip[0])) {
    const g = kupalaMuseum.make()
    g.position.y = ground(g.position.x, g.position.z)
    bake(scene, g, stonework)
    replaced.add(kupalaMuseum.skip[0])
  }
  for (const model of prospect) {
    const g = model.make()
    g.position.y = ground(g.position.x, g.position.z)
    if(model.id==='gates')installGateHands(scene,g)
    bake(scene, g, stonework)
  }
  const { material, sunset } = facadeMaterial(sky, phase)
  const sets = new Map(),
    studies = new T.Group()
  for (const b of city.buildings) {
    if (replaced.has(b[0])) continue
    // The whole three-metre structure is a glazed roof. No habitable storey.
    if (b[0]===33506454) {
      scene.add(createHallSkylight(b))
      continue
    }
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
      if(type==='hall'){
        seatHall22(g,ground)
        installHallHands(scene,g)
      }
      bake(scene, g, stonework)
      continue
    }
    if (fronts.has(id)) {
      let [x, z, a] = fronts.get(id),
        model = front(id)
      model.position.set(x, ground(cx, cz), z)
      model.rotation.y = a
      bake(scene, model, stonework)
    }
    const tile = Math.floor(cx / 480) * 100 + Math.floor(cz / 480)
    if (!sets.has(tile)) sets.set(tile, [])
    sets.get(tile).push(b)
  }
  const panes = { positions: [], normals: [] }
  for (const buildings of sets.values()) {
    const shell = new Batch(),
      trim = new Batch()
    for (const b of buildings) block(b, shell, trim, studies)
    shell.finish(scene, material)
    trim.finish(scene, material, true)
    if (shell.fittings) {
      shell.fittings.finish(scene, material, true)
      panes.positions.push(...shell.panes.positions)
      panes.normals.push(...shell.panes.normals)
    }
  }
  if (studies.children.length) bake(scene, studies, stonework, panes)
  if (panes.positions.length) scene.add(shopGlassMesh(panes, sky, phase))
  return (mode) => {
    sky.value = skies[+!!mode]
    phase.value = mode
    sunset(!!mode)
  }
}

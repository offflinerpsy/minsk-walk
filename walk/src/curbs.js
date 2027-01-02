import { detailedRun } from './roadIron.js'
import { wheelWear } from './streetSurface.js'
import * as T from 'three'
import { city, ground, R, samples, clamp, pass, passages, rand } from './geo.js'
import { tracks } from './trail.js'

// highway=bus_stop, from the same Minsk extract, in local metres. Keep the
// boarding areas flush. These are visual clearances, not accessibility data.
export const boarding = [
  [-583.3, 1348.2],
  [-512.2, 1242.4],
  [-375.4, 1166.9],
  [66.3, 751.8],
  [78.3, 782.5],
  [427.5, 489.5],
  [382.6, 486.4],
  [-72.6, 424.2],
  [-132.3, 375.2],
]

// The south-east half of each terrain cell belongs to a different
// triangle. Sample its plane so the ironwork follows the actual road surface.
export function roadHeight(x, z) {
  const h = (2 * R) / (samples - 1),
    a = Math.floor(x / h) * h,
    b = Math.floor(z / h) * h
  const u = (x - a) / h,
    v = (z - b) / h
  if (u + v <= 1) return ground(a, b) * (1 - u - v) + ground(a + h, b) * u + ground(a, b + h) * v
  return ground(a + h, b + h) * (u + v - 1) + ground(a + h, b) * (1 - v) + ground(a, b + h) * (1 - u)
}

const avenue = 'проспект Независимости'
const target = (k, b, n, x, z) =>
  k === 4 && !b && (n === 'площадь Свободы' || (n === avenue && z > 400 && z < 1400 && x > -690))

// Index obstacles once at build time. Segment coordinates follow the road
// direction (u,v) and the right-hand edge (-v,u) of each one-way carriageway.
function layout(roads) {
  const index = new Map(),
    carriers = []
  const bin = (x) => Math.floor(x / 24)
  const key = (a, b) => a + 512 * b
  function add(x, z, X, Z, r) {
    const len = Math.hypot(X - x, Z - z)
    if (!len) return
    const edge = { x, z, u: (X - x) / len, v: (Z - z) / len, len, r }
    for (let j = bin(Math.min(z, Z) - r - 2); j <= bin(Math.max(z, Z) + r + 2); j++)
      for (let i = bin(Math.min(x, X) - r - 2); i <= bin(Math.max(x, X) + r + 2); i++) {
        const cell = key(i, j)
        if (!index.has(cell)) index.set(cell, [])
        index.get(cell).push(edge)
      }
    return edge
  }
  for (const [k, w, b, p, n, lanes, oneway] of roads) {
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2],
        z = p[i - 1],
        X = p[i],
        Z = p[i + 1]
      if (Math.max(x, X) < -760 || Math.min(x, X) > 570 || Math.max(z, Z) < 170 || Math.min(z, Z) > 1510)
        continue
      const e = add(x, z, X, Z, k < 2 ? 0.9 : w / 2)
      if (!e || !target(k, b, n, x, z) || !oneway || e.len < 1) continue
      e.avenue = n === avenue
      e.lanes = lanes
      carriers.push(e)
    }
  }
  for (const { path, marks, below } of tracks)
    for (let j = 1; j < path.length; j++)
      if (!below((marks[j - 1] + marks[j]) / 2)) add(...path[j - 1], ...path[j], 0.82)
  for (const p of passages)
    for (const { edge, sign, run } of p.stairs)
      add(...p.xy(edge - sign * 2.1), ...p.xy(edge + sign * (run + 0.52)), 2.89)
  // Expand each zebra towards the outer kerb, even if a mapped path stops at its centre.
  for (const [x, z] of city.crossings)
    for (const e of carriers) {
      const a = (x - e.x) * e.u + (z - e.z) * e.v,
        b = -(x - e.x) * e.v + (z - e.z) * e.u
      if (a < -1.3 || a > e.len + 1.3 || Math.abs(b) > 1.3) continue
      add(x, z, x - e.v * (e.r + 2), z + e.u * (e.r + 2), 2.32)
    }
  for (const [x, z] of city.lamps)
    if (x > -760 && x < 570 && z > 170 && z < 1510) add(x - 0.01, z, x + 0.01, z, 0.37)
  for (const [x, z] of boarding) add(x - 0.1, z, x + 0.1, z, 10)
  function clear(e, x, z) {
    if (!pass(x, z)) return false
    for (const o of index.get(key(bin(x), bin(z))) ?? []) {
      if (o === e) continue
      // A continuation of the same carriageway is not an intersection.
      if (
        o.r === e.r &&
        e.u * o.u + e.v * o.v > 0.99995 &&
        (Math.abs(e.x + e.u * e.len - o.x) + Math.abs(e.z + e.v * e.len - o.z) < 0.01 ||
          Math.abs(o.x + o.u * o.len - e.x) + Math.abs(o.z + o.v * o.len - e.z) < 0.01)
      )
        continue
      const a = x - o.x,
        b = z - o.z,
        t = clamp(a * o.u + b * o.v, 0, o.len)
      if ((a - o.u * t) ** 2 + (b - o.v * t) ** 2 < (o.r + 0.58) ** 2) return false
    }
    return true
  }
  for (const e of carriers) {
    const count = Math.round(e.len)
    const runs = []
    let start = -1
    for (let j = 0; j <= count; j++) {
      const t = ((j + 0.5) * e.len) / count,
        d = e.r + 0.14
      if (j < count && clear(e, e.x + e.u * t - e.v * d, e.z + e.v * t + e.u * d)) {
        if (start < 0) start = j
      } else if (start >= 0) {
        if (j - start >= 4)
          runs.push({ start: (start * e.len) / count, step: e.len / count, count: j - start })
        start = -1
      }
    }
    e.runs = runs
  }
  return carriers
}

const plans = new WeakMap()
export function curbSections(roads) {
  if (!plans.has(roads)) plans.set(roads, layout(roads))
  return plans.get(roads)
}

// Reuse the existing 256 m moving ground patch. Paint in local road metres
// so that the gutter, wheel wear and tile ribbons line up with each block.
export function paintCurbs(c, roads, x, z, r, ribbons = false) {
  if (!ribbons && c?.canvas) wheelWear(c, roads, x, z, r)
  for (const e of curbSections(roads)) {
    const cx = x - e.x,
      cz = z - e.z
    const t = clamp(cx * e.u + cz * e.v, 0, e.len)
    if ((cx - e.u * t) ** 2 + (cz - e.v * t) ** 2 > (r * 1.42 + 20) ** 2) continue
    c.save()
    c.transform(e.u, e.v, -e.v, e.u, e.x - e.v * e.r, e.z + e.u * e.r)
    if (ribbons) {
      if (e.avenue && e.x > -470) {
        // The inlays keep going across flush bus bays. Paint below streets
        // and driveways so a stripe can never run over the asphalt.
        c.fillStyle = '#97675b'
        c.fillRect(0, 2.36, e.len, 0.68)
        c.fillStyle = '#ad7868'
        c.fillRect(0, 2.47, e.len, 0.46)
        c.fillStyle = '#d3ae60'
        c.fillRect(0, 5.04, e.len, 0.36)
      }
      c.restore()
      continue
    }
    for (const { start, step, count } of e.runs) {
      const len = count * step
      function strip(offset, width, color) {
        c.fillStyle = color
        c.fillRect(start, offset - width / 2, len, width)
      }
      strip(-0.12, 0.46, '#1b18152e')
      strip(-0.045, 0.17, '#15171999')
      strip(0.33, 0.38, '#61544425')
      for (let i = 0; i < e.lanes; i++) {
        const a = (-2 * e.r * (i + 0.5)) / e.lanes
        for (const d of [-0.79, 0.79]) {
          strip(a + d, 0.52, '#3029230e')
          strip(a + d, 0.26, '#241d1906')
        }
      }
    }
    c.restore()
  }
}

// Small procedural atlas. Top left is granite, top right a storm drain,
// bottom left a cast-iron cover. No photograph or network dependency.
function atlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d'),
    random = rand(3212)
  const rect = (color, x, y, w, h) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  rect('#dedbd5', 0, 0, 256, 256)
  for (let i = 0; i < 11000; i++)
    rect(
      random() < 0.5 ? '#39261a28' : '#ffffff6a',
      random() * 252,
      random() * 252,
      1 + random() * 3,
      1 + random() * 3,
    )
  // Stone faces run along U. Recessed dark joints, abraded ends and
  // exposed mica chips use the full block length with a shallow V profile.
  for (let i=0;i<3600;i++) {
    const x=6+random()*241, y=5+random()*239, size=.45+1.34*random()
    c.fillStyle=random()<.54?'#3d332b58':'#fff8e7ad'
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(x+size,y+size*2)
    c.lineTo(x+size*.64,y+size*5)
    c.lineTo(x-size*.46,y+size*2.9)
    c.fill()
  }
  for (const x of [5,248]) {
    rect('#50443666',x,1,3,254)
    for (let j=0;j<95;j++) rect('#4f443f3a',x-1+random()*3,random()*250,random()*4,random()*10)
  }
  rect('#605c56', 256, 0, 256, 256)
  rect('#333531', 262, 6, 244, 244)
  rect('#1a1b19', 271, 17, 226, 222)
  for (let j = 0; j < 10; j++) {
    rect('#514e48', 268, 25 + j * 21, 232, 10)
    rect('#797269', 268, 25 + j * 21, 232, 3)
  }
  for (let j = 1; j < 4; j++) rect('#484641', 266 + 57 * j, 17, 7, 222)
  for (const x of [272,495]) for (const y of [14,241]) {
    rect('#211d1a',x-4,y-4,8,8)
    rect('#aea194',x-3,y-3,5,5)
  }
  c.translate(128, 384)
  function ring(r, col) {
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.fillStyle = col
    c.fill()
  }
  ring(124, '#373633')
  ring(116, '#756f64')
  ring(111, '#201f1d')
  ring(105, '#55514b')
  for (let j = 0; j < 32; j++) {
    c.rotate(Math.PI / 16)
    rect('#383632', -6, 40, 12, 61)
    rect('#827b70', -4, 44, 8, 54)
  }
  for (const radius of [84, 56, 36]) {
    c.beginPath()
    c.arc(0, 0, radius, 0, Math.PI * 2)
    c.lineWidth = 4
    c.strokeStyle = '#343330'
    c.stroke()
  }
  ring(31, '#696359')
  for (const x of [-15, 15]) rect('#1e201d', x - 3, -6, 6, 12)
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export function curbGeometry(sections) {
  const batches = new Map(),
    random = rand(663)
  for (const e of sections) {
    const useAtlasIron = !detailedRun(e)
    for (const { start, step, count } of e.runs) {
      const mid = start + (count * step) / 2
      const key = Math.floor((e.x + mid * e.u) / 128) + 128 * Math.floor((e.z + mid * e.v) / 128)
      if (!batches.has(key)) batches.set(key, { positions: [], colors: [], uv: [], indices: [] })
      const { positions, colors, uv, indices } = batches.get(key)
      function vertex(t, d, h, b) {
        const x = e.x + e.u * t - e.v * (e.r + d),
          z = e.z + e.v * t + e.u * (e.r + d)
        positions.push(x, roadHeight(x, z) + h, z)
        colors.push(b, b, b)
      }
      function panel(a, b, d, h, D, H, k, l, slot = 0, slope = 0) {
        const i = positions.length / 3
        indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
        vertex(a, d, h, k)
        vertex(a, D, H, l)
        vertex(b, D, H + (H > 0 ? slope : 0), l)
        vertex(b, d, h + (h > 0 ? slope : 0), k)
        const x = slot === 1 ? 0.5 : 0,
          y = slot === 2 ? 0 : 0.5
        uv.push(x + 0.011, y + 0.011, x + 0.011, y + 0.489, x + 0.489, y + 0.489, x + 0.489, y + 0.011)
      }
      for (let j = 0; j < count; j++) {
        const a = start + step * j + 0.008,
          b = start + step * (j + 1) - 0.008
        const s = j === 0 ? 0.032 : 0.125,
          slope = j === 0 ? 0.093 : j === count - 1 ? -0.093 : 0
        const tint = 0.58 + 0.19 * random()
        panel(a, b, 0.026, -0.04, 0.026, s - 0.025, 0.12, 0.44, 0, slope)
        panel(a, b, 0.026, s - 0.025, 0.055, s, 0.56, 0.88, 0, slope)
        panel(a, b, 0.055, s, 0.245, s, tint, tint * 0.93, 0, slope)
        panel(a, b, 0.245, s, 0.33, -0.02, 0.45, 0.14, 0, slope)
        if (useAtlasIron && j % 27 === 7) panel(a + 0.11, b - 0.11, -0.48, 0.013, -0.023, 0.013, 1, 1, 1)
        if (useAtlasIron && j % 41 === 14) panel(a + 0.11, b - 0.11, -2.09, 0.014, -1.32, 0.014, 1, 1, 2)
      }
    }
  }
  return [...batches.values()].map(({ positions, colors, uv, indices }) => {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  })
}

export function installCurbs(scene, roads) {
  const material = new T.MeshLambertMaterial({ map: atlas(), vertexColors: true, alphaTest: 0.45 })
  const blocks = curbGeometry(curbSections(roads)).map((g) => {
    const mesh = new T.Mesh(g, material)
    mesh.name = 'Road edge'
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  })
  return ({ x, z }) => {
    for (const m of blocks) {
      const { center, radius } = m.geometry.boundingSphere
      m.visible = (center.x - x) ** 2 + (center.z - z) ** 2 < (radius + 135) ** 2
    }
  }
}

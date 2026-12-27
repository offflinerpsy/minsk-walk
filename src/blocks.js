import * as T from 'three'
import { city, rand, ground } from './geo.js'
import { facade } from './textures.js'
import { landmark } from './landmarks.js'
import { extra } from './extra.js'
import { front } from './fronts.js'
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
const stone = [
  '#ead9bb',
  '#f3ead7',
  '#efecdf',
  '#dec49e',
  '#dbbeaa',
  '#dddbbe',
  '#c8d4cc',
  '#e6daa9',
  '#f1ddd1',
]
const slate = ['#83463c', '#a65336', '#924635', '#853f30', '#675e57', '#79645a', '#53605d', '#56665f']
const ash = ['#d8d0c2', '#c3bcae', '#cebda8', '#d5c9bc', '#b6afa7', '#c0c6c5', '#ded9cf', '#dbd2be']
const color = new T.Color()
class Batch {
  constructor() {
    this.p = []
    this.uv = []
    this.c = []
  }
  point(v, col, u = 0, t = 0) {
    this.p.push(...v)
    color.set(col)
    this.c.push(color.r, color.g, color.b)
    this.uv.push(u, t)
  }
  quad(a, b, c, d, col, u = 0, v = 0, offset = 0) {
    this.point(a, col, offset, 0)
    this.point(b, col, offset, v)
    this.point(c, col, u + offset, v)
    this.point(a, col, offset, 0)
    this.point(c, col, u + offset, v)
    this.point(d, col, u + offset, 0)
  }
  roof(verts, face, y, slope, col) {
    const poly = face.map((j) => new T.Vector2(verts[j][0], verts[j][1]))
    for (let f of T.ShapeUtils.triangulateShape(poly, []))
      for (let k of f.reverse()) {
        let [x, z, h] = verts[face[k]]
        this.point([x, y + h * slope, z], col, x / 4, z / 4)
      }
  }
  finish(scene, map) {
    if (!this.p.length) return
    let geo = new T.BufferGeometry()
    for (let [k, v, n] of [
      ['position', this.p, 3],
      ['uv', this.uv, 2],
      ['color', this.c, 3],
    ])
      geo.setAttribute(k, new T.Float32BufferAttribute(v, n))
    geo.computeVertexNormals()
    let material = new T.MeshLambertMaterial({
      vertexColors: true,
      map: map || null,
      side: T.DoubleSide,
    })
    material.shadowSide = T.DoubleSide
    let m = new T.Mesh(geo, material)
    m.castShadow = m.receiveShadow = true
    scene.add(m)
    return material
  }
}
function bake(scene, g) {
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
    for (let i = 0; i < (geo.index?.count || position.count); i++) {
      let j = geo.index ? geo.index.getX(i) : i
      v.fromBufferAttribute(position, j).applyMatrix4(o.matrixWorld)
      w.fromBufferAttribute(normal, j).applyNormalMatrix(mat)
      p.push(v.x, v.y, v.z)
      n.push(w.x, w.y, w.z)
      c.push(tint.r, tint.g, tint.b)
    }
  })
  let geometry = new T.BufferGeometry()
  for (let [k, v] of [
    ['position', p],
    ['normal', n],
    ['color', c],
  ])
    geometry.setAttribute(k, new T.Float32BufferAttribute(v, 3))
  const mesh = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, shadowSide: T.DoubleSide }),
  )
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
}
export function blocks(scene) {
  let mats = [],
    walls = [
      [facade(0), facade(0, true)],
      [facade(1), facade(1, true)],
    ],
    sets = new Map()
  for (let b of city.buildings) {
    let [id, rings, height, levels, old, hip] = b
    let cx = b.cx,
      cz = b.cz,
      r = rand(id),
      pick = (a) => a[Math.floor(r() * a.length)]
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
      bake(scene, g)
      continue
    }
    if (fronts.has(id)) {
      let [x, z, a] = fronts.get(id),
        model = front(id)
      model.position.set(x, ground(cx, cz), z)
      model.rotation.y = a
      bake(scene, model)
    }
    const tile = Math.floor(cx / 480) * 100 + Math.floor(cz / 480)
    if (!sets.has(tile)) sets.set(tile, [new Batch(), new Batch(), new Batch()])
    const batches = sets.get(tile),
      shell = batches[old],
      trim = batches[2]
    let base = ground(cx, cz),
      top = base + height,
      wall = pick(old ? stone : ash),
      roof = hip ? pick(slate) : pick(['#898780', '#8f8983', '#706e69', '#a49e93'])
    if (id === 25327537) {
      roof = '#874337'
      wall = '#fff9eb'
    }
    if (id === 25327560) {
      wall = '#cac7c1'
      roof = '#a6a4a1'
    }
    if (id === 25327517) {
      roof = '#834436'
      height = 5.4
      top = base + height
      wall = '#d3d9c0'
      levels = 1
    }
    let loops = []
    for (const path of rings) {
      const loop = []
      loops.push(loop)
      for (let i = 0; i < path.length - 2; i += 2) {
        let x = path[i],
          z = path[i + 1],
          X = path[i + 2],
          Z = path[i + 3],
          u = X - x,
          v = Z - z,
          len = Math.hypot(u, v)
        if (!len) continue
        loop.push(new T.Vector2(x, z))
        let low = base + 0.47
        const strip = (a, b, c, d, tint, batch = trim, n = 0, h = 0) => {
          const A = v / len,
            B = -u / len
          batch.quad(
            [x + c * A, a, z + c * B],
            [x + d * A, b, z + d * B],
            [X + d * A, b, Z + d * B],
            [X + c * A, a, Z + c * B],
            tint,
            n,
            h,
            Math.floor(4 * r()) * 0.25,
          )
        }
        let floor = Math.min(base, ground(x, z), ground(X, Z)) - 1.2
        strip(floor, low, 0, 0, old ? '#9e9585' : '#908a82')
        strip(
          low,
          top,
          0,
          0,
          wall,
          len > 2.1 ? shell : trim,
          Math.max(1, Math.round(len / (old ? 3.4 : 3.75))) / 4,
          levels,
        )
        if (old) {
          strip(low - 0.13, low + 0.08, 0.08, 0.08, '#ded5be')
          strip(top - 0.38, top - 0.16, 0, 0.21, '#e9e4d9')
          strip(top - 0.16, top, 0.21, 0.21, '#fff9ea')
          strip(top, top + 0.12, 0.22, 0, roof)
        }
      }
    }
    const xy = loops.flat()
    if (!loops[0].length) continue
    for (let f of T.ShapeUtils.triangulateShape(loops[0], loops.slice(1)))
      for (let j of f.reverse()) {
        let a = xy[j]
        trim.point([a.x, top, a.y], roof)
      }
    if (hip) for (let face of hip[1]) trim.roof(hip[0], face, top, old ? 0.54 : 0.39, roof)
  }
  for (let batches of sets.values()) {
    batches[2].finish(scene)
    for (let i = 0; i < 2; i++) {
      let mat = batches[i].finish(scene, walls[i][0])
      if (mat) mats.push([mat, walls[i]])
    }
  }
  return (dusk) => {
    for (let [m, maps] of mats) m.map = maps[+dusk]
  }
}

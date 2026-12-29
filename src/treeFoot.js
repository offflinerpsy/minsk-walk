import * as T from 'three'
import { city, rand } from './geo.js'
import { studied, turfMask } from './greenLight.js'
import { roadHeight } from './curbs.js'

// One compact instanced layer for the first few metres around a walker.
// The root flare sinks into the existing terrain, leaving no floating disks.
export function treeFootGeometry(turf = true) {
  const pos = [],
    col = [],
    r = rand(814)
  const c = new T.Color()
  function tri(a, b, d, hex, shade = 1) {
    c.set(hex).multiplyScalar(shade)
    pos.push(...a, ...b, ...d)
    col.push(...c, ...c, ...c)
  }
  const at = (a, dist, h) => [Math.sin(a) * dist, h, Math.cos(a) * dist]
  for (let i = 0; i < 7; i++) {
    const angle = i * 0.89 + 0.13 * r(),
      bulge = 0.11 + 0.05 * r()
    const top = at(angle, 0.18, bulge * 2),
      tip = at(angle + 0.2 * r(), 0.45 + r() * 0.23, -0.026)
    const l = at(angle - 0.43, 0.28, -0.05),
      m = at(angle, 0.34, 0.075),
      b = at(angle + 0.43, 0.28, -0.05)
    tri(l, top, m, '#645043')
    tri(m, top, b, '#776557')
    tri(l, m, tip, '#4b4036')
    tri(m, b, tip, '#5d5142')
  }
  for (let i = 0; i < (turf ? 29 : 0); i++) {
    const a = 2.4 * i,
      rad = 0.26 + 0.31 * r(),
      h = 0.05 + r() * 0.109
    const [x, , z] = at(a, rad, 0)
    for (let j = 0; j < 3; j++) {
      const v = j * 2.09 + a,
        dx = Math.cos(v),
        dz = Math.sin(v),
        w = 0.008 + 0.01 * r()
      const l = [x - w * dz, -0.027, z + w * dx],
        b = [x + w * dz, -0.027, z - w * dx],
        tip = [x + dx * h * 0.61, h * (0.56 + r() * 0.45), z + dz * h * 0.61]
      tri(l, b, tip, j === 2 ? '#a29851' : '#73853b', 0.57 + 0.65 * r())
    }
    if (i % 3 === 0) {
      const p = at(a, rad + 0.31, 0.012),
        q = at(a + 0.063, rad + 0.39, 0.009)
      tri(p, at(a + 0.07, rad + 0.34, 0.021), q, '#aa8241')
      tri(p, q, at(a - 0.014, rad + 0.36, 0.017), '#876e3a')
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

export function treeFeet(scene) {
  const max = 72
  const mesh = new T.InstancedMesh(
    treeFootGeometry(),
    new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
    max,
  )
  mesh.count = 0
  mesh.receiveShadow = true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const rootOnly = new T.InstancedMesh(treeFootGeometry(false), mesh.material, max)
  rootOnly.count = 0
  rootOnly.receiveShadow = true
  rootOnly.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(rootOnly)
  const permit = turfMask(city), cache = new WeakMap()
  const mat = new T.Matrix4(),
    slope = new T.Matrix4()
  return (nearby) => {
    mesh.count = 0
    rootOnly.count = 0
    for (const { item } of nearby.sort((a, b) => a.d - b.d).slice(0, max)) {
      const { x, y, z, h, w, a, n } = item
      const s = (h * w * [0.018, 0.016, 0.021][n]) / 0.18
      const dx = roadHeight(x + 0.5, z) - roadHeight(x - 0.5, z)
      const dz = roadHeight(x, z + 0.5) - roadHeight(x, z - 0.5)
      slope.set(1, 0, 0, 0, dx, 1, dz, 0, 0, 0, 1, 0, 0, 0, 0, 1)
      mat.makeRotationY(a).multiplyScalar(s)
      mat.elements[15] = 1
      mat.premultiply(slope).setPosition(x, y, z)
      let bed = cache.get(item)
      if (bed === undefined) {
        bed = !studied(x,z) || (item.rasterTurf !== false && permit(x,z,s*1.05))
        cache.set(item,bed)
      }
      const target = bed ? mesh : rootOnly
      target.setMatrixAt(target.count++, mat)
    }
    for (const group of [mesh, rootOnly]) if (group.count) {
      group.instanceMatrix.needsUpdate = true
      group.computeBoundingSphere()
    }
  }
}

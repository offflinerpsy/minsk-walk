import * as T from 'three'
import { islandSpan, spanWidth, lengthOfSpan, deckAt, rand } from './geo.js'
import { texture } from './textures.js'
import { canvas } from './map.js'
import rail from '../models/island-rail.json' with { type: 'json' }

// Sculta supplied the rail section. Duplicate shared edges for crisp flat normals.
export function railing() {
  const p = new Float32Array(rail.index.length * 3)
  rail.index.forEach((at, i) => {
    for (let j = 0; j < 3; j++) p[3 * i + j] = rail.verts[3 * at + j] / 1000
  })
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.BufferAttribute(p, 3))
  mesh.computeVertexNormals()
  return mesh
}
function paving() {
  const c = canvas(512),
    r = rand(75)
  c.fillStyle = '#7f7163'
  c.fillRect(0, 0, 512, 512)
  for (let y = 0; y < 512; y += 32)
    for (let x = -64; x < 512; x += 64) {
      const v = 135 + Math.floor(r() * 42)
      c.fillStyle = 'rgb(' + v + ',' + (v - 10) + ',' + (v - 27) + ')'
      c.fillRect(x + (y % 64 ? 32 : 0), y, 62, 30)
    }
  const map = texture(c)
  map.repeat.set(0.55, 2.3)
  return map
}
export function buildSpan() {
  const [x, z, x1, z1] = islandSpan[3],
    g = new T.Group(),
    n = 26,
    L = lengthOfSpan
  g.position.set(x, 0, z)
  g.rotation.y = -Math.atan2(z1 - z, x1 - x)
  const panels = new T.InstancedMesh(railing(), new T.MeshLambertMaterial({ color: 0x82949c, emissive: 0x0d1218 }), n * 2)
  const border = spanWidth / 2 - 0.07
  for (let i = 0; i < n; i++) {
    const a = deckAt(i / n),
      b = deckAt((i + 1) / n)
    for (let j = 0; j < 2; j++) {
      // Shear only the horizontal axis, leaving the posts plumb.
      const m = new T.Matrix4().makeScale(L / n / 2, 1, 1)
      m.elements[1] = (b - a) / 2
      m.setPosition(((i + 0.5) * L) / n, (a + b) / 2 + 0.118, j ? border : -border)
      panels.setMatrixAt(i * 2 + j, m)
    }
  }
  panels.castShadow = panels.receiveShadow = true
  g.add(panels)
  function ribbon(left, right, yTop, yBottom, material) {
    const pos = [],
      uv = [],
      index = []
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        y = deckAt(t)
      for (const [u, d] of [
        [left, yTop],
        [right, yTop],
        [right, yBottom],
        [left, yBottom],
      ]) {
        pos.push(t * L, y + d, u)
        uv.push(t * L, (u - left) / (right - left))
      }
      if (!i) continue
      for (let j = 0; j < 4; j++) {
        const a = 4 * (i - 1) + j,
          b = 4 * (i - 1) + ((j + 1) % 4)
        index.push(a, b, a + 4, a + 4, b, b + 4)
      }
    }
    const geom = new T.BufferGeometry()
    geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geom.setIndex(index)
    const flat = geom.toNonIndexed()
    flat.computeVertexNormals()
    const mesh = new T.Mesh(flat, material)
    mesh.castShadow = mesh.receiveShadow = true
    g.add(mesh)
  }
  const stone = new T.MeshLambertMaterial({ color: 0xd4d0c4 })
  ribbon(-2.46, 2.46, -0.03, -0.44, stone)
  ribbon(-2.24, 2.24, 0, -0.035, new T.MeshLambertMaterial({ map: paving() }))
  for (const s of [-1, 1]) {
    ribbon(s * border - 0.115, s * border + 0.115, 0.118, -0.085, stone)
    ribbon(
      s * 2.22 - 0.11,
      s * 2.22 + 0.11,
      -0.43,
      -0.68,
      new T.MeshLambertMaterial({ color: 0x545454 }),
    )
  }
  return g
}

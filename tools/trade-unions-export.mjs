// Optional full, self-contained glTF 2.0 exports (metres, local +Y up). No external textures.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createTradeUnions, triangleCount } from '../src/additions/trade-unions.js'
import { MeshStandardMaterial, Box3 } from 'three'
import assert from 'node:assert/strict'
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((a) => {
      this.result = a
      this.onloadend?.()
    })
  }
}
const hash = (b) => createHash('sha256').update(b).digest('hex')
for (const detail of ['near', 'far']) {
  const g = createTradeUnions({ detail })
  g.position.set(0, 0, 0)
  g.rotation.set(0, 0, 0)
  g.updateMatrixWorld(true)
  const geometries = new Map(),
    materials = new Map()
  g.traverse((m) => {
    if (!m.isMesh) return
    const x = m.geometry
    const key = createHash('sha256')
    for (const [id, a] of Object.entries(x.attributes)) {
      key.update(id)
      key.update(Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength))
    }
    if (x.index)
      key.update(
        Buffer.from(x.index.array.buffer, x.index.array.byteOffset, x.index.array.byteLength),
      )
    const k = key.digest('hex')
    if (geometries.has(k)) m.geometry = geometries.get(k)
    else geometries.set(k, x)
    if (!materials.has(m.material))
      materials.set(
        m.material,
        new MeshStandardMaterial({ color: m.material.color, roughness: 0.92, metalness: 0 }),
      )
    m.material = materials.get(m.material)
  })
  const data = Buffer.from(await new GLTFExporter().parseAsync(g, { binary: true }))
  const { scene } = await new GLTFLoader().parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
    '',
  )
  assert.equal(triangleCount(scene), triangleCount(g))
  const box = new Box3().setFromObject(scene, true)
  assert.ok(box.max.y > 23 && box.max.y < 25 && box.min.y === -2.25)
  const target = 'models/trade-unions-' + detail + '.glb'
  if (process.argv.includes('--check')) assert.deepEqual(readFileSync(target), data)
  else writeFileSync(target, data)
  console.log(
    detail,
    triangleCount(scene),
    'triangles;',
    data.length,
    'bytes;',
    hash(data),
    'sha256;',
    JSON.stringify([box.min.toArray(), box.max.toArray()]),
  )
}

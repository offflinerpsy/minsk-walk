import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { city } from '../src/geo.js'
import { avenueModels } from '../src/avenue.js'
import { avenueElevation } from '../src/avenueBuildings.js'
import gallery from '../data/prospect-gallery.json' with { type: 'json' }
import places from '../data/places.json' with { type: 'json' }

function fronts() {
  const out = []
  for (const [id, rings, h] of city.buildings) {
    if (![25387608, 25434674].includes(id)) continue
    const p = rings[0]
    for (let i = 0; i < p.length - 2; i += 2) {
      const [x, z, X, Z] = p.slice(i, i + 4)
      const w = Math.hypot(X - x, Z - z),
        u = (X - x) / w,
        v = (Z - z) / w
      const g = avenueElevation(id, w, u, v, h)
      if (!g) continue
      assert.equal(avenueElevation(id, w, -u, -v, h), null)
      assert.equal(avenueElevation(id, w + 1, u, v, h), null)
      out.push(g)
    }
  }
  return out
}

test('Avenue relief matches only the intended street edges and fits the triangle budget', () => {
  const list = fronts()
  assert.deepEqual(list.map((g) => g.name).sort(), [
    'avenue-corner',
    'avenue-hotel',
    'avenue-shops',
    'avenue-square',
    'avenue-theatre',
    'avenue-west',
  ])
  const gum = avenueModels.find((m) => m.id === 'gum').make()
  let triangles = 0
  const materials = new Set()
  for (const g of [...list, gum]) {
    g.updateMatrixWorld()
    g.traverse((m) => {
      if (!m.isMesh) return
      assert.ok(m.matrixWorld.elements.every(Number.isFinite))
      assert.ok(m.scale.x > 0 && m.scale.y > 0 && m.scale.z > 0)
      const geo = m.geometry
      assert.ok(geo.attributes.position.array.every(Number.isFinite))
      assert.ok(geo.attributes.normal.array.every(Number.isFinite))
      triangles += (geo.index?.count ?? geo.attributes.position.count) / 3
      if (m.userData.avenueFinish != null) materials.add(m.userData.avenueFinish)
    })
  }
  assert.ok(triangles < 71000, 'combined triangle count ' + triangles)
  assert.deepEqual(
    [...materials].sort((a, b) => a - b),
    [246, 247, 248, 249, 250, 251, 252, 253, 254, 255],
  )
})
test('The three additional avenue photographs are local, distinct and attributable', () => {
  const originals = new Set(places.map((p) => p.photoPage))
  assert.deepEqual(
    gallery.map((f) => f.id),
    ['hotel-minsk', 'central-cinema', 'gum-detail'],
  )
  let size = 0
  for (const f of gallery) {
    assert.equal(f.photo, 'gallery/' + f.id + '.jpg')
    assert.ok(!originals.has(f.source))
    originals.add(f.source)
    const data = readFileSync(new URL('../public/' + f.photo, import.meta.url))
    assert.equal(data.readUInt16BE(0), 0xffd8)
    size += data.length
    assert.match(f.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
    assert.match(f.licenseUrl, /^https:\/\/creativecommons\.org\/licenses\//)
    assert.ok(Number.isInteger(f.year) && f.year > 1900)
    for (const key of ['title', 'caption', 'alt', 'credit', 'license'])
      assert.ok(f[key]?.length > 1)
  }
  assert.ok(size < 650000)
})

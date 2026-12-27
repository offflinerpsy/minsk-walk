import { readFileSync } from 'node:fs'
import gallery from '../data/independence-gallery.json' with { type: 'json' }
import places from '../data/places.json' with { type: 'json' }
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { avenueModels } from '../src/avenue.js'
import { ground, pass } from '../src/geo.js'
import { inlay } from '../src/independenceLight.js'

function model(id) {
  const g = avenueModels.find((m) => m.id === id).make()
  g.position.y = ground(g.position.x, g.position.z)
  g.updateMatrixWorld()
  return g
}
const church = model('red-church')
const square = model('independence')

function select(g, ...paints) {
  const parts = []
  g.traverse((o) => {
    if (o.isMesh && paints.includes(o.material.color.getHex())) parts.push(o)
  })
  return parts
}

test('The three roses and the belfry preserve the church silhouette', () => {
  const roses = select(church, inlay.rose, inlay.pearl)
  const local = (o) => church.worldToLocal(o.getWorldPosition(new T.Vector3()))
  // One central light and eight surrounding petals in the nave rose,
  // both transepts and the smaller oculus on the side of the tower.
  for (const matches of [
    (p) => p.z > 18,
    (p) => p.z < 1 && p.x < 0,
    (p) => p.z < 1 && p.x > 0,
    (p) => p.x > 13 && p.z >= 1 && p.z < 18,
  ])
    assert.equal(roses.map(local).filter(matches).length, 9)
  const top = new T.Box3().setFromObject(church, true).max.y - church.position.y
  assert.ok(Math.abs(top - 50) < 0.3)
  const triplets = select(church, inlay.lead).filter((o) => {
    const p = local(o)
    // Extruded arches have their x/y coordinates in the geometry.
    return p.z > 22 && p.z < 23
  })
  assert.equal(triplets.length, 6)
})

test('The underground mall has 17 glazed roofs plus the stork fountain', () => {
  const shells = select(square, inlay.lens, inlay.skirt)
  const roofs = new Set(shells.map((o) => o.parent))
  assert.equal(roofs.size, 18)
  for (const g of roofs) {
    const center = g.getWorldPosition(new T.Vector3())
    const base = ground(center.x, center.z)
    const fountain = Math.hypot(center.x + 587.83, center.z - 1264.32) < 0.1
    assert.ok(Math.abs(center.y - base - (fountain ? 0.27 : 0)) < 0.001)
    const rings = shells.filter((o) => o.parent === g)
    for (let i = 1; i < rings.length; i++) {
      const a = rings[i - 1],
        b = rings[i]
      assert.equal(a.geometry.parameters.radiusBottom, b.geometry.parameters.radiusTop)
      assert.ok(
        Math.abs(
          a.position.y -
            a.geometry.parameters.height / 2 -
            b.position.y -
            b.geometry.parameters.height / 2,
        ) < 0.0001,
      )
    }
  }
  assert.equal(select(square, inlay.pool).length, 1)
  assert.equal(select(square, 0xf9c772).length, 16)
})

test('Forecourt pavers follow the terrain and leave planted islands uncovered', () => {
  const pt = new T.Vector3()
  const batches = select(square, inlay.tile, inlay.second, inlay.border)
  assert.equal(batches.length, 3)
  for (const o of batches) {
    const positions = o.geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      pt.fromBufferAttribute(positions, i)
      assert.ok(!(pt.z > 120 && pt.z < 135 && Math.abs(pt.x) > 22 && Math.abs(pt.x) < 28))
      pt.applyMatrix4(o.matrixWorld)
      const lift = pt.y - ground(pt.x, pt.z)
      assert.ok(lift > 0.06 && lift < 0.14)
    }
  }
})

test('Both landmarks fit the static mesh budget and have pedestrian approaches', () => {
  for (const m of [church, square]) {
    let n = 0
    m.traverse((o) => {
      if (o.isMesh) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
    })
    assert.ok(n < 75000, `Landmark has ${n} triangles`)
  }
  for (const [x, z] of [
    [-643, 1213],
    [-600, 1204],
    [-543, 1211],
    [-731, 1312],
    [-566, 1282],
  ])
    assert.ok(pass(x, z))
})

test('Local Independence Square photographs carry credits and distinct Commons sources', () => {
  const seen = new Set(places.filter((p) => p.photoPage).map((p) => decodeURIComponent(p.photoPage)))
  const ids = new Set()
  for (const f of gallery) {
    assert.equal(f.photo, `gallery/${f.id}.jpg`)
    assert.match(f.id, /^[a-z0-9-]+$/)
    assert.ok(!ids.has(f.id))
    ids.add(f.id)
    const source = decodeURIComponent(f.source)
    assert.equal(new URL(source).host, 'commons.wikimedia.org')
    assert.ok(!seen.has(source))
    seen.add(source)
    assert.ok(f.title && f.alt && f.caption && f.credit && Number.isInteger(f.year))
    assert.ok(f.license && f.licenseUrl.startsWith('https://creativecommons.org/'))
    const jpg = readFileSync(new URL(`../public/${f.photo}`, import.meta.url))
    assert.equal(jpg.readUInt16BE(0), 0xffd8)
    assert.equal(jpg.readUInt16BE(jpg.length - 2), 0xffd9)
  }
})

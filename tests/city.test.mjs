import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { city, points, pass, landing, ground, houseAt, wet, edge } from '../src/geo.js'
import { views } from '../src/views.js'
import { landmark } from '../src/landmarks.js'
import { extra } from '../src/extra.js'
import { front } from '../src/fronts.js'
import * as T from 'three'
test('Map data has local buildings, roads, water, terrain and pitched roofs', () => {
  assert.ok(city.buildings.length > 1800 && city.roads.length > 8000)
  assert.ok(city.buildings.filter((b) => b[5]).length > 1000)
  assert.equal(houseAt(-58, 383)[0], 25387231)
  assert.ok(ground(-58, 383) > ground(-140, -313) + 4)
  assert.ok(wet(-175, -32))
  assert.ok(!pass(-175, -32))
  assert.ok(pass(-95, -305))
  assert.ok(!pass(0, edge + 1))
})
test('All stops, image credits, URL schemes, authored scenes and landing points', () => {
  assert.equal(new Set(points.map((p) => p.id)).size, points.length)
  for (const p of points) {
    assert.match(p.id, /^[a-z0-9-]+$/)
    assert.ok(
      p.text && p.photoTitle && p.photoCredit && p.photoAlt && p.address && p.title && p.sources.length,
    )
    assert.match(p.photo, /^photos\/[a-z0-9-]+\.jpg$/)
    for (let u of [...p.sources, p.photoLicense, p.photoPage])
      assert.ok(['https:', 'http:'].includes(new URL(u).protocol))
    for (let f of [
      p.photo,
      ...(views[p.id] ? ['views/' + p.id + '.jpg', 'street/' + p.id + '.jpg'] : []),
    ])
      assert.ok(fs.statSync('public/' + f).size > 8000)
    assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) < edge)
    const [x, z, h, a, b, t, u, v] = views[p.id] || [
      p.x - 55,
      p.z + 60,
      44,
      p.x,
      p.z,
      6,
      ...landing(p.x - 14, p.z + 18),
    ]
    assert.ok(Math.hypot(a - p.x, b - p.z) < 65, p.id)
    assert.ok(pass(u, v), p.id + ' street')
    assert.ok((houseAt(x, z)?.[2] || 0) < h, p.id + ' air')
    assert.ok(pass(...landing(p.x, p.z)), p.id + ' fallback')
  }
})
test('Static models have finite bounds and real geometry', () => {
  for (const g of [
    landmark('hall', 38.91, 25.04),
    landmark('spirit', 21.37, 32.77),
    landmark('mary', 30.78, 46.2),
    extra('opera'),
    extra('island'),
    ...[25387321, 25327537, 25327517, 25327511].map(front),
  ]) {
    const dims = new T.Box3().setFromObject(g).getSize(new T.Vector3())
    assert.ok(dims.x > 5 && dims.y > 4 && dims.z > 0.4 && dims.x < 140 && dims.z < 140 && dims.y < 50)
  }
})
test('Reach every pedestrian view from the town hall on a 2 m walkability grid', () => {
  const key = (x, z) => (x + 800) * 2000 + z + 800
  let q = [[-98, 364]],
    seen = new Set()
  for (let i = 0; i < q.length; i++) {
    let [x, z] = q[i]
    for (let [u, v] of [
      [0, 2],
      [0, -2],
      [2, 0],
      [-2, 0],
    ]) {
      let a = x + u,
        b = z + v,
        k = key(a, b)
      if (
        a < -275 ||
        a > 380 ||
        b < -440 ||
        b > 490 ||
        seen.has(k) ||
        !pass(a, b) ||
        !pass(x + u / 2, z + v / 2)
      )
        continue
      seen.add(k)
      q.push([a, b])
    }
  }
  for (let [id, view] of Object.entries(views)) {
    const [x, z] = view.slice(6)
    assert.ok(
      q.some(([a, b]) => Math.hypot(a - x, b - z) < 3.5),
      id,
    )
  }
})
